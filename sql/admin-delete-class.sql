-- Admin-only removal of an empty class; never deletes school records.
-- This script installs the operation; no records are removed until it is called.
begin;
create schema if not exists eduqr_private;
revoke all on schema eduqr_private from public, anon, authenticated;
grant usage on schema eduqr_private to authenticated;
create or replace function eduqr_private.delete_admin_class(p_name text,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); old_state jsonb; next_state jsonb; rev bigint;
 names jsonb;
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
 -- Refuse any class with active or trashed school records. Never cascade delete.
 if exists(select 1 from jsonb_array_elements(coalesce(old_state->'students','[]'::jsonb)) a where a->>'turma'=p_name)
 or exists(select 1 from jsonb_array_elements(coalesce(old_state->'activities','[]'::jsonb)) a where a->>'turma'=p_name)
 or exists(select 1 from jsonb_each(coalesce(old_state->'trash','{}'::jsonb)) t where t.value->'item'->>'turma'=p_name)
 or exists(select 1 from jsonb_array_elements(coalesce(old_state->'lessons','[]'::jsonb)) l where (l->'classes') ? p_name)
 or exists(select 1 from public.eduqr_exams where owner=u and config->>'turma'=p_name)
 then raise exception 'Turma possui registros vinculados. Exclusão bloqueada.'; end if;
 next_state:=old_state||jsonb_build_object(
 'classRegistryInitialized',true,'classes',names-p_name,
 'classSubjects',(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(old_state->'classSubjects','[]'::jsonb)) x where x->>'name' is distinct from p_name));
 update public.eduqr_state set payload=next_state,revision=rev+1 where owner=u and revision=rev;
 if not found then raise exception 'Conflito de sincronização.'; end if;
 return jsonb_build_object('revision',rev+1,'payload',next_state,'students',0,'activities',0,'grades',0,'exams',0,'portal',0);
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
