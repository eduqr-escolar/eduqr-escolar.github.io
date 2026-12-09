-- DRAFT ONLY. Experimental database after all prior drafts. No automatic year inference.
begin;
create table eduqr73_private.enrollments(
 school_owner uuid not null references public.eduqr73_members(user_id) on delete restrict,
 student_id text not null check(student_id ~ '^[a-zA-Z0-9-]{1,100}$'),
 year integer not null check(year between 2000 and 2100),
 turma text not null check(turma in ('1ª Série A','1ª Série B','1ª Série C','1ª Série D','1ª Série E','2ª Série A','2ª Série B','2ª Série C','2ª Série D','3ª Série A','3ª Série B','3ª Série C','3ª Série D','Prova Final')),
 created_at timestamptz not null default now(),
 primary key(school_owner,student_id,year)
);
create index eduqr73_enrollment_class on eduqr73_private.enrollments(school_owner,year,turma);
alter table eduqr73_private.enrollments enable row level security;
revoke all on eduqr73_private.enrollments from public,anon,authenticated;
create function eduqr73_private.enroll_student(p_student text,p_year integer,p_turma text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); old_class text; v jsonb;
begin
 if u is null or not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_student is null or p_student !~ '^[a-zA-Z0-9-]{1,100}$' or p_year is null or p_year not between 2000 and 2100 or p_turma is null then raise exception 'Matrícula inválida'; end if;
 -- Serialize changes with roster and activity mutations. No destructive transfer.
 select payload into v from public.eduqr_state where owner=u for update;
 if not exists(select 1 from pg_catalog.jsonb_array_elements(v->'students') a where a->>'id'=p_student) then raise exception 'Estudante não encontrado'; end if;
 select turma into old_class from eduqr73_private.enrollments where school_owner=u and student_id=p_student and year=p_year;
 if old_class is not null and old_class<>p_turma then raise exception 'Já existe matrícula nesse ano. Transferência no mesmo ano ainda não disponível.'; end if;
 insert into eduqr73_private.enrollments(school_owner,student_id,year,turma) values(u,p_student,p_year,p_turma) on conflict(school_owner,student_id,year) do nothing;
 return pg_catalog.jsonb_build_object('id',p_student,'year',p_year,'turma',p_turma);
end; $$;
create function eduqr73_private.enrollment_history(p_student text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v jsonb;
begin
 if not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',student_id,'year',year,'turma',turma) order by year desc),'[]'::jsonb) into v
 from eduqr73_private.enrollments where school_owner=auth.uid() and student_id=p_student;
 return v;
end; $$;
-- Annual enrollment becomes authoritative: no fallback to legacy current class.
-- Explicitly seed and validate all relevant years before enabling these replacements.
create or replace function eduqr73_private.roster(y integer,t text,s text)
returns table(id text,nome text,turma text) language sql stable security definer set search_path='' as $$
 select e.student_id,v->>'nome',e.turma
 from public.eduqr_state st
 join eduqr73_private.enrollments e on e.school_owner=st.owner
 cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') v
 where st.owner=(select eduqr73_private.school_owner()) and e.year=y and e.turma=t and v->>'id'=e.student_id
 and eduqr73_private.scope(y,t,s) and exists(select 1 from public.eduqr73_subjects where name=s)
$$;
create or replace function eduqr73_private.grade_allowed(y integer,s text,student text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from eduqr73_private.enrollments e join public.eduqr_state st on st.owner=e.school_owner
 cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') v
 join public.eduqr73_subjects c on c.name=s
 where e.school_owner=(select eduqr73_private.school_owner()) and e.student_id=student and e.year=y and v->>'id'=student and eduqr73_private.scope(y,e.turma,s))
$$;
revoke all on function eduqr73_private.enroll_student(text,integer,text),eduqr73_private.enrollment_history(text) from public,anon,authenticated;
grant execute on function eduqr73_private.enroll_student(text,integer,text),eduqr73_private.enrollment_history(text) to authenticated;
create function public.eduqr73_enroll_student(p_student text,p_year integer,p_turma text) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.enroll_student(p_student,p_year,p_turma) $$;
create function public.eduqr73_enrollment_history(p_student text) returns jsonb language sql stable security invoker set search_path='' as $$ select eduqr73_private.enrollment_history(p_student) $$;
revoke all on function public.eduqr73_enroll_student(text,integer,text),public.eduqr73_enrollment_history(text) from public,anon,authenticated;
grant execute on function public.eduqr73_enroll_student(text,integer,text),public.eduqr73_enrollment_history(text) to authenticated;
commit;