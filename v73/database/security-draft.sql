-- 7.3 SECURITY DRAFT. Isolated test DB only; requires schema-draft.sql and legacy 7.2 SQL.
-- Restrictive policies AND existing owner policies; do not grant additional access.
begin;
create function eduqr73_private.grade_allowed(y integer,s text,student text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.eduqr_state st
 cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') x
 join public.eduqr73_subjects c on c.name=s
 where st.owner=(select eduqr73_private.school_owner()) and x->>'id'=student
 and eduqr73_private.scope(y,x->>'turma',s))
$$;
create function eduqr73_private.exam_allowed(c jsonb,r jsonb)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare y integer; t text; s text;
begin
 if not eduqr73_private.active() or pg_catalog.jsonb_typeof(c) is distinct from 'object' or pg_catalog.jsonb_typeof(r) is distinct from 'object' or coalesce(c->>'year','') !~ '^[0-9]{4}$' then return false; end if;
 y:=(c->>'year')::integer; t:=c->>'turma'; s:=c->>'subject';
 if y not between 2000 and 2100 or t is null or s is null or not eduqr73_private.scope(y,t,s) or not exists(select 1 from public.eduqr73_subjects where name=s) then return false; end if;
 return not exists(select 1 from pg_catalog.jsonb_object_keys(r) k where not exists(select 1 from eduqr73_private.roster(y,t,s) q where q.id=k));
end; $$;
revoke all on function eduqr73_private.grade_allowed(integer,text,text),eduqr73_private.exam_allowed(jsonb,jsonb) from public,anon,authenticated;
grant execute on function eduqr73_private.grade_allowed(integer,text,text),eduqr73_private.exam_allowed(jsonb,jsonb) to authenticated;
create policy eduqr73_grades_guard on public.eduqr_grades as restrictive for all to authenticated
using(owner=(select auth.uid()) and eduqr73_private.grade_allowed(year,subject,student_id))
with check(owner=(select auth.uid()) and eduqr73_private.grade_allowed(year,subject,student_id));
create policy eduqr73_exams_guard on public.eduqr_exams as restrictive for all to authenticated
using(owner=(select auth.uid()) and eduqr73_private.exam_allowed(config,results))
with check(owner=(select auth.uid()) and eduqr73_private.exam_allowed(config,results));
-- Fail closed until the individual activity workspace write path is integrated.
-- Existing teachers cannot change the JSON roster, call legacy save or restore backups.
create policy eduqr73_state_read_guard on public.eduqr_state as restrictive for select to authenticated
using(owner=(select auth.uid()) and (select eduqr73_private.active()));
create policy eduqr73_state_insert_guard on public.eduqr_state as restrictive for insert to authenticated
with check(owner=(select auth.uid()) and (select eduqr73_private.admin()));
create policy eduqr73_state_update_guard on public.eduqr_state as restrictive for update to authenticated
using(owner=(select auth.uid()) and (select eduqr73_private.admin()))
with check(owner=(select auth.uid()) and (select eduqr73_private.admin()));
create policy eduqr73_state_delete_guard on public.eduqr_state as restrictive for delete to authenticated
using(owner=(select auth.uid()) and (select eduqr73_private.admin()));
-- Replace legacy SECURITY DEFINER portal management with admin-only ownership check.
create or replace function public.eduqr_portal_manage(p_student text,p_hash text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_owner uuid:=auth.uid();
begin
 if v_owner is null or not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_student is null or p_student !~ '^[a-zA-Z0-9-]{1,100}$' then raise exception 'Identificador inválido'; end if;
 if p_hash is null then delete from public.eduqr_portal_access where owner=v_owner and student_id=p_student; return true; end if;
 if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Código inválido'; end if;
 if not exists(select 1 from public.eduqr_state st cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') x where st.owner=v_owner and x->>'id'=p_student) then return false; end if;
 insert into public.eduqr_portal_access(owner,student_id,code_hash) values(v_owner,p_student,p_hash)
 on conflict(owner,student_id) do update set code_hash=excluded.code_hash;
 return true;
end; $$;
revoke all on function public.eduqr_portal_manage(text,text) from public,anon,authenticated;
grant execute on function public.eduqr_portal_manage(text,text) to authenticated;
-- Prevent bypass of the new portal filters via old anonymous endpoints in pilot.
revoke all on function public.eduqr_portal_read(uuid,text,text),public.eduqr_grades_read(uuid,text,text) from public,anon,authenticated;
commit;