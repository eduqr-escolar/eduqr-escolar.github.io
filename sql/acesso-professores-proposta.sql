-- Revisar e aplicar SOMENTE após testes em ambiente separado.
-- Mantém as políticas de propriedade existentes e acrescenta bloqueio restritivo.
begin;
create schema if not exists eduqr_private;
revoke all on schema eduqr_private from public;
grant usage on schema eduqr_private to authenticated;
create or replace function eduqr_private.active_account() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from auth.users u where u.id=(select auth.uid()) and (u.banned_until is null or u.banned_until<=now())) $$;
revoke all on function eduqr_private.active_account() from public;
grant execute on function eduqr_private.active_account() to authenticated;
create policy eduqr_active_account on public.eduqr_state as restrictive for all to authenticated using ((select eduqr_private.active_account())) with check ((select eduqr_private.active_account()));
create policy eduqr_active_account on public.eduqr_grades as restrictive for all to authenticated using ((select eduqr_private.active_account())) with check ((select eduqr_private.active_account()));
create policy eduqr_active_account on public.eduqr_exams as restrictive for all to authenticated using ((select eduqr_private.active_account())) with check ((select eduqr_private.active_account()));
commit;
-- Antes de publicar: auditar eduqr_grades_read, eduqr_portal_manage e eduqr_portal_read (SECURITY DEFINER).
-- Testar JWT pré-existente de conta bloqueada e acesso direto a cada RPC.
