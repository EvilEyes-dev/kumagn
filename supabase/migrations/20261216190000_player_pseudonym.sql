-- =============================================================================
-- KUMAGN — pseudonyme du joueur.
--
-- Le pseudonyme remplace l'e-mail dans l'interface du joueur (accueil, profil).
-- Il reste PRIVÉ : la ligne profiles n'est lisible que par son propriétaire
-- (RLS « profiles: lire le sien ») et aucune fonction d'évaluation ou de la
-- file linguiste ne le renvoie ; les écoutes restent anonymes.
--
-- Format : 3 à 20 caractères, lettres (accents compris), chiffres, « _ », « - »
-- et « . ». Unique sans tenir compte des majuscules.
-- Saisi à l'inscription (métadonnée « pseudonym » de signUp, reprise ici par le
-- déclencheur de création de profil : invalide ou déjà pris, il est ignoré
-- pour ne jamais bloquer l'inscription), modifiable ensuite par set_pseudonym.
-- =============================================================================

alter table public.profiles add column pseudonym text
  constraint pseudonym_format check (pseudonym ~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9_.-]{3,20}$');
create unique index profiles_pseudonym_key on public.profiles (lower(pseudonym));

create function private.valid_pseudonym(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select coalesce(p ~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9_.-]{3,20}$', false) $$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pseudo text := btrim(new.raw_user_meta_data ->> 'pseudonym');
begin
  if private.valid_pseudonym(v_pseudo) then
    begin
      insert into public.profiles (id, pseudonym) values (new.id, v_pseudo);
      return new;
    exception when unique_violation then
      null; -- pseudonyme pris entre-temps : profil créé sans, à choisir ensuite
    end;
  end if;
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

/** Choisir ou changer son pseudonyme. */
create function public.set_pseudonym(p_pseudonym text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := private.require_uid();
  v_pseudo text := btrim(p_pseudonym);
begin
  if not private.valid_pseudonym(v_pseudo) then
    raise exception 'Pseudonyme invalide : 3 à 20 caractères (lettres, chiffres, _ - .)' using errcode = '22023';
  end if;
  begin
    update public.profiles set pseudonym = v_pseudo where id = v_uid;
  exception when unique_violation then
    raise exception 'Ce pseudonyme est déjà pris' using errcode = '23505';
  end;
  return v_pseudo;
end;
$$;

/**
 * Disponibilité d'un pseudonyme, avant l'inscription (aussi pour les visiteurs).
 * Ne renvoie qu'un booléen : aucun profil ni identifiant n'est exposé.
 */
create function public.pseudonym_available(p_pseudonym text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.valid_pseudonym(btrim(p_pseudonym))
     and not exists (select 1 from public.profiles where lower(pseudonym) = lower(btrim(p_pseudonym)))
$$;

revoke all on function public.set_pseudonym(text), public.pseudonym_available(text), private.valid_pseudonym(text)
  from public, anon, authenticated;
grant execute on function public.set_pseudonym(text) to authenticated;
grant execute on function public.pseudonym_available(text) to anon, authenticated;
