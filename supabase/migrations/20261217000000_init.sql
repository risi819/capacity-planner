-- Kapazitätsplaner: Schema, Rechte (Row Level Security) und Funktionen.
-- Läuft auf Supabase (Postgres 15+). Alle Rechte werden in der Datenbank erzwungen,
-- die App kann sie also nicht versehentlich umgehen.

create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       citext not null,
  first_name  text check (char_length(first_name) <= 80),
  last_name   text check (char_length(last_name) <= 80),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.departments (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 120),
  created_by    uuid references public.profiles (id) on delete set null,
  max_percent   integer not null default 100 check (max_percent between 1 and 1000),
  auto_reset    boolean not null default false,
  current_year  integer not null default extract(year from now())::int
                check (current_year between 2000 and 2200),
  -- Ist eine Domain gesetzt, dürfen nur Adressen dieser Firma eingeladen werden.
  invite_domain citext,
  created_at    timestamptz not null default now()
);

create table public.department_members (
  department_id uuid not null references public.departments (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  role          text not null default 'member' check (role in ('owner', 'admin', 'member')),
  team_lead     text check (char_length(team_lead) <= 120),
  org_unit      text check (char_length(org_unit) <= 120),
  joined_at     timestamptz not null default now(),
  primary key (department_id, user_id)
);
create index department_members_user_idx on public.department_members (user_id);
create unique index department_members_one_owner
  on public.department_members (department_id) where role = 'owner';

create table public.invitations (
  id            uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  email         citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role          text not null default 'member' check (role in ('admin', 'member')),
  invited_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (department_id, email)
);
create index invitations_email_idx on public.invitations (email);

create table public.capacities (
  department_id uuid not null,
  user_id       uuid not null,
  year          integer not null,
  month         integer not null check (month between 1 and 12),
  percent       integer not null default 0 check (percent >= 0),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null,
  primary key (department_id, user_id, year, month),
  foreign key (department_id, user_id)
    references public.department_members (department_id, user_id) on delete cascade
);
create index capacities_dept_year_idx on public.capacities (department_id, year);

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (security definer, damit RLS-Policies nicht rekursiv werden)
-- ---------------------------------------------------------------------------

create or replace function public.my_role(dept uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.department_members
  where department_id = dept and user_id = auth.uid()
$$;

create or replace function public.is_member(dept uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.department_members
                 where department_id = dept and user_id = auth.uid())
$$;

create or replace function public.is_admin(dept uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role(dept) in ('owner', 'admin'), false)
$$;

create or replace function public.shares_department(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.department_members a
    join public.department_members b on a.department_id = b.department_id
    where a.user_id = auth.uid() and b.user_id = other)
$$;

-- Freemail-Anbieter gelten nicht als Firmen-Domain.
create or replace function public.company_domain(mail text)
returns citext language sql immutable as $$
  select case
    when split_part(lower(mail), '@', 2) = any (array[
      'gmail.com','googlemail.com','outlook.com','hotmail.com','hotmail.ch','live.com',
      'live.de','msn.com','yahoo.com','yahoo.de','yahoo.fr','icloud.com','me.com','mac.com',
      'gmx.ch','gmx.de','gmx.net','gmx.at','web.de','t-online.de','bluewin.ch','sunrise.ch',
      'hispeed.ch','protonmail.com','proton.me','aol.com','mail.com','yandex.com','zoho.com'])
      or position('@' in coalesce(mail, '')) = 0
    then null
    else split_part(lower(mail), '@', 2)::citext
  end
$$;

-- ---------------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------------

-- Neues Konto -> Profil anlegen (Name aus Microsoft/Google übernehmen, falls vorhanden)
-- und offene Einladungen annehmen.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := coalesce(meta->>'full_name', meta->>'name');
  fn text := nullif(btrim(coalesce(meta->>'given_name', meta->>'first_name', '')), '');
  ln text := nullif(btrim(coalesce(meta->>'family_name', meta->>'last_name', '')), '');
begin
  if fn is null and full_name is not null and position(' ' in btrim(full_name)) > 0 then
    fn := split_part(btrim(full_name), ' ', 1);
    ln := nullif(btrim(substr(btrim(full_name), length(fn) + 2)), '');
  end if;
  insert into public.profiles (id, email, first_name, last_name)
  values (new.id, coalesce(new.email, ''), fn, ln)
  on conflict (id) do nothing;
  perform public.accept_invitations_for(new.id, new.email);
  return new;
end $$;

create or replace function public.accept_invitations_for(uid uuid, mail text)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if mail is null or mail = '' then return 0; end if;
  with inv as (
    delete from public.invitations where email = mail::citext
    returning department_id, role
  ), ins as (
    insert into public.department_members (department_id, user_id, role)
    select department_id, uid, role from inv
    on conflict (department_id, user_id) do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- E-Mail-Änderungen ins Profil übernehmen.
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Profile: E-Mail und ID sind nicht änderbar.
create or replace function public.guard_profile()
returns trigger language plpgsql as $$
begin
  if new.id <> old.id or new.email <> old.email then
    if current_user in ('authenticated', 'anon') then
      raise exception 'E-Mail kann hier nicht geändert werden';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

-- Abteilung: Einladungs-Domain darf nur der Owner ändern, das Jahr nur über die Reset-Funktion.
create or replace function public.guard_department()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.invite_domain is distinct from old.invite_domain
       and coalesce(public.my_role(old.id), '') <> 'owner' then
      raise exception 'Nur der Owner kann die Einladungs-Domain ändern';
    end if;
    if new.current_year <> old.current_year then
      raise exception 'Das Jahr wird über „Neues Jahr starten“ geändert';
    end if;
    if new.created_by is distinct from old.created_by then
      raise exception 'Ersteller kann nicht geändert werden';
    end if;
  end if;
  return new;
end $$;
create trigger departments_guard before update on public.departments
  for each row execute function public.guard_department();

-- Mitglieder: Rollen vergibt nur der Owner; der Owner bleibt Owner.
create or replace function public.guard_member()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.department_id <> old.department_id or new.user_id <> old.user_id then
      raise exception 'Mitgliedschaft kann nicht verschoben werden';
    end if;
    if new.role <> old.role then
      if coalesce(public.my_role(old.department_id), '') <> 'owner' then
        raise exception 'Nur der Owner kann Rechte vergeben';
      end if;
      if old.role = 'owner' or new.role = 'owner' then
        raise exception 'Die Owner-Rolle kann nicht geändert werden';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger department_members_guard before update on public.department_members
  for each row execute function public.guard_member();

-- Einladungen: Domain-Regel und wer welche Rolle vergeben darf.
create or replace function public.guard_invitation()
returns trigger language plpgsql as $$
declare dom citext;
begin
  new.email := lower(btrim(new.email));
  select invite_domain into dom from public.departments where id = new.department_id;
  if dom is not null and split_part(new.email, '@', 2)::citext <> dom then
    raise exception 'Es können nur Adressen von @% eingeladen werden', dom;
  end if;
  if current_user in ('authenticated', 'anon') then
    if new.role = 'admin' and coalesce(public.my_role(new.department_id), '') <> 'owner' then
      raise exception 'Nur der Owner kann Admins einladen';
    end if;
    new.invited_by := auth.uid();
  end if;
  if exists (select 1 from public.department_members m join public.profiles p on p.id = m.user_id
             where m.department_id = new.department_id and p.email = new.email) then
    raise exception 'Diese Person ist bereits Mitglied';
  end if;
  return new;
end $$;
create trigger invitations_guard before insert on public.invitations
  for each row execute function public.guard_invitation();

-- Kapazitäten: nur im aktuellen Jahr und höchstens bis zum Maximum.
create or replace function public.guard_capacity()
returns trigger language plpgsql as $$
declare d public.departments;
begin
  select * into d from public.departments where id = new.department_id;
  if current_user in ('authenticated', 'anon') then
    if new.year <> d.current_year then
      raise exception 'Vergangene Jahre sind archiviert und können nicht geändert werden';
    end if;
    new.updated_by := auth.uid();
  end if;
  if new.percent > d.max_percent then
    raise exception 'Maximal % %% pro Monat erlaubt', d.max_percent;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger capacities_guard before insert or update on public.capacities
  for each row execute function public.guard_capacity();

-- ---------------------------------------------------------------------------
-- Funktionen, die die App aufruft
-- ---------------------------------------------------------------------------

create or replace function public.create_department(dept_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  new_id uuid;
  mail text;
begin
  if uid is null then raise exception 'Nicht angemeldet'; end if;
  select email into mail from public.profiles where id = uid;
  insert into public.departments (name, created_by, invite_domain)
  values (btrim(dept_name), uid, public.company_domain(mail))
  returning id into new_id;
  insert into public.department_members (department_id, user_id, role)
  values (new_id, uid, 'owner');
  return new_id;
end $$;

create or replace function public.accept_my_invitations()
returns integer language plpgsql security definer set search_path = public as $$
declare mail text;
begin
  if auth.uid() is null then return 0; end if;
  select email into mail from auth.users where id = auth.uid();
  return public.accept_invitations_for(auth.uid(), mail);
end $$;

-- Manuell: neues Jahr starten (aktuelles Jahr + 1). Personen und Angaben bleiben,
-- die Prozente des neuen Jahres starten bei 0; das alte Jahr bleibt als Archiv.
create or replace function public.start_new_year(dept uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare y integer;
begin
  if not public.is_admin(dept) then raise exception 'Nur Admins können das Board zurücksetzen'; end if;
  update public.departments set current_year = current_year + 1
  where id = dept returning current_year into y;
  delete from public.capacities where department_id = dept and year >= y;
  return y;
end $$;

-- Automatisch: wenn aktiviert und das Kalenderjahr weiter ist als das Board.
create or replace function public.ensure_current_year(dept uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare d public.departments; now_year integer := extract(year from now())::int;
begin
  if not public.is_member(dept) then raise exception 'Kein Zugriff'; end if;
  select * into d from public.departments where id = dept for update;
  if d.auto_reset and d.current_year < now_year then
    update public.departments set current_year = now_year where id = dept;
    delete from public.capacities where department_id = dept and year >= now_year;
    return now_year;
  end if;
  return d.current_year;
end $$;

-- Owner übergibt die Abteilung an ein anderes Mitglied.
create or replace function public.transfer_ownership(dept uuid, new_owner uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.my_role(dept), '') <> 'owner' then
    raise exception 'Nur der Owner kann die Abteilung übergeben';
  end if;
  if not exists (select 1 from public.department_members
                 where department_id = dept and user_id = new_owner) then
    raise exception 'Person ist kein Mitglied';
  end if;
  update public.department_members set role = 'admin'
  where department_id = dept and user_id = auth.uid();
  update public.department_members set role = 'owner'
  where department_id = dept and user_id = new_owner;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles           enable row level security;
alter table public.departments        enable row level security;
alter table public.department_members enable row level security;
alter table public.invitations        enable row level security;
alter table public.capacities         enable row level security;

create policy "profiles: sich selbst und Kollegen sehen" on public.profiles
  for select to authenticated using (id = auth.uid() or public.shares_department(id));
create policy "profiles: eigenes Profil ändern" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "departments: Mitglieder sehen" on public.departments
  for select to authenticated using (public.is_member(id));
create policy "departments: Admins ändern" on public.departments
  for update to authenticated using (public.is_admin(id)) with check (public.is_admin(id));
create policy "departments: Owner löscht" on public.departments
  for delete to authenticated using (public.my_role(id) = 'owner');

create policy "members: Mitglieder sehen einander" on public.department_members
  for select to authenticated using (public.is_member(department_id));
create policy "members: eigene Zeile oder als Admin ändern" on public.department_members
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin(department_id))
  with check (user_id = auth.uid() or public.is_admin(department_id));
create policy "members: Owner entfernt, jeder kann austreten" on public.department_members
  for delete to authenticated
  using (role <> 'owner' and (public.my_role(department_id) = 'owner' or user_id = auth.uid()));

create policy "invitations: Admins sehen" on public.invitations
  for select to authenticated using (public.is_admin(department_id));
create policy "invitations: Admins laden ein" on public.invitations
  for insert to authenticated with check (public.is_admin(department_id));
create policy "invitations: Admins ziehen zurück" on public.invitations
  for delete to authenticated using (public.is_admin(department_id));

create policy "capacities: Mitglieder sehen" on public.capacities
  for select to authenticated using (public.is_member(department_id));
create policy "capacities: eigene Zeile oder Admin (anlegen)" on public.capacities
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(department_id) or public.is_admin(department_id));
create policy "capacities: eigene Zeile oder Admin (ändern)" on public.capacities
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin(department_id))
  with check (user_id = auth.uid() or public.is_admin(department_id));
create policy "capacities: eigene Zeile oder Admin (löschen)" on public.capacities
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin(department_id));

-- ---------------------------------------------------------------------------
-- Rechte für die Rollen und Live-Updates
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke execute on function public.accept_invitations_for(uuid, text) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.create_department(text),
  public.accept_my_invitations(), public.start_new_year(uuid),
  public.ensure_current_year(uuid), public.transfer_ownership(uuid, uuid)
  to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.capacities, public.department_members;
  end if;
end $$;
alter table public.capacities replica identity full;
