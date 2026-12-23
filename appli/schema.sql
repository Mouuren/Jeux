-- ============================================================
-- schema.sql : tables de Jeux. À lancer dans Supabase → SQL Editor. Peut être relancé sans risque.
-- Prérequis : socle/sql/commun.sql et socle/sql/maj-1.1.sql déjà lancés (c'est fait pour le Journal et le Hub).
-- Tout ce qui est créé ici commence par jeux_.
--
-- Ce que la base garantit :
--   - une seule partie du jour par mode et par date (le PC et le téléphone jouent la même) ;
--   - quand une partie passe à « finie », ses réponses sont copiées dans jeux_reponses (stats, Wrapped)
--     et le suivi des questions (déjà vues, à revoir, boîtes de l'anglais) est mis à jour, sans rien demander à l'appli.
-- ============================================================

-- ===== Paramètres : modes actifs, niveaux, poids des langages, thèmes =====
create table if not exists jeux_parametres (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  valeurs jsonb not null default '{}'::jsonb,
  maj_le timestamptz default now()
);

-- ===== Lots importés (un fichier JSON = un lot) =====
create table if not exists jeux_lots (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) between 1 and 80),
  mode text not null,
  titre text,
  version int not null default 1,
  nb int not null default 0,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  primary key (user_id, id)
);

-- ===== Contenus : questions, mots et exercices importés =====
-- donnees : le contenu propre au mode (question, choix, réponse, explication ; mot, traduction ; code ; mini base SQL…)
create table if not exists jeux_contenus (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) between 1 and 80),
  lot_id text,
  mode text not null,
  categorie text not null,
  difficulte smallint not null default 2 check (difficulte between 1 and 3),
  theme text,                  -- thème de Culture G ou de vocabulaire
  langage text,                -- js, python, java, sql, c (catégorie Code)
  niveau text,                 -- A1 à C2 (anglais)
  donnees jsonb not null default '{}'::jsonb,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists jeux_contenus_maj on jeux_contenus (user_id, maj_le);
create index if not exists jeux_contenus_mode on jeux_contenus (user_id, mode);

