"""Tests unitaires du processus de suppression, contre un FAUX serveur local.

  python3 supabase/janitor/test_audio_janitor.py -v

Ils vérifient la logique du script (séquence d'appels, échecs, garde-fous).
Ils ne remplacent pas un essai réel contre l'API Storage.
"""
from __future__ import annotations

import contextlib
import io
import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import audio_janitor as aj  # noqa: E402

FAKE_KEY = "eyJ-fausse-cle-de-test"


class FakeSupabase(BaseHTTPRequestHandler):
    calls: list[tuple[str, str, dict]] = []
    storage_fails_for: set[str] = set()
    claims: list[dict] = []

    def log_message(self, *args: object) -> None:  # silence
        pass

    def _reply(self, status: int, payload: object) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        assert self.headers["apikey"] == FAKE_KEY
        assert self.headers["Authorization"] == f"Bearer {FAKE_KEY}"
        FakeSupabase.calls.append((self.command, self.path, body))
        if self.path == "/rest/v1/rpc/audio_enqueue_orphans":
            return self._reply(200, 1)
        if self.path == "/rest/v1/rpc/audio_deletion_claim":
            return self._reply(200, FakeSupabase.claims)
        if self.path == "/rest/v1/rpc/audio_deletion_confirm":
            return self._reply(200, body["p_error"] is None)  # le vrai serveur vérifie Storage
        if self.path == "/storage/v1/object/recordings":
            if body["prefixes"][0] in FakeSupabase.storage_fails_for:
                return self._reply(500, {"error": "panne simulée"})
            return self._reply(200, [{"name": body["prefixes"][0]}])
        self._reply(404, {"error": "inconnu"})

    do_POST = _handle
    do_DELETE = _handle


class JanitorTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), FakeSupabase)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.cfg = aj.Config(url=f"http://127.0.0.1:{cls.server.server_port}", key=FAKE_KEY)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()

    def setUp(self) -> None:
        FakeSupabase.calls = []
        FakeSupabase.storage_fails_for = set()
        FakeSupabase.claims = [
            {"deletion_id": 1, "storage_path": "c/aaaaaaaa-0000-0000-0000-000000000001.webm"},
            {"deletion_id": 2, "storage_path": "c/aaaaaaaa-0000-0000-0000-000000000002.webm"},
        ]

    def test_sequence_complete(self) -> None:
        r = aj.run_once(self.cfg, limit=10)
        self.assertEqual((r.enqueued, r.claimed, r.confirmed, r.failed), (1, 2, 2, 0))
        paths = [p for _, p, _ in FakeSupabase.calls]
        self.assertEqual(paths[:2], ["/rest/v1/rpc/audio_enqueue_orphans", "/rest/v1/rpc/audio_deletion_claim"])
        self.assertEqual(paths.count("/storage/v1/object/recordings"), 2)
        self.assertEqual(FakeSupabase.calls[1][2], {"p_limit": 10})

    def test_echec_storage_transmis_au_serveur(self) -> None:
        FakeSupabase.storage_fails_for = {"c/aaaaaaaa-0000-0000-0000-000000000002.webm"}
        r = aj.run_once(self.cfg)
        self.assertEqual((r.confirmed, r.failed), (1, 1))
        confirm = [b for _, p, b in FakeSupabase.calls if p.endswith("audio_deletion_confirm")]
        self.assertIsNone(confirm[0]["p_error"])
        self.assertIn("HTTP 500", confirm[1]["p_error"])

    def test_url_distante_refusee(self) -> None:
        for url in ("https://exemple.supabase.co", "http://127.0.0.1.exemple.com:54321",
                    "http://127.0.0.1@exemple.com:54321", "http://192.168.1.10:54321"):
            with self.subTest(url=url), self.assertRaises(aj.JanitorError):
                aj.Config.from_env({"SUPABASE_URL": url, "SUPABASE_SERVICE_ROLE_KEY": FAKE_KEY})

    def test_chemin_arbitraire_jamais_supprime(self) -> None:
        FakeSupabase.claims = [
            {"deletion_id": 7, "storage_path": "11111111-0000-0000-0000-000000000001/ancien.webm"},
            {"deletion_id": 8, "storage_path": "c/../autre-bucket/fichier.webm"},
        ]
        r = aj.run_once(self.cfg)
        self.assertEqual((r.confirmed, r.failed), (0, 2))
        self.assertNotIn("/storage/v1/object/recordings", [p for _, p, _ in FakeSupabase.calls])
        errors = [b["p_error"] for _, p, b in FakeSupabase.calls if p.endswith("audio_deletion_confirm")]
        self.assertTrue(all("hors du circuit" in e for e in errors))

    def test_cle_absente_refusee(self) -> None:
        with self.assertRaises(aj.JanitorError):
            aj.Config.from_env({"SUPABASE_URL": "http://127.0.0.1:54321"})

    def test_la_cle_n_apparait_jamais_dans_la_sortie(self) -> None:
        out, err = io.StringIO(), io.StringIO()
        env = {"SUPABASE_URL": self.cfg.url, "SUPABASE_SERVICE_ROLE_KEY": FAKE_KEY}
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err), \
                unittest.mock.patch.dict("os.environ", env, clear=True):
            code = aj.main([])
        self.assertEqual(code, 0)
        self.assertNotIn(FAKE_KEY, out.getvalue() + err.getvalue())
        self.assertNotIn("c/aaaaaaaa", out.getvalue())  # pas de chemin dans la sortie


import unittest.mock  # noqa: E402  (utilisé ci-dessus)

if __name__ == "__main__":
    unittest.main()
