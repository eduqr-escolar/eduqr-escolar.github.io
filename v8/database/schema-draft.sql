-- Development project only. Do not apply to production.
begin;
create schema if not exists eduqr8_private;
revoke all on schema eduqr8_private from public,anon,authenticated;
grant usage on schema eduqr8_private to authenticated;
create table public.e8_members(
 user_id uuid primary key references auth.users(id) on delete restrict,
 name text not null check(length(trim(name)) between 1 and 150),
 role text not null check(role in ('admin','teacher')),
 active boolean not null default true
);
create unique index e8_single_admin on public.e8_members(role) where role='admin';
create table public.e8_students(
 legacy_owner uuid not null, student_id text not null,
 name text not null check(length(trim(name)) between 1 and 200),
 primary key(legacy_owner,student_id)
);
create table public.e8_enrollments(
 legacy_owner uuid not null, student_id text not null, year integer not null check(year between 2000 and 2100),
 turma text not null check(length(trim(turma)) between 1 and 100),
 primary key(legacy_owner,student_id,year),
 foreign key(legacy_owner,student_id) references public.e8_students
);
create table public.e8_subjects(id bigint generated always as identity primary key,name text not null unique check(length(trim(name)) between 1 and 100));
create table public.e8_assignments(
 teacher uuid not null references public.e8_members(user_id),year integer not null check(year between 2000 and 2100),
 turma text not null check(length(trim(turma)) between 1 and 100), subject bigint not null references public.e8_subjects,
 primary key(teacher,year,turma,subject)
);
create function eduqr8_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.e8_members m where m.user_id=(select auth.uid()) and m.role='admin' and m.active)
$$;
create function eduqr8_private.is_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.e8_members m where m.user_id=(select auth.uid()) and m.active)
$$;
create function eduqr8_private.can_class(y integer,t text) returns boolean language sql stable security definer set search_path='' as $$
 select eduqr8_private.is_admin() or exists(select 1 from public.e8_assignments a join public.e8_members m on m.user_id=a.teacher where a.teacher=(select auth.uid()) and m.active and m.role='teacher' and a.year=y and a.turma=t)
$$;
create function eduqr8_private.can_student(o uuid,s text) returns boolean language sql stable security definer set search_path='' as $$
 select eduqr8_private.is_admin() or exists(select 1 from public.e8_enrollments e join public.e8_assignments a on a.year=e.year and a.turma=e.turma join public.e8_members m on m.user_id=a.teacher where e.legacy_owner=o and e.student_id=s and a.teacher=(select auth.uid()) and m.active and m.role='teacher')
$$;
revoke all on all functions in schema eduqr8_private from public,anon,authenticated;
grant execute on all functions in schema eduqr8_private to authenticated;
alter table public.e8_members enable row level security;
alter table public.e8_students enable row level security;
alter table public.e8_enrollments enable row level security;
alter table public.e8_subjects enable row level security;
alter table public.e8_assignments enable row level security;
revoke all on public.e8_members,public.e8_students,public.e8_enrollments,public.e8_subjects,public.e8_assignments from public,anon,authenticated;
grant select on public.e8_members to authenticated;
grant select,insert,update on public.e8_students,public.e8_enrollments,public.e8_subjects to authenticated;
grant select,insert,delete on public.e8_assignments to authenticated;
grant update(active) on public.e8_members to authenticated;
create policy members_read on public.e8_members for select to authenticated using(user_id=(select auth.uid()) or (select eduqr8_private.is_admin()));
create policy members_block on public.e8_members for update to authenticated using((select eduqr8_private.is_admin()) and role='teacher') with check((select eduqr8_private.is_admin()) and role='teacher');
create policy students_read on public.e8_students for select to authenticated using(eduqr8_private.can_student(legacy_owner,student_id));
create policy students_insert on public.e8_students for insert to authenticated with check((select eduqr8_private.is_admin()));
create policy students_update on public.e8_students for update to authenticated using((select eduqr8_private.is_admin())) with check((select eduqr8_private.is_admin()));
create policy enroll_read on public.e8_enrollments for select to authenticated using(eduqr8_private.can_class(year,turma));
create policy enroll_insert on public.e8_enrollments for insert to authenticated with check((select eduqr8_private.is_admin()));
create policy enroll_update on public.e8_enrollments for update to authenticated using((select eduqr8_private.is_admin())) with check((select eduqr8_private.is_admin()));
create policy subject_read on public.e8_subjects for select to authenticated using((select eduqr8_private.is_active()));
create policy subject_insert on public.e8_subjects for insert to authenticated with check((select eduqr8_private.is_admin()));
create policy subject_update on public.e8_subjects for update to authenticated using((select eduqr8_private.is_admin())) with check((select eduqr8_private.is_admin()));
create policy assignment_read on public.e8_assignments for select to authenticated using((select eduqr8_private.is_admin()) or (teacher=(select auth.uid()) and (select eduqr8_private.is_active())));
create policy assignment_insert on public.e8_assignments for insert to authenticated with check((select eduqr8_private.is_admin()) and exists(select 1 from public.e8_members m where m.user_id=teacher and m.role='teacher'));
create policy assignment_delete on public.e8_assignments for delete to authenticated using((select eduqr8_private.is_admin()));
commit;