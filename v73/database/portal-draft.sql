-- DRAFT: isolated experimental database only. Requires 7.2 + schema-draft.sql.
-- Keep the original QR owner/student and original 96-bit portal secret.
begin;
create function eduqr73_private.portal(p_owner uuid,p_student text,p_code text,p_year integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_student jsonb; v_turma text; v_activities jsonb; v_grades jsonb; v_subjects jsonb;
begin
 if p_owner is null or p_student is null or p_student !~ '^[a-zA-Z0-9-]{1,100}$' or p_code is null or p_code !~ '^[0-9a-f]{24}$' or p_year is null or p_year not between 2000 and 2100 then return null; end if;
 -- Anonymous endpoint authenticates the individual secret, not the QR identifier.
 select x into v_student from public.eduqr73_members m
 join public.eduqr_portal_access a on a.owner=m.user_id
 join public.eduqr_state st on st.owner=m.user_id
 cross join lateral pg_catalog.jsonb_array_elements(st.payload->'students') x
 where m.user_id=p_owner and m.role='admin' and m.active
 and a.student_id=p_student and x->>'id'=p_student
 and a.code_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8')),'hex')
 limit 1;
 if v_student is null then return null; end if;
 v_turma:=v_student->>'turma';
 -- The existing roster has no historical enrollments. Only current turma is used.
 select coalesce(pg_catalog.jsonb_agg(s.name order by s.name),'[]'::jsonb) into v_subjects
 from public.eduqr73_subjects s
 where exists(select 1 from public.eduqr73_assignments a join public.eduqr73_members m on m.user_id=a.teacher
 where a.subject=s.name and a.year=p_year and a.turma=v_turma and m.active and m.role='teacher')
 or exists(select 1 from public.eduqr_grades g where g.owner=p_owner and g.student_id=p_student and g.year=p_year and g.subject=s.name and g.published is not null)
 or exists(select 1 from public.eduqr_state st cross join lateral pg_catalog.jsonb_array_elements(st.payload->'activities') a where st.owner=p_owner and a->>'disciplina'=s.name and a->>'turma'=v_turma and a->>'year'=p_year::text);
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
 'year',p_year,'titulo',a->>'titulo','disciplina',a->>'disciplina','bimestre',a->>'bimestre','data',a->>'data',
 'professor',m.name,'concluida',(st.payload->'records') ? ((a->>'id')||'|'||p_student),
 'nota',(st.payload->'records'->((a->>'id')||'|'||p_student))->>'nota'
 ) order by a->>'data',a->>'titulo',m.name),'[]'::jsonb) into v_activities
 from public.eduqr_state st join public.eduqr73_members m on m.user_id=st.owner
 cross join lateral pg_catalog.jsonb_array_elements(st.payload->'activities') a
 join public.eduqr73_subjects s on s.name=a->>'disciplina'
 where m.active and a->>'turma'=v_turma and a->>'year'=p_year::text
 and a->>'bimestre' in ('1','2','3','4')
 and ((m.role='admin' and m.user_id=p_owner) or (m.role='teacher' and exists(
 select 1 from public.eduqr73_assignments z where z.teacher=m.user_id and z.year=p_year and z.turma=v_turma and z.subject=s.name)));
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('year',g.year,'subject',g.subject,'professor',m.name,'notes',g.published) order by g.subject,m.name),'[]'::jsonb) into v_grades
 from public.eduqr_grades g join public.eduqr73_members m on m.user_id=g.owner join public.eduqr73_subjects s on s.name=g.subject
 where g.student_id=p_student and g.year=p_year and g.published is not null and m.active
 and ((m.role='admin' and m.user_id=p_owner) or (m.role='teacher' and exists(
 select 1 from public.eduqr73_assignments z where z.teacher=m.user_id and z.year=g.year and z.turma=v_turma and z.subject=g.subject)));
 return pg_catalog.jsonb_build_object('nome',v_student->>'nome','turma',v_turma,'year',p_year,'disciplinas',v_subjects,'atividades',v_activities,'notas',v_grades);
end; $$;
-- Only the narrow secret-checked function is executable by anonymous requests.
grant usage on schema eduqr73_private to anon;
revoke all on function eduqr73_private.portal(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function eduqr73_private.portal(uuid,text,text,integer) to anon,authenticated;
create function public.eduqr73_portal(p_owner uuid,p_student text,p_code text,p_year integer)
returns jsonb language sql stable security invoker set search_path='' as $$
 select eduqr73_private.portal(p_owner,p_student,p_code,p_year)
$$;
revoke all on function public.eduqr73_portal(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.eduqr73_portal(uuid,text,text,integer) to anon,authenticated;
commit;