-- DRAFT ONLY. Test database, after enrollment-draft.sql and enrollment-portal-draft.sql.
begin;
create function eduqr73_private.annual_students(p_year integer,p_turma text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v jsonb; u uuid:=auth.uid();
begin
 if u is null or not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_year is null or p_year not between 2000 and 2100 or p_turma is null then raise exception 'Selecione ano e turma'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',e.student_id,'nome',x->>'nome','turma',e.turma,'year',e.year) order by x->>'nome'),'[]'::jsonb) into v
 from eduqr73_private.enrollments e join public.eduqr_state st on st.owner=e.school_owner
 cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') x
 where e.school_owner=u and e.year=p_year and e.turma=p_turma and x->>'id'=e.student_id;
 return v;
end; $$;
create function eduqr73_private.enroll_batch(p_source_year integer,p_source_class text,p_target_year integer,p_target_class text,p_ids jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v jsonb; sid text; result jsonb:='[]'::jsonb;
begin
 if u is null or not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 if p_source_year is null or p_target_year is null or p_source_year not between 2000 and 2100 or p_target_year not between 2000 and 2100 or p_target_year<=p_source_year
 or p_source_class is null or p_target_class is null or p_source_class='Prova Final' or p_target_class='Prova Final' then raise exception 'Confira anos e turmas regulares'; end if;
 if pg_catalog.jsonb_typeof(p_ids) is distinct from 'array' then raise exception 'Lista inválida'; end if;
 if pg_catalog.jsonb_array_length(p_ids) not between 1 and 200 then raise exception 'Selecione até 200 estudantes'; end if;
 if exists(select 1 from pg_catalog.jsonb_array_elements(p_ids) z where pg_catalog.jsonb_typeof(z) is distinct from 'string' or (z#>>'{}') !~ '^[a-zA-Z0-9-]{1,100}$')
 or (select count(distinct z) from pg_catalog.jsonb_array_elements_text(p_ids) z)<>pg_catalog.jsonb_array_length(p_ids) then raise exception 'Identificadores inválidos ou duplicados'; end if;
 select payload into v from public.eduqr_state where owner=u for update;
 if v is null then raise exception 'Cadastro indisponível'; end if;
 for sid in select value from pg_catalog.jsonb_array_elements_text(p_ids) loop
  if not exists(select 1 from eduqr73_private.enrollments e where e.school_owner=u and e.student_id=sid and e.year=p_source_year and e.turma=p_source_class)
  or not exists(select 1 from pg_catalog.jsonb_array_elements(v->'students') x where x->>'id'=sid) then raise exception 'Estudante fora da turma de origem'; end if;
  -- Same transaction; conflict with an existing destination enrollment rolls back the entire batch.
  result:=result||pg_catalog.jsonb_build_array(eduqr73_private.enroll_student(sid,p_target_year,p_target_class));
 end loop;
 return result;
end; $$;
revoke all on function eduqr73_private.annual_students(integer,text),eduqr73_private.enroll_batch(integer,text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function eduqr73_private.annual_students(integer,text),eduqr73_private.enroll_batch(integer,text,integer,text,jsonb) to authenticated;
create function public.eduqr73_annual_students(p_year integer,p_turma text) returns jsonb language sql stable security invoker set search_path='' as $$ select eduqr73_private.annual_students(p_year,p_turma) $$;
create function public.eduqr73_enroll_batch(p_source_year integer,p_source_class text,p_target_year integer,p_target_class text,p_ids jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.enroll_batch(p_source_year,p_source_class,p_target_year,p_target_class,p_ids) $$;
revoke all on function public.eduqr73_annual_students(integer,text),public.eduqr73_enroll_batch(integer,text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.eduqr73_annual_students(integer,text),public.eduqr73_enroll_batch(integer,text,integer,text,jsonb) to authenticated;
commit;