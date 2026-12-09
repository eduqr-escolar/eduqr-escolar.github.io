-- Draft, isolated test database only. After schema, security, activity and activity-create drafts.
begin;
create function eduqr73_private.change_activity(p_expected jsonb,p_action text,p_title text,p_bim text,p_date date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; a jsonb; updated jsonb; idx integer; aid text; y integer; t text; s text; removed jsonb; keep_records jsonb; trash jsonb; trash_key text;
begin
 if u is null or not eduqr73_private.active() then raise exception 'Acesso não autorizado'; end if;
 if pg_catalog.jsonb_typeof(p_expected) is distinct from 'object' or p_action is null or p_action not in ('edit','delete') or coalesce(p_expected->>'year','') !~ '^[0-9]{4}$' then raise exception 'Atividade inválida'; end if;
 aid:=p_expected->>'id'; y:=(p_expected->>'year')::integer; t:=p_expected->>'turma'; s:=p_expected->>'disciplina';
 if aid is null or aid !~ '^[a-zA-Z0-9-]{1,100}$' or y not between 2000 and 2100 or t is null or s is null or not eduqr73_private.scope(y,t,s) or not exists(select 1 from public.eduqr73_subjects where name=s) then raise exception 'Acesso não autorizado'; end if;
 select payload into v from public.eduqr_state where owner=u for update;
 if pg_catalog.jsonb_typeof(v->'activities') is distinct from 'array' or pg_catalog.jsonb_typeof(v->'records') is distinct from 'object' then raise exception 'Registros inválidos'; end if;
 select x, (ord-1)::integer into a,idx from pg_catalog.jsonb_array_elements(v->'activities') with ordinality as z(x,ord) where x->>'id'=aid limit 1;
 if a is distinct from p_expected then raise exception 'Atividade alterada ou removida. Recarregue a lista.'; end if;
 if p_action='edit' then
  if p_title is null or length(trim(p_title)) not between 1 and 200 or p_bim is null or p_bim not in ('1','2','3','4') or p_date is null or extract(year from p_date)<>y then raise exception 'Confira título, bimestre e data'; end if;
  updated:=a||pg_catalog.jsonb_build_object('titulo',trim(p_title),'bimestre',p_bim,'data',p_date);
  v:=pg_catalog.jsonb_set(v,array['activities',idx::text],updated);
 else
  trash:=coalesce(v->'trash','{}'::jsonb); trash_key:='activity-'||aid;
  if pg_catalog.jsonb_typeof(trash) is distinct from 'object' or trash ? trash_key then raise exception 'Lixeira inconsistente. Nenhum dado removido.'; end if;
  select coalesce(pg_catalog.jsonb_object_agg(k,val) filter(where split_part(k,'|',1)=aid),'{}'::jsonb),
         coalesce(pg_catalog.jsonb_object_agg(k,val) filter(where split_part(k,'|',1)<>aid),'{}'::jsonb)
   into removed,keep_records from pg_catalog.jsonb_each(v->'records') as z(k,val);
  trash:=trash||pg_catalog.jsonb_build_object(trash_key,pg_catalog.jsonb_build_object('kind','activity','item',a,'records',removed,'deletedAt',pg_catalog.now()));
  v:=pg_catalog.jsonb_set(pg_catalog.jsonb_set(pg_catalog.jsonb_set(v,'{activities}',(v->'activities')-idx),'{records}',keep_records),'{trash}',trash);
  updated:=pg_catalog.jsonb_build_object('id',aid,'deleted',true);
 end if;
 update public.eduqr_state set payload=v,revision=revision+1 where owner=u;
 return updated;
end; $$;
create function eduqr73_private.activity_report(p_year integer,p_turma text,p_subject text,p_bim text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); outdata jsonb;
begin
 if u is null or not eduqr73_private.active() or p_year is null or p_year not between 2000 and 2100 or p_bim is null or p_bim not in ('all','1','2','3','4') or not eduqr73_private.scope(p_year,p_turma,p_subject) or not exists(select 1 from public.eduqr73_subjects where name=p_subject) then raise exception 'Acesso não autorizado'; end if;
 with state as (select payload from public.eduqr_state where owner=u),
 acts as (select a->>'id' as id from state cross join lateral pg_catalog.jsonb_array_elements(payload->'activities') a where a->>'year'=p_year::text and a->>'turma'=p_turma and a->>'disciplina'=p_subject and (p_bim='all' or a->>'bimestre'=p_bim)),
 roster as (select * from eduqr73_private.roster(p_year,p_turma,p_subject)),
 totals as (select r.id,r.nome,count(a.id)::integer as total,count(a.id) filter(where (select payload->'records' from state) ? (a.id||'|'||r.id))::integer as done from roster r left join acts a on true group by r.id,r.nome)
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',id,'nome',nome,'total',total,'done',done) order by nome),'[]'::jsonb) into outdata from totals;
 return outdata;
end; $$;
revoke all on function eduqr73_private.change_activity(jsonb,text,text,text,date),eduqr73_private.activity_report(integer,text,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.change_activity(jsonb,text,text,text,date),eduqr73_private.activity_report(integer,text,text,text) to authenticated;
create function public.eduqr73_change_activity(p_expected jsonb,p_action text,p_title text,p_bim text,p_date date) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.change_activity(p_expected,p_action,p_title,p_bim,p_date) $$;
create function public.eduqr73_activity_report(p_year integer,p_turma text,p_subject text,p_bim text) returns jsonb language sql stable security invoker set search_path='' as $$ select eduqr73_private.activity_report(p_year,p_turma,p_subject,p_bim) $$;
revoke all on function public.eduqr73_change_activity(jsonb,text,text,text,date),public.eduqr73_activity_report(integer,text,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_change_activity(jsonb,text,text,text,date),public.eduqr73_activity_report(integer,text,text,text) to authenticated;
commit;