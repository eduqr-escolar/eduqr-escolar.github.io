begin;
create schema if not exists eduqr_private;
revoke all on schema eduqr_private from public, anon, authenticated;
grant usage on schema eduqr_private to authenticated;
create or replace function eduqr_private.teacher_allowed() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=auth.uid() and (u.banned_until is null or u.banned_until<=now()))
$$;
revoke all on function eduqr_private.teacher_allowed() from public,anon;
grant execute on function eduqr_private.teacher_allowed() to authenticated;
create or replace function public.eduqr_teacher_allowed() returns boolean language sql stable security invoker set search_path='' as $$ select eduqr_private.teacher_allowed() $$;
revoke all on function public.eduqr_teacher_allowed() from public,anon;
grant execute on function public.eduqr_teacher_allowed() to authenticated;
drop policy if exists teacher_access_allowed on public.eduqr_state; create policy teacher_access_allowed on public.eduqr_state as restrictive for all to authenticated using ((select eduqr_private.teacher_allowed())) with check ((select eduqr_private.teacher_allowed()));
drop policy if exists teacher_access_allowed on public.eduqr_grades; create policy teacher_access_allowed on public.eduqr_grades as restrictive for all to authenticated using ((select eduqr_private.teacher_allowed())) with check ((select eduqr_private.teacher_allowed()));
drop policy if exists teacher_access_allowed on public.eduqr_exams; create policy teacher_access_allowed on public.eduqr_exams as restrictive for all to authenticated using ((select eduqr_private.teacher_allowed())) with check ((select eduqr_private.teacher_allowed()));
drop policy if exists teacher_access_allowed on public.eduqr_portal_access; create policy teacher_access_allowed on public.eduqr_portal_access as restrictive for all to authenticated using ((select eduqr_private.teacher_allowed())) with check ((select eduqr_private.teacher_allowed()));
create or replace function public.eduqr_portal_manage(p_student text,p_hash text) returns boolean language plpgsql security definer set search_path='' as $$
declare v_owner uuid:=auth.uid();
begin
 if v_owner is null or not eduqr_private.teacher_allowed() then raise exception 'Acesso bloqueado ou sessão inválida' using errcode='42501'; end if;
 if p_hash is null then delete from public.eduqr_portal_access where owner=v_owner and student_id=p_student; return true; end if;
 if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid hash'; end if;
 if not exists(select 1 from public.eduqr_state s cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x where s.owner=v_owner and x->>'id'=p_student) then return false; end if;
 insert into public.eduqr_portal_access(owner,student_id,code_hash) values(v_owner,p_student,p_hash) on conflict(owner,student_id) do update set code_hash=excluded.code_hash;
 return true;
end $$;
commit;