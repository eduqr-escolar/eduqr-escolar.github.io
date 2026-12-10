-- Admin-only atomic removal of a class from the administrator's own account.
-- This script installs the operation; no records are removed until it is called.
begin;
create schema if not exists eduqr_private;
revoke all on schema eduqr_private from public, anon, authenticated;
grant usage on schema eduqr_private to authenticated;
create or replace function eduqr_private.delete_admin_class(p_name text,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); old_state jsonb; next_state jsonb; rev bigint;
 names jsonb; student_ids text[]; activity_ids text[];
 n_students integer; n_activities integer; n_grades integer; n_exams integer; n_portal integer;
begin
 if u is distinct from 'b1a0fe87-851d-4954-a628-a96521b107e4'::uuid then raise exception 'Acesso exclusivo do administrador.' using errcode='42501'; end if;
 if p_name is null or length(p_name)=0 or length(p_name)>100 then raise exception 'Turma inválida.'; end if;
 select payload,revision into old_state,rev from public.eduqr_state where owner=u for update;
 if not found or rev is distinct from p_revision then raise exception 'Dados alterados. Sincronize e tente novamente.'; end if;
 select coalesce(jsonb_agg(distinct name),'[]'::jsonb) into names from (
   select jsonb_array_elements_text(coalesce(old_state->'classes','[]'::jsonb)) as name
   union select a->>'turma' from jsonb_array_elements(coalesce(old_state->'students','[]'::jsonb)) a
   union select a->>'turma' from jsonb_array_elements(coalesce(old_state->'activities','[]'::jsonb)) a
   union select t.value->'item'->>'turma' from jsonb_each(coalesce(old_state->'trash','{}'::jsonb)) t
   union select unnest(array['1ª Série A','1ª Série B','1ª Série C','1ª Série D','1ª Série E','2ª Série A','2ª Série B','2ª Série C','2ª Série D','3ª Série A','3ª Série B','3ª Série C','3ª Série D','Prova Final']) where coalesce(old_state->'classRegistryInitialized','false'::jsonb) <> 'true'::jsonb
 ) all_names where name is not null and name<>'';
 if not (names ? p_name) then raise exception 'Turma não encontrada.'; end if;
 select coalesce(array_agg(distinct id),'{}'::text[]) into student_ids from (
 select a->>'id' id from jsonb_array_elements(coalesce(old_state->'students','[]'::jsonb)) a where a->>'turma'=p_name
 union select t.value->'item'->>'id' from jsonb_each(coalesce(old_state->'trash','{}'::jsonb)) t where t.value->>'kind'='student' and t.value->'item'->>'turma'=p_name
 ) s where id is not null;
 select coalesce(array_agg(distinct id),'{}'::text[]) into activity_ids from (
 select a->>'id' id from jsonb_array_elements(coalesce(old_state->'activities','[]'::jsonb)) a where a->>'turma'=p_name
 union select t.value->'item'->>'id' from jsonb_each(coalesce(old_state->'trash','{}'::jsonb)) t where t.value->>'kind'='activity' and t.value->'item'->>'turma'=p_name
 ) s where id is not null;
 n_students:=cardinality(student_ids); n_activities:=cardinality(activity_ids);
 next_state:=old_state||jsonb_build_object(
 'classRegistryInitialized',true,'classes',names-p_name,
 'classSubjects',(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(old_state->'classSubjects','[]'::jsonb)) x where x->>'name' is distinct from p_name),
 'students',(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(old_state->'students','[]'::jsonb)) x where x->>'turma' is distinct from p_name),
 'activities',(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(old_state->'activities','[]'::jsonb)) x where x->>'turma' is distinct from p_name),
 'records',(select coalesce(jsonb_object_agg(r.key,r.value),'{}'::jsonb) from jsonb_each(coalesce(old_state->'records','{}'::jsonb)) r where not(split_part(r.key,'|',1)=any(activity_ids) or split_part(r.key,'|',2)=any(student_ids))),
 'trash',(select coalesce(jsonb_object_agg(t.key,case when t.value->>'kind'='activity' then jsonb_set(t.value,'{records}',(select coalesce(jsonb_object_agg(r.key,r.value),'{}'::jsonb) from jsonb_each(coalesce(t.value->'records','{}'::jsonb)) r where not(split_part(r.key,'|',2)=any(student_ids))),true) else t.value end),'{}'::jsonb) from jsonb_each(coalesce(old_state->'trash','{}'::jsonb)) t where t.value->'item'->>'turma' is distinct from p_name));
 delete from public.eduqr_grades where owner=u and student_id=any(student_ids); get diagnostics n_grades=row_count;
 delete from public.eduqr_portal_access where owner=u and student_id=any(student_ids); get diagnostics n_portal=row_count;
 delete from public.eduqr_exams where owner=u and config->>'turma'=p_name; get diagnostics n_exams=row_count;
 update public.eduqr_state set payload=next_state,revision=rev+1 where owner=u and revision=rev;
 if not found then raise exception 'Conflito de sincronização.'; end if;
 return jsonb_build_object('revision',rev+1,'payload',next_state,'students',n_students,'activities',n_activities,'grades',n_grades,'exams',n_exams,'portal',n_portal);
end $$;
revoke all on function eduqr_private.delete_admin_class(text,bigint) from public,anon,authenticated;
grant execute on function eduqr_private.delete_admin_class(text,bigint) to authenticated;
create or replace function public.eduqr_admin_delete_class(p_name text,p_revision bigint)
returns jsonb language sql security invoker set search_path='' as $$
 select eduqr_private.delete_admin_class(p_name,p_revision)
$$;
revoke all on function public.eduqr_admin_delete_class(text,bigint) from public,anon,authenticated;
grant execute on function public.eduqr_admin_delete_class(text,bigint) to authenticated;
commit;
