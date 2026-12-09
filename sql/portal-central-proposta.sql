-- EduQR 7.2 — portal unificado, somente para o cartão central.
-- Revisar e testar em ambiente separado antes de aplicar.
begin;
create or replace function public.eduqr_grades_read(p_owner uuid,p_student text,p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_student jsonb; result jsonb; central constant uuid:='b1a0fe87-851d-4954-a628-a96521b107e4';
begin
 if p_student is null or length(p_student)>100 or p_code is null or p_code !~ '^[0-9a-f]{24}$' then return null; end if;
 select x into v_student from public.eduqr_portal_access a join public.eduqr_state s on s.owner=a.owner
 cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x
 where a.owner=p_owner and a.student_id=p_student and x->>'id'=p_student
 and a.code_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8')),'hex') limit 1;
 if v_student is null then return null; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('year',g.year,'subject',g.subject,'notes',g.published,'professor',coalesce(u.raw_user_meta_data->>'name','Professor')) order by g.year desc,g.subject,g.owner),'[]'::jsonb) into result
 from public.eduqr_grades g join auth.users u on u.id=g.owner
 where g.student_id=p_student and g.published is not null
 and (g.owner=p_owner or (p_owner=central and g.owner<>central
 and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->'eduqr_classes','[]'::jsonb) ? (v_student->>'turma')
 and exists(select 1 from public.eduqr_state s cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x
 where s.owner=g.owner and x->>'id'=p_student and x->>'centralOwner'=central::text and x->>'turma'=v_student->>'turma')));
 return result;
end $$;
create or replace function public.eduqr_portal_read(p_owner uuid,p_student text,p_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_student jsonb; v_activities jsonb; central constant uuid:='b1a0fe87-851d-4954-a628-a96521b107e4';
begin
 if p_student is null or length(p_student)>100 or p_code is null or p_code !~ '^[0-9a-f]{24}$' then return null; end if;
 select x into v_student from public.eduqr_portal_access a join public.eduqr_state s on s.owner=a.owner
 cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x
 where a.owner=p_owner and a.student_id=p_student and x->>'id'=p_student
 and a.code_hash=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8')),'hex') limit 1;
 if v_student is null then return null; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
 'titulo',a->>'titulo','disciplina',a->>'disciplina','bimestre',a->>'bimestre','data',a->>'data',
 'professor',coalesce(u.raw_user_meta_data->>'name','Professor'),
 'concluida',(s.payload->'records') ? ((a->>'id')||'|'||p_student),
 'nota',(s.payload->'records'->((a->>'id')||'|'||p_student))->>'nota',
 'conclusao',(s.payload->'records'->((a->>'id')||'|'||p_student))->>'date')
 order by a->>'data',a->>'titulo',s.owner),'[]'::jsonb) into v_activities
 from public.eduqr_state s join auth.users u on u.id=s.owner
 cross join lateral pg_catalog.jsonb_array_elements(s.payload->'activities') a
 where a->>'turma'=v_student->>'turma'
 and (s.owner=p_owner or (p_owner=central and s.owner<>central
 and (u.banned_until is null or u.banned_until<=now())
 and coalesce(u.raw_app_meta_data->'eduqr_classes','[]'::jsonb) ? (v_student->>'turma')
 and exists(select 1 from pg_catalog.jsonb_array_elements(s.payload->'students') x where x->>'id'=p_student and x->>'centralOwner'=central::text and x->>'turma'=v_student->>'turma')));
 return pg_catalog.jsonb_build_object('nome',v_student->>'nome','turma',v_student->>'turma','atividades',v_activities);
end $$;
revoke execute on function public.eduqr_grades_read(uuid,text,text) from public;
revoke execute on function public.eduqr_portal_read(uuid,text,text) from public;
grant execute on function public.eduqr_grades_read(uuid,text,text) to anon,authenticated;
grant execute on function public.eduqr_portal_read(uuid,text,text) to anon,authenticated;
commit;
