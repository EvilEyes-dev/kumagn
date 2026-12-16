"""Suppression serveur des fichiers audio de SoussouVoice (usage LOCAL uniquement).

Pourquoi ce processus ?
  Supabase interdit de supprimer un fichier en SQL : la ligne disparaîtrait
  mais le fichier resterait sur le disque. La suppression passe donc par
  l'API Storage, avec une clé privilégiée (service_role) qui ne doit JAMAIS
  se trouver dans le navigateur ni dans Git.

Ce que fait un passage :
  1. audio_enqueue_orphans  : met en file les fichiers retirés ou orphelins ;
  2. audio_deletion_claim   : réserve des suppressions à tenter ;
  3. API Storage            : supprime chaque fichier ;
  4. audio_deletion_confirm : le SERVEUR vérifie lui-même que le fichier a
                              disparu ; sinon l'échec est journalisé et la
                              suppression sera retentée plus tard.

Isolation de la clé privilégiée :
  - lue uniquement dans la variable d'environnement SUPABASE_SERVICE_ROLE_KEY ;
  - jamais écrite dans un fichier, jamais affichée ;
  - refus de toute URL qui n'est pas 127.0.0.1 / localhost.

Utilisation (depuis la racine du dépôt) :
  export SUPABASE_SERVICE_ROLE_KEY="$(npx supabase status -o env | sed -n 's/^SERVICE_ROLE_KEY="\\(.*\\)"$/\\1/p')"
  python3 supabase/janitor/audio_janitor.py              # un passage
  python3 supabase/janitor/audio_janitor.py --watch 60   # un passage par minute
  unset SUPABASE_SERVICE_ROLE_KEY

Ce qui est réellement opérationnel (MVP local) :
  - lancement MANUEL uniquement, dans un terminal, pendant la session de
    travail ou de démonstration (option --watch pour répéter) ;
  - aucun planificateur n'est installé (ni cron, ni systemd, ni pg_cron, ni
    fonction Edge) : si le processus ne tourne pas, les suppressions restent
    en file (l'audio retiré reste cependant inaccessible à tous) et seront
    traitées au prochain lancement ;
  - un déploiement réel demanderait un mécanisme planifié et supervisé, à
    concevoir séparément.

Bibliothèque standard uniquement : aucune dépendance à installer.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote, urlparse

BUCKET = "recordings"
LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}
# Seuls les fichiers du circuit des contributions peuvent être supprimés.
CONTRIBUTION_PATH = re.compile(r"c/[0-9a-f-]{36}\.(webm|ogg|mp4|m4a|wav)")
TIMEOUT_S = 15


class JanitorError(Exception):
    """Erreur de configuration ou d'appel : le passage est interrompu."""


@dataclass(frozen=True)
class Config:
    url: str
    key: str

    @staticmethod
    def from_env(env: dict[str, str]) -> "Config":
        url = env.get("SUPABASE_URL", "http://127.0.0.1:54321").rstrip("/")
        host = urlparse(url).hostname
        if host not in LOCAL_HOSTS:
            raise JanitorError(f"URL refusée : ce processus est réservé à l'instance locale (hôte : {host!r}).")
        key = env.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        if not key:
            raise JanitorError("Variable SUPABASE_SERVICE_ROLE_KEY absente (voir l'en-tête du script).")
        return Config(url=url, key=key)

    def headers(self) -> dict[str, str]:
        h = {"apikey": self.key, "Content-Type": "application/json"}
        if self.key.startswith("eyJ"):  # clé au format JWT (SERVICE_ROLE_KEY)
            h["Authorization"] = f"Bearer {self.key}"
        return h


def _request(cfg: Config, method: str, path: str, body: Any) -> Any:
    req = urllib.request.Request(
        cfg.url + path, data=json.dumps(body).encode("utf-8"), method=method, headers=cfg.headers()
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_S) as resp:
            raw = resp.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:300]
        raise JanitorError(f"{method} {path} -> HTTP {e.code} : {detail}") from None
    except urllib.error.URLError as e:
        raise JanitorError(f"{method} {path} -> {e.reason}") from None
    return json.loads(raw) if raw else None


def rpc(cfg: Config, name: str, args: dict[str, Any]) -> Any:
    return _request(cfg, "POST", f"/rest/v1/rpc/{quote(name)}", args)


def delete_object(cfg: Config, storage_path: str) -> None:
    _request(cfg, "DELETE", f"/storage/v1/object/{BUCKET}", {"prefixes": [storage_path]})


@dataclass
class PassResult:
    enqueued: int = 0
    claimed: int = 0
    confirmed: int = 0
    failed: int = 0


def run_once(cfg: Config, limit: int = 50) -> PassResult:
    result = PassResult()
    result.enqueued = int(rpc(cfg, "audio_enqueue_orphans", {}) or 0)
    claims = rpc(cfg, "audio_deletion_claim", {"p_limit": limit}) or []
    result.claimed = len(claims)
    for item in claims:
        error: str | None = None
        path = str(item.get("storage_path", ""))
        if not CONTRIBUTION_PATH.fullmatch(path):
            # Défense en profondeur : la base l'interdit déjà (CHECK sur la file).
            error = "Chemin refusé par le processus : hors du circuit des contributions"
        else:
            try:
                delete_object(cfg, path)
            except JanitorError as e:
                error = str(e)[:500]
        # Le serveur décide : il vérifie l'absence réelle du fichier.
        if rpc(cfg, "audio_deletion_confirm", {"p_deletion_id": item["deletion_id"], "p_error": error}):
            result.confirmed += 1
        else:
            result.failed += 1
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Suppression serveur des fichiers audio (local uniquement).")
    parser.add_argument("--watch", type=int, metavar="SECONDES", help="répéter le passage à cet intervalle")
    parser.add_argument("--limit", type=int, default=50, help="suppressions tentées par passage (max 100)")
    args = parser.parse_args(argv)
    try:
        cfg = Config.from_env(dict(os.environ))
        while True:
            r = run_once(cfg, args.limit)
            # Uniquement des compteurs : aucun chemin, aucune clé dans la sortie.
            print(f"en file: +{r.enqueued}  tentées: {r.claimed}  confirmées: {r.confirmed}  échecs: {r.failed}", flush=True)
            if not args.watch:
                return 1 if r.failed else 0
            time.sleep(max(5, args.watch))
    except JanitorError as e:
        print(f"Erreur : {e}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
