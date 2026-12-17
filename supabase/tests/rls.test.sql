\set ON_ERROR_STOP 1
-- Test-Personen
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', 'anna.muster@firma.ch', '{"given_name":"Anna","family_name":"Muster"}'),
 ('00000000-0000-0000-0000-00000000000b', 'ben.beispiel@firma.ch', '{"full_name":"Ben Beispiel"}'),
 ('00000000-0000-0000-0000-00000000000c', 'carla@gmail.com', '{}');

select first_name, last_name from profiles order by email;

-- Anna erstellt eine Abteilung
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select create_department('PMO Schweiz') as dept \gset
select invite_domain, max_percent, current_year = extract(year from now())::int as this_year from departments;

-- Einladung an fremde Domain wird abgelehnt
do $$ begin
  insert into invitations (department_id, email) select id, 'carla@gmail.com' from departments;
  raise exception 'FEHLER: fremde Domain akzeptiert';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK abgelehnt: %', sqlerrm;
end $$;

insert into invitations (department_id, email) values (:'dept', 'Ben.Beispiel@firma.ch');
-- Ben loggt sich ein -> wird Mitglied
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b2', 'x@y.ch'); -- unrelated
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select accept_my_invitations() as accepted;
select count(*) as members_seen_by_ben from department_members;

-- Ben trägt eigene Kapazität ein
insert into capacities (department_id, user_id, year, month, percent)
  values (:'dept', '00000000-0000-0000-0000-00000000000b', extract(year from now())::int, 1, 80);
-- Ben darf Annas Zeile nicht ändern (RLS)
do $$ begin
  insert into capacities (department_id, user_id, year, month, percent)
    select id, '00000000-0000-0000-0000-00000000000a', current_year, 1, 50 from departments;
  raise exception 'FEHLER: fremde Zeile';
exception when insufficient_privilege then raise notice 'OK fremde Zeile blockiert';
end $$;
-- über Maximum
do $$ begin
  update capacities set percent = 150;
  raise exception 'FEHLER: Maximum';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK Maximum: %', sqlerrm;
end $$;
-- Ben darf sich keine Admin-Rolle geben
do $$ begin
  update department_members set role = 'admin' where user_id = auth.uid();
  raise exception 'FEHLER: Rolle';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK Rolle: %', sqlerrm;
end $$;
-- Ben darf eigene Org Unit setzen
update department_members set org_unit = 'PM Industrie', team_lead = 'Anna Muster' where user_id = auth.uid();
-- Ben darf kein neues Jahr starten
do $$ begin
  perform start_new_year(id) from departments;
  raise exception 'FEHLER: Reset';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK Reset: %', sqlerrm;
end $$;

-- Carla (nicht eingeladen) sieht nichts
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
select (select count(*) from departments) as d, (select count(*) from capacities) as c,
       (select count(*) from department_members) as m, (select count(*) from profiles) as p;

-- Anna macht Ben zum Admin, setzt Maximum, startet neues Jahr
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
update department_members set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000b';
update departments set max_percent = 120;
select start_new_year(:'dept') = extract(year from now())::int + 1 as new_year_ok;
select team_lead, org_unit, role from department_members where user_id = '00000000-0000-0000-0000-00000000000b';
select year, percent from capacities;
-- Archiv ist read-only
do $$ begin
  update capacities set percent = 10;
  raise exception 'FEHLER: Archiv';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK Archiv: %', sqlerrm;
end $$;
-- Admin Ben trägt für Anna ein (neues Jahr)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
insert into capacities (department_id, user_id, year, month, percent)
  select id, '00000000-0000-0000-0000-00000000000a', current_year, 3, 110 from departments;
-- Admin darf keine Domain ändern
do $$ begin
  update departments set invite_domain = null;
  raise exception 'FEHLER: Domain';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK Domain: %', sqlerrm;
end $$;
-- Admin darf keine Admins einladen
do $$ begin
  insert into invitations (department_id, email, role) select id, 'z@firma.ch', 'admin' from departments;
  raise exception 'FEHLER: Admin-Einladung';
exception when raise_exception then
  if sqlerrm like 'FEHLER%' then raise; end if;
  raise notice 'OK Admin-Einladung: %', sqlerrm;
end $$;
-- Auto-Reset
reset role;
update departments set auto_reset = true, current_year = extract(year from now())::int - 1;
set role authenticated;
select ensure_current_year(:'dept') = extract(year from now())::int as auto_reset_ok;
select 'ALLE TESTS OK' as result;