-- ===== Parties : une partie du jour par mode et par date, et les parties d'entraînement =====
-- elements : ce qui a été tiré (id des contenus, sens pour l'anglais, calculs générés)
-- reponses : [{ rang, id, juste, reponse, temps_ms }] ; suivi : mises à jour du suivi calculées par l'appli à la fin
create table if not exists jeux_parties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  jour date not null,
  mode text not null,
  categorie text not null,
  type text not null default 'jour' check (type in ('jour', 'entrainement')),
  etat text not null default 'en_cours' check (etat in ('en_cours', 'finie')),
  elements jsonb not null default '[]'::jsonb,
  position int not null default 0,
  reponses jsonb not null default '[]'::jsonb,
  suivi jsonb not null default '[]'::jsonb,
  score smallint check (score between 0 and 100),
  bonnes int,
  total int,
  duree_s int,
  niveau text,                 -- niveau ou palier au moment de jouer
  commence_le timestamptz,
  fini_le timestamptz,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create unique index if not exists jeux_parties_du_jour on jeux_parties (user_id, jour, mode) where type = 'jour';
create index if not exists jeux_parties_jour on jeux_parties (user_id, jour);

-- ===== Réponses : une ligne par réponse d'une partie du jour finie (remplie par la base) =====
create table if not exists jeux_reponses (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  partie_id uuid not null references jeux_parties on delete cascade,
  rang int not null,
  jour date not null,
  mode text not null,
  categorie text not null,
  contenu_id text,             -- vide pour les calculs générés
  juste boolean not null,
  reponse text,
  temps_ms int,
  cree_le timestamptz not null default now(),
  unique (partie_id, rang)
);
create index if not exists jeux_reponses_jour on jeux_reponses (user_id, jour);

-- ===== Suivi : une ligne par contenu déjà vu =====
-- boite : 1 à 5 pour l'anglais (répétition espacée) ; revoir_le : date de retour prévue
-- retour_fait : une question ratée ne revient qu'une fois (Culture G, Code)
create table if not exists jeux_suivi (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  contenu_id text not null,
  mode text not null,
  nb_vu int not null default 0,
  nb_juste int not null default 0,
  dernier_vu date,
  revoir_le date,
  boite smallint,
  retour_fait boolean not null default false,
  maj_le timestamptz not null default now(),
  primary key (user_id, contenu_id)
);
create index if not exists jeux_suivi_maj on jeux_suivi (user_id, maj_le);

-- ============================================================
-- Fin d'une partie : copie des réponses et mise à jour du suivi
-- security definer : jeux_reponses n'est pas modifiable par l'appli. Sans risque : la ligne de la partie
-- a déjà passé la sécurité de jeux_parties (user_id = la personne connectée).
-- ============================================================
create or replace function jeux_partie_finie() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.etat <> 'finie' or (tg_op = 'UPDATE' and old.etat = 'finie') then
    return new;
  end if;

  if new.type = 'jour' then
    insert into jeux_reponses (user_id, partie_id, rang, jour, mode, categorie, contenu_id, juste, reponse, temps_ms)
    select new.user_id, new.id, coalesce((r->>'rang')::int, o::int), new.jour, new.mode, new.categorie,
           nullif(r->>'id', ''), coalesce((r->>'juste')::boolean, false), left(r->>'reponse', 500), (r->>'temps_ms')::int
    from jsonb_array_elements(new.reponses) with ordinality as x(r, o)
    on conflict (partie_id, rang) do nothing;
  end if;

  insert into jeux_suivi as s (user_id, contenu_id, mode, nb_vu, nb_juste, dernier_vu, revoir_le, boite, retour_fait, maj_le)
  select new.user_id, u->>'id', new.mode,
         coalesce((u->>'nb_vu')::int, 1), coalesce((u->>'nb_juste')::int, 0),
         coalesce((u->>'dernier_vu')::date, new.jour), (u->>'revoir_le')::date,
         (u->>'boite')::smallint, coalesce((u->>'retour_fait')::boolean, false), now()
  from jsonb_array_elements(new.suivi) as y(u)
  where coalesce(u->>'id', '') <> ''
  on conflict (user_id, contenu_id) do update set
    nb_vu = excluded.nb_vu, nb_juste = excluded.nb_juste, dernier_vu = excluded.dernier_vu,
    revoir_le = excluded.revoir_le, boite = excluded.boite, retour_fait = excluded.retour_fait, maj_le = now();

  return new;
end $$;

drop trigger if exists jeux_partie_finie on jeux_parties;
create trigger jeux_partie_finie after insert or update of etat on jeux_parties
  for each row execute function jeux_partie_finie();

-- ============================================================
-- Vues pour les stats, le Hub et le Wrapped (elles respectent la sécurité de chaque table)
-- ============================================================

-- Une ligne par jour et par mode (parties du jour finies)
create or replace view jeux_bilan with (security_invoker = true) as
select user_id, jour, mode, categorie,
       count(*)::int as parties,
       round(avg(score))::int as score_moyen,
       max(score)::int as meilleur_score,
       coalesce(sum(bonnes), 0)::int as bonnes,
       coalesce(sum(total), 0)::int as questions,
       coalesce(sum(duree_s), 0)::int as secondes
from jeux_parties
where type = 'jour' and etat = 'finie'
group by user_id, jour, mode, categorie;

-- Réussite par mode et par thème (ou langage), depuis toujours
create or replace view jeux_reussite with (security_invoker = true) as
select r.user_id, r.mode, r.categorie,
       case when r.categorie = 'code' then coalesce(c.langage, c.theme, 'Autre') else coalesce(c.theme, c.niveau, 'Autre') end as theme,
       count(*)::int as vues,
       count(*) filter (where r.juste)::int as justes
from jeux_reponses r
left join jeux_contenus c on c.user_id = r.user_id and c.id = r.contenu_id
group by 1, 2, 3, 4;

-- ============================================================
-- Sécurité : chaque ligne n'est visible et modifiable que par sa propriétaire
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['jeux_parametres', 'jeux_lots', 'jeux_contenus', 'jeux_parties', 'jeux_reponses', 'jeux_suivi'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "mes_lignes" on %I', t);
    execute format('create policy "mes_lignes" on %I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

-- Les réponses sont écrites par la base (déclencheur ci-dessus) : l'appli ne peut que les lire ou les effacer
revoke insert, update on jeux_reponses from authenticated;
grant select on jeux_bilan, jeux_reussite to authenticated;
