-- Draft: isolated test database only. Apply after schema-draft, activity-draft, security-draft.
begin;
create function eduqr73_private.create_activity(p_id text,p_year integer,p_turma text,p_subject text,p_title text,p_bim text,p_date date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; a jsonb; prior jsonb;
begin
 if u is null or not eduqr73_private.active() or not eduqr73_private.scope(p_year,p_turma,p_subject) then raise exception 'Acesso não autorizado'; end if;
 if p_id is null or p_id !~ '^[a-zA-Z0-9-]{1,100}$' or p_year is null or p_year not between 2000 and 2100
 or p_title is null or length(trim(p_title)) not between 1 and 200 or p_bim is null or p_bim not in ('1','2','3','4')
 or p_date is null or extract(year from p_date)<>p_year
 or not exists(select 1 from public.eduqr73_subjects s where s.name=p_subject)
 or not exists(select 1 from eduqr73_private.roster(p_year,p_turma,p_subject)) then raise exception 'Atividade inválida ou turma sem estudantes'; end if;
 a:=pg_catalog.jsonb_build_object('id',p_id,'year',p_year,'turma',p_turma,'disciplina',p_subject,'titulo',trim(p_title),'bimestre',p_bim,'data',p_date);
 -- Initialize only the caller's individual workspace, never copy the central roster.
 insert into public.eduqr_state(owner,payload,revision) values(u,'{"students":[],"activities":[],"records":{},"trash":{}}'::jsonb,1) on conflict(owner) do nothing;
 select payload into v from public.eduqr_state where owner=u for update;
 if pg_catalog.jsonb_typeof(v->'activities') is distinct from 'array' or pg_catalog.jsonb_typeof(v->'records') is distinct from 'object' then raise exception 'Registros inválidos'; end if;
 select x into prior from pg_catalog.jsonb_array_elements(v->'activities') x where x->>'id'=p_id limit 1;
 if prior is not null then if prior=a then return prior; else raise exception 'Identificador já utilizado'; end if; end if;
 if coalesce(v->'trash','{}'::jsonb) ? ('activity-'||p_id) then raise exception 'Identificador arquivado'; end if;
 if pg_catalog.jsonb_array_length(v->'activities')>=20000 then raise exception 'Limite de atividades'; end if;
 update public.eduqr_state set payload=pg_catalog.jsonb_set(v,'{activities}',(v->'activities')||pg_catalog.jsonb_build_array(a)),revision=revision+1 where owner=u;
 return a;
end; $$;
create function eduqr73_private.list_activities(p_year integer,p_turma text,p_subject text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(pg_catalog.jsonb_agg(a order by a->>'data',a->>'titulo'),'[]'::jsonb)
 from public.eduqr_state st cross join lateral pg_catalog.jsonb_array_elements(st.payload->'activities') a
 where st.owner=(select auth.uid()) and eduqr73_private.active() and eduqr73_private.scope(p_year,p_turma,p_subject)
 and a->>'year'=p_year::text and a->>'turma'=p_turma and a->>'disciplina'=p_subject
$$;
revoke all on function eduqr73_private.create_activity(text,integer,text,text,text,text,date),eduqr73_private.list_activities(integer,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.create_activity(text,integer,text,text,text,text,date),eduqr73_private.list_activities(integer,text,text) to authenticated;
create function public.eduqr73_create_activity(p_id text,p_year integer,p_turma text,p_subject text,p_title text,p_bim text,p_date date)
returns jsonb language sql security invoker set search_path='' as $$
 select eduqr73_private.create_activity(p_id,p_year,p_turma,p_subject,p_title,p_bim,p_date)
$$;
create function public.eduqr73_list_activities(p_year integer,p_turma text,p_subject text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select eduqr73_private.list_activities(p_year,p_turma,p_subject)
$$;
revoke all on function public.eduqr73_create_activity(text,integer,text,text,text,text,date),public.eduqr73_list_activities(integer,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_create_activity(text,integer,text,text,text,text,date),public.eduqr73_list_activities(integer,text,text) to authenticated;
commit;