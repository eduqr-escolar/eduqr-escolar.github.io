-- Draft only: isolated test database, after activity-management-draft.sql.
begin;
create function eduqr73_private.trash_list(y integer,t text,s text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('item',e->'item','deletedAt',e->>'deletedAt') order by e->>'deletedAt' desc),'[]'::jsonb)
 from public.eduqr_state st cross join lateral pg_catalog.jsonb_each(coalesce(st.payload->'trash','{}'::jsonb)) z(k,e)
 where st.owner=(select auth.uid()) and eduqr73_private.active() and eduqr73_private.scope(y,t,s)
 and e->>'kind'='activity' and e->'item'->>'year'=y::text and e->'item'->>'turma'=t and e->'item'->>'disciplina'=s
$$;
create function eduqr73_private.restore_activity(y integer,t text,s text,aid text,deleted_at text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; e jsonb; a jsonb; rec jsonb; k text;
begin
 if u is null or not eduqr73_private.active() or not eduqr73_private.scope(y,t,s) or y is null or y not between 2000 and 2100 or aid is null or aid !~ '^[a-zA-Z0-9-]{1,100}$' or deleted_at is null then raise exception 'Acesso não autorizado'; end if;
 -- Central roster lock before workspace lock; admin locks its own row directly.
 if not eduqr73_private.admin() then perform 1 from public.eduqr_state where owner=eduqr73_private.school_owner() for share; end if;
 select payload into v from public.eduqr_state where owner=u for update;
 k:='activity-'||aid; e:=v->'trash'->k; a:=e->'item'; rec:=e->'records';
 if e is null or e->>'kind' is distinct from 'activity' or e->>'deletedAt' is distinct from deleted_at or a->>'id' is distinct from aid or a->>'year' is distinct from y::text or a->>'turma' is distinct from t or a->>'disciplina' is distinct from s then raise exception 'Atividade indisponível. Recarregue a lixeira.'; end if;
 if pg_catalog.jsonb_typeof(v->'activities') is distinct from 'array' or pg_catalog.jsonb_typeof(v->'records') is distinct from 'object' or pg_catalog.jsonb_typeof(rec) is distinct from 'object' then raise exception 'Registros inválidos'; end if;
 if exists(select 1 from pg_catalog.jsonb_array_elements(v->'activities') x where x->>'id'=aid) or exists(select 1 from pg_catalog.jsonb_object_keys(v->'records') rk where split_part(rk,'|',1)=aid) then raise exception 'Conflito de identificador. Nada restaurado.'; end if;
 if exists(select 1 from pg_catalog.jsonb_each(rec) z(rk,rv) where split_part(rk,'|',1)<>aid or split_part(rk,'|',3)<>'' or not exists(select 1 from eduqr73_private.roster(y,t,s) q where rk=aid||'|'||q.id)) then raise exception 'Há registros de estudantes fora da turma atual. Atividade preservada na lixeira.'; end if;
 v:=pg_catalog.jsonb_set(pg_catalog.jsonb_set(pg_catalog.jsonb_set(v,'{activities}',(v->'activities')||pg_catalog.jsonb_build_array(a)),'{records}',(v->'records')||rec),'{trash}',(v->'trash')-k);
 update public.eduqr_state set payload=v,revision=revision+1 where owner=u;
 return a;
end; $$;
create function eduqr73_private.activity_records(y integer,t text,s text,aid text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',r.id,'nome',r.nome,'record',st.payload->'records'->(aid||'|'||r.id)) order by r.nome),'[]'::jsonb)
 from public.eduqr_state st cross join lateral eduqr73_private.roster(y,t,s) r
 where st.owner=(select auth.uid()) and eduqr73_private.active() and eduqr73_private.scope(y,t,s)
 and exists(select 1 from pg_catalog.jsonb_array_elements(st.payload->'activities') a where a->>'id'=aid and a->>'year'=y::text and a->>'turma'=t and a->>'disciplina'=s)
 and (st.payload->'records') ? (aid||'|'||r.id)
$$;
create function eduqr73_private.activity_grade(y integer,t text,s text,aid text,sid text,expected jsonb,note text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; rec jsonb; k text;
begin
 if u is null or not eduqr73_private.active() or not eduqr73_private.scope(y,t,s) or y is null or y not between 2000 and 2100 or aid is null or aid !~ '^[a-zA-Z0-9-]{1,100}$' or sid is null or sid !~ '^[a-zA-Z0-9-]{1,100}$' then raise exception 'Acesso não autorizado'; end if;
 if note is null or (note<>'' and note !~ '^(10([.]0{1,3})?|[0-9]([.][0-9]{1,3})?)$') then raise exception 'Nota inválida'; end if;
 if not eduqr73_private.admin() then perform 1 from public.eduqr_state where owner=eduqr73_private.school_owner() for share; end if;
 if not exists(select 1 from eduqr73_private.roster(y,t,s) q where q.id=sid) then raise exception 'Estudante não autorizado'; end if;
 select payload into v from public.eduqr_state where owner=u for update;
 if not exists(select 1 from pg_catalog.jsonb_array_elements(v->'activities') a where a->>'id'=aid and a->>'year'=y::text and a->>'turma'=t and a->>'disciplina'=s) then raise exception 'Atividade indisponível'; end if;
 k:=aid||'|'||sid; rec:=v->'records'->k;
 if pg_catalog.jsonb_typeof(rec) is distinct from 'object' or rec is distinct from expected then raise exception 'Registro não concluído ou alterado. Recarregue.'; end if;
 rec:=rec||pg_catalog.jsonb_build_object('nota',note);
 update public.eduqr_state set payload=pg_catalog.jsonb_set(v,array['records',k],rec),revision=revision+1 where owner=u;
 return rec;
end; $$;
revoke all on function eduqr73_private.trash_list(integer,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.trash_list(integer,text,text) to authenticated;
create function public.eduqr73_trash_list(y integer,t text,s text) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.trash_list(y,t,s) $$;
revoke all on function public.eduqr73_trash_list(integer,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_trash_list(integer,text,text) to authenticated;
revoke all on function eduqr73_private.restore_activity(integer,text,text,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.restore_activity(integer,text,text,text,text) to authenticated;
create function public.eduqr73_restore_activity(y integer,t text,s text,aid text,deleted_at text) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.restore_activity(y,t,s,aid,deleted_at) $$;
revoke all on function public.eduqr73_restore_activity(integer,text,text,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_restore_activity(integer,text,text,text,text) to authenticated;
revoke all on function eduqr73_private.activity_records(integer,text,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.activity_records(integer,text,text,text) to authenticated;
create function public.eduqr73_activity_records(y integer,t text,s text,aid text) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.activity_records(y,t,s,aid) $$;
revoke all on function public.eduqr73_activity_records(integer,text,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_activity_records(integer,text,text,text) to authenticated;
revoke all on function eduqr73_private.activity_grade(integer,text,text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function eduqr73_private.activity_grade(integer,text,text,text,text,jsonb,text) to authenticated;
create function public.eduqr73_activity_grade(y integer,t text,s text,aid text,sid text,expected jsonb,note text) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.activity_grade(y,t,s,aid,sid,expected,note) $$;
revoke all on function public.eduqr73_activity_grade(integer,text,text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.eduqr73_activity_grade(integer,text,text,text,text,jsonb,text) to authenticated;
commit;