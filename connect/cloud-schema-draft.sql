-- PROPOSTA PARA HOMOLOGAÇÃO — NÃO EXECUTAR NO BANCO DE PRODUÇÃO.
-- Tabela isolada; nenhuma alteração às tabelas atuais do EduQR.
-- Pré-requisito: confirmar public.eduqr_teacher_allowed() na instância de teste.
begin;
create table if not exists public.eduqr_connect_sync (
 owner uuid not null references auth.users(id) on delete cascade,
 module text not null check (module in ('timetable','attendance','history')),
 revision bigint not null default 1 check (revision>0),
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=2097152 and coalesce(payload->>'version','')='1' and case module when 'timetable' then coalesce(jsonb_typeof(payload->'entries'),'')='array' and coalesce(jsonb_typeof(payload->'exclusions'),'')='array' when 'attendance' then coalesce(jsonb_typeof(payload->'records'),'')='array' when 'history' then coalesce(jsonb_typeof(payload->'events'),'')='array' else false end),
 primary key(owner,module)
);
alter table public.eduqr_connect_sync enable row level security;
revoke all on public.eduqr_connect_sync from public, anon, authenticated;
grant select, insert, update on public.eduqr_connect_sync to authenticated;
drop policy if exists connect_select_own on public.eduqr_connect_sync;
create policy connect_select_own on public.eduqr_connect_sync for select to authenticated
 using (owner=(select auth.uid()) and (select public.eduqr_teacher_allowed()));
drop policy if exists connect_insert_own on public.eduqr_connect_sync;
create policy connect_insert_own on public.eduqr_connect_sync for insert to authenticated
 with check (owner=(select auth.uid()) and (select public.eduqr_teacher_allowed()) and revision=1);
drop policy if exists connect_update_own on public.eduqr_connect_sync;
create policy connect_update_own on public.eduqr_connect_sync for update to authenticated
 using (owner=(select auth.uid()) and (select public.eduqr_teacher_allowed()))
 with check (owner=(select auth.uid()) and (select public.eduqr_teacher_allowed()));
create or replace function public.eduqr_connect_guard_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' and (new.owner is distinct from old.owner or new.module is distinct from old.module or new.revision<>old.revision+1) then
  raise exception 'Identidade ou revisão incompatível';
 end if;
 return new;
end; $$;
revoke all on function public.eduqr_connect_guard_revision() from public, anon, authenticated;
drop trigger if exists eduqr_connect_guard_revision on public.eduqr_connect_sync;
create trigger eduqr_connect_guard_revision before update on public.eduqr_connect_sync
for each row execute function public.eduqr_connect_guard_revision();
commit;
