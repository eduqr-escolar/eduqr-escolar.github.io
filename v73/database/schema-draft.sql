-- EduQR 7.3: isolated test database only. Requires existing 7.2 schema.
-- No production data. Do not execute until test project is ACTIVE_HEALTHY.
begin;
create schema eduqr73_private;
revoke all on schema eduqr73_private from public,anon,authenticated;
grant usage on schema eduqr73_private to authenticated;
create table public.eduqr73_members(
 user_id uuid primary key references auth.users(id) on delete restrict,
 name text not null check(length(trim(name)) between 1 and 150),
 role text not null check(role in ('admin','teacher')),
 active boolean not null default true
);
create unique index eduqr73_one_admin on public.eduqr73_members(role) where role='admin';
create table public.eduqr73_subjects(name text primary key check(length(trim(name)) between 1 and 100));
create table public.eduqr73_assignments(
 teacher uuid not null references public.eduqr73_members(user_id),
 subject text not null references public.eduqr73_subjects(name),
 turma text not null check(length(trim(turma)) between 1 and 100),
 year integer not null check(year between 2000 and 2100),
 primary key(teacher,subject,turma,year)
);
create function eduqr73_private.admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.eduqr73_members where user_id=(select auth.uid()) and role='admin' and active)
$$;
create function eduqr73_private.active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.eduqr73_members where user_id=(select auth.uid()) and active)
$$;
create function eduqr73_private.school_owner() returns uuid language sql stable security definer set search_path='' as $$
 select user_id from public.eduqr73_members where role='admin' and active and (select eduqr73_private.active())
$$;
create function eduqr73_private.scope(y integer,t text,s text) returns boolean language sql stable security definer set search_path='' as $$
 select (select eduqr73_private.admin()) or exists(select 1 from public.eduqr73_assignments a join public.eduqr73_members m on m.user_id=a.teacher where a.teacher=(select auth.uid()) and m.active and m.role='teacher' and a.year=y and a.turma=t and a.subject=s)
$$;
-- The private helper only returns three permitted fields, never the administrator's JSON state.
create function eduqr73_private.roster(y integer,t text,s text)
 returns table(id text,nome text,turma text) language sql stable security definer set search_path='' as $$
 select v->>'id',v->>'nome',v->>'turma'
 from public.eduqr_state st cross join lateral jsonb_array_elements(coalesce(st.payload->'students','[]'::jsonb)) v
 where st.owner=(select eduqr73_private.school_owner())
 and eduqr73_private.scope(y,t,s) and v->>'turma'=t and nullif(v->>'id','') is not null
$$;
revoke all on all functions in schema eduqr73_private from public,anon,authenticated;
grant execute on function eduqr73_private.admin(),eduqr73_private.active(),eduqr73_private.school_owner(),eduqr73_private.scope(integer,text,text),eduqr73_private.roster(integer,text,text) to authenticated;
create function public.eduqr73_roster(p_year integer,p_turma text,p_subject text)
 returns table(id text,nome text,turma text) language sql stable security invoker set search_path='' as $$
 select * from eduqr73_private.roster(p_year,p_turma,p_subject)
$$;
revoke all on function public.eduqr73_roster(integer,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_roster(integer,text,text) to authenticated;
create function public.eduqr73_school_owner() returns uuid language sql stable security invoker set search_path='' as $$
 select eduqr73_private.school_owner()
$$;
revoke all on function public.eduqr73_school_owner() from public,anon,authenticated;
grant execute on function public.eduqr73_school_owner() to authenticated;
alter table public.eduqr73_members enable row level security;
alter table public.eduqr73_subjects enable row level security;
alter table public.eduqr73_assignments enable row level security;
revoke all on public.eduqr73_members,public.eduqr73_subjects,public.eduqr73_assignments from public,anon,authenticated;
grant select on public.eduqr73_members to authenticated;
grant update(active) on public.eduqr73_members to authenticated;
grant select,insert on public.eduqr73_subjects to authenticated;
grant select,insert,delete on public.eduqr73_assignments to authenticated;
create policy members_select on public.eduqr73_members for select to authenticated using(user_id=(select auth.uid()) or (select eduqr73_private.admin()));
create policy members_update on public.eduqr73_members for update to authenticated using((select eduqr73_private.admin()) and role='teacher') with check((select eduqr73_private.admin()) and role='teacher');
create policy subjects_select on public.eduqr73_subjects for select to authenticated using((select eduqr73_private.active()));
create policy subjects_insert on public.eduqr73_subjects for insert to authenticated with check((select eduqr73_private.admin()));
create policy assignments_select on public.eduqr73_assignments for select to authenticated using((select eduqr73_private.admin()) or (teacher=(select auth.uid()) and (select eduqr73_private.active())));
create policy assignments_insert on public.eduqr73_assignments for insert to authenticated with check((select eduqr73_private.admin()) and exists(select 1 from public.eduqr73_members m where m.user_id=teacher and m.role='teacher'));
create policy assignments_delete on public.eduqr73_assignments for delete to authenticated using((select eduqr73_private.admin()));
commit;