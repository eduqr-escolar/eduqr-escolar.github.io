-- DRAFT: test database only, after schema-draft.sql and 7.2 migrations.
-- No deployment. The RPC checks account, assignment, activity and central student on every scan.
begin;
create function eduqr73_private.mark_activity(p_activity text,p_student text,p_year integer,p_turma text,p_subject text)
returns text language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); v_payload jsonb; v_key text; v_owner uuid;
begin
 if uid is null or not eduqr73_private.scope(p_year,p_turma,p_subject) then raise exception 'Acesso não autorizado'; end if;
 if p_activity is null or p_activity !~ '^[a-zA-Z0-9-]{1,100}$' or p_student is null or p_student !~ '^[a-zA-Z0-9-]{1,100}$' then raise exception 'Identificador inválido'; end if;
 v_owner:=eduqr73_private.school_owner();
 -- Lock central row before individual workspace, to serialize roster changes with scans.
 perform 1 from public.eduqr_state where owner=v_owner for share;
 if not exists(select 1 from eduqr73_private.roster(p_year,p_turma,p_subject) r where r.id=p_student) then raise exception 'Estudante não autorizado'; end if;
 select payload into v_payload from public.eduqr_state where owner=uid for update;
 if v_payload is null then raise exception 'Atividade não encontrada'; end if;
 if not exists(select 1 from pg_catalog.jsonb_array_elements(v_payload->'activities') a where a->>'id'=p_activity and a->>'turma'=p_turma and a->>'disciplina'=p_subject and a->>'year'=p_year::text) then raise exception 'Atividade não autorizada'; end if;
 v_key:=p_activity||'|'||p_student;
 if (v_payload->'records') ? v_key then return 'exists'; end if;
 if pg_catalog.jsonb_typeof(v_payload->'records') is distinct from 'object' then raise exception 'Registros inválidos'; end if;
 update public.eduqr_state set payload=pg_catalog.jsonb_set(v_payload,array['records',v_key],pg_catalog.jsonb_build_object('date',pg_catalog.now(),'nota','')),revision=revision+1 where owner=uid;
 return 'created';
end; $$;
revoke all on function eduqr73_private.mark_activity(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.mark_activity(text,text,integer,text,text) to authenticated;
create function public.eduqr73_mark_activity(p_activity text,p_student text,p_year integer,p_turma text,p_subject text)
returns text language sql security invoker set search_path='' as $$
 select eduqr73_private.mark_activity(p_activity,p_student,p_year,p_turma,p_subject)
$$;
revoke all on function public.eduqr73_mark_activity(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_mark_activity(text,text,integer,text,text) to authenticated;
commit;