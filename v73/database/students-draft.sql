-- Draft: test environment only. Requires schema and security drafts.
begin;
create function eduqr73_private.student_catalog() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare outdata jsonb;
begin
 if not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',x->>'id','nome',x->>'nome','turma',x->>'turma') order by x->>'nome'),'[]'::jsonb) into outdata
 from public.eduqr_state st cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') x where st.owner=auth.uid();
 return outdata;
end; $$;
create function eduqr73_private.student_change(p_id text,p_name text,p_class text,p_expected_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; old jsonb; changed jsonb; idx integer;
begin
 if u is null or not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_id is null or p_id !~ '^[a-zA-Z0-9-]{1,100}$' or p_id in ('constructor','prototype') or p_name is null or length(trim(p_name)) not between 1 and 200
 or p_class is null or p_class not in ('1ª Série A','1ª Série B','1ª Série C','1ª Série D','1ª Série E','2ª Série A','2ª Série B','2ª Série C','2ª Série D','3ª Série A','3ª Série B','3ª Série C','3ª Série D','Prova Final') then raise exception 'Cadastro inválido'; end if;
 insert into public.eduqr_state(owner,payload,revision) values(u,'{"students":[],"activities":[],"records":{},"trash":{}}'::jsonb,1) on conflict(owner) do nothing;
 select payload into v from public.eduqr_state where owner=u for update;
 if pg_catalog.jsonb_typeof(v->'students') is distinct from 'array' or pg_catalog.jsonb_typeof(coalesce(v->'trash','{}'::jsonb)) is distinct from 'object' then raise exception 'Cadastro inválido'; end if;
 select x,(ord-1)::integer into old,idx from pg_catalog.jsonb_array_elements(v->'students') with ordinality z(x,ord) where x->>'id'=p_id limit 1;
 if p_expected_name is null then
  if old is not null then
   if old->>'nome'=trim(p_name) and old->>'turma'=p_class then return pg_catalog.jsonb_build_object('id',p_id,'nome',old->>'nome','turma',p_class); end if;
   raise exception 'Identificador já utilizado';
  end if;
  if (coalesce(v->'trash','{}'::jsonb)) ? ('student-'||p_id) or exists(select 1 from public.eduqr_portal_access where owner=u and student_id=p_id) or exists(select 1 from public.eduqr_grades where student_id=p_id) then raise exception 'Identificador reservado'; end if;
 else
  if old is null or old->>'nome' is distinct from p_expected_name or old->>'turma' is distinct from p_class then raise exception 'Cadastro alterado. Recarregue a lista. Transferência não disponível neste piloto.'; end if;
 end if;
 if exists(select 1 from pg_catalog.jsonb_array_elements(v->'students') x where x->>'id'<>p_id and x->>'turma'=p_class and lower(trim(x->>'nome'))=lower(trim(p_name))) then raise exception 'Nome já cadastrado nesta turma'; end if;
 if old is null then
  if pg_catalog.jsonb_array_length(v->'students')>=5000 then raise exception 'Limite do piloto atingido'; end if;
  changed:=pg_catalog.jsonb_build_object('id',p_id,'nome',trim(p_name),'turma',p_class,'matricula','');
  v:=pg_catalog.jsonb_set(v,'{students}',(v->'students')||pg_catalog.jsonb_build_array(changed));
 else
  changed:=old||pg_catalog.jsonb_build_object('nome',trim(p_name));
  v:=pg_catalog.jsonb_set(v,array['students',idx::text],changed);
 end if;
 update public.eduqr_state set payload=v,revision=revision+1 where owner=u;
 return pg_catalog.jsonb_build_object('id',p_id,'nome',changed->>'nome','turma',p_class);
end; $$;
revoke all on function eduqr73_private.student_catalog(),eduqr73_private.student_change(text,text,text,text) from public,anon,authenticated;
grant execute on function eduqr73_private.student_catalog(),eduqr73_private.student_change(text,text,text,text) to authenticated;
create function public.eduqr73_student_catalog() returns jsonb language sql stable security invoker set search_path='' as $$ select eduqr73_private.student_catalog() $$;
create function public.eduqr73_student_change(p_id text,p_name text,p_class text,p_expected_name text) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.student_change(p_id,p_name,p_class,p_expected_name) $$;
revoke all on function public.eduqr73_student_catalog(),public.eduqr73_student_change(text,text,text,text) from public,anon,authenticated;
grant execute on function public.eduqr73_student_catalog(),public.eduqr73_student_change(text,text,text,text) to authenticated;
commit;