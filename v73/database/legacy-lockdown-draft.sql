-- RASCUNHO: banco isolado de testes, nunca produção.
begin;
revoke all on public.eduqr_state,public.eduqr_portal_access from public,anon,authenticated;
revoke all on function public.eduqr_save(bigint,jsonb),public.eduqr_restore_backup(bigint,jsonb,jsonb),public.eduqr_portal_read(uuid,text,text),public.eduqr_grades_read(uuid,text,text) from public,anon,authenticated;
commit;
