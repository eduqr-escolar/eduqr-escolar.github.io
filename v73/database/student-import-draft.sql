-- Draft only, isolated test database. Requires students-draft and security-draft.
begin;
create function eduqr73_private.import_students(p_class text,p_rows jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; result jsonb:='[]'::jsonb;
begin
 if auth.uid() is null or not eduqr73_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 if pg_catalog.jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Lista inválida'; end if;
 if pg_catalog.jsonb_array_length(p_rows) not between 1 and 200 then raise exception 'Limite de 200 estudantes'; end if;
 if exists(select 1 from pg_catalog.jsonb_array_elements(p_rows) x where pg_catalog.jsonb_typeof(x) is distinct from 'object' or x->>'id' is null or x->>'nome' is null)
 or (select count(distinct x->>'id') from pg_catalog.jsonb_array_elements(p_rows) x)<>pg_catalog.jsonb_array_length(p_rows)
 or (select count(distinct lower(trim(x->>'nome'))) from pg_catalog.jsonb_array_elements(p_rows) x)<>pg_catalog.jsonb_array_length(p_rows) then raise exception 'Lista duplicada ou inválida'; end if;
 for item in select value from pg_catalog.jsonb_array_elements(p_rows) loop
  result:=result||pg_catalog.jsonb_build_array(eduqr73_private.student_change(item->>'id',item->>'nome',p_class,null));
 end loop;
 return result;
end; $$;
revoke all on function eduqr73_private.import_students(text,jsonb) from public,anon,authenticated;
grant execute on function eduqr73_private.import_students(text,jsonb) to authenticated;
create function public.eduqr73_import_students(p_class text,p_rows jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eduqr73_private.import_students(p_class,p_rows) $$;
revoke all on function public.eduqr73_import_students(text,jsonb) from public,anon,authenticated;
grant execute on function public.eduqr73_import_students(text,jsonb) to authenticated;
commit;