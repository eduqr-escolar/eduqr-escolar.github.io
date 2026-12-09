-- RASCUNHO 7.2 CONTAS INDIVIDUAIS. Validar em banco descartável antes de produção.
-- Substituir o UUID de bootstrap pelo UID confirmado da conta original, não pelo e-mail.
-- O placeholder provoca falha e rollback; nunca aplicar sem confirmar o administrador.
begin;
create schema eduqr72_private;
revoke all on schema eduqr72_private from public,anon,authenticated;
grant usage on schema eduqr72_private to authenticated;
create table eduqr72_private.accounts(
 user_id uuid primary key references auth.users(id) on delete cascade,
 name text not null default '',
 status text not null check(status in ('pending','active','blocked')),
 admin boolean not null default false,
 created_at timestamptz not null default now(),
 check(not admin or status='active')
);
create unique index eduqr72_one_admin on eduqr72_private.accounts(admin) where admin;
alter table eduqr72_private.accounts enable row level security;
revoke all on eduqr72_private.accounts from public,anon,authenticated;
insert into eduqr72_private.accounts(user_id,status,admin) values('SUBSTITUIR_UUID_ADMIN_CONFIRMADO'::uuid,'active',true);
create function eduqr72_private.active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from eduqr72_private.accounts a where a.user_id=auth.uid() and a.status='active')
$$;
create function eduqr72_private.admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from eduqr72_private.accounts a where a.user_id=auth.uid() and a.status='active' and a.admin)
$$;
create function eduqr72_private.request_access() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or not exists(select 1 from auth.users x where x.id=u and x.email_confirmed_at is not null and x.email is not null) then raise exception 'Confirme seu e-mail e entre novamente'; end if;
 -- Accounts are provisioned only by the administrator's server function.
 select pg_catalog.jsonb_build_object('status',a.status,'admin',a.admin) into result from eduqr72_private.accounts a where a.user_id=u;
 return coalesce(result,pg_catalog.jsonb_build_object('status','blocked','admin',false));
end; $$;
create function eduqr72_private.list_access() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not eduqr72_private.admin() then raise exception 'Acesso administrativo necessário'; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id',a.user_id,'email',u.email,'name',a.name,'status',a.status) order by a.created_at),'[]'::jsonb) into result from eduqr72_private.accounts a join auth.users u on u.id=a.user_id where not a.admin;
 return result;
end; $$;
create function eduqr72_private.set_access(p_id uuid,p_expected text,p_status text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not eduqr72_private.admin() or p_id=auth.uid() or p_status is null or p_status not in ('active','blocked') or p_expected is null or p_expected not in ('pending','active','blocked') then raise exception 'Acesso administrativo necessário'; end if;
 update eduqr72_private.accounts set status=p_status where user_id=p_id and not admin and status=p_expected;
 return found;
end; $$;
revoke all on function eduqr72_private.active(),eduqr72_private.admin(),eduqr72_private.request_access(),eduqr72_private.list_access(),eduqr72_private.set_access(uuid,text,text) from public,anon,authenticated;
grant execute on function eduqr72_private.active(),eduqr72_private.request_access(),eduqr72_private.list_access(),eduqr72_private.set_access(uuid,text,text) to authenticated;
create function public.eduqr72_access_request() returns jsonb language sql security invoker set search_path='' as $$ select eduqr72_private.request_access() $$;
create function public.eduqr72_access_list() returns jsonb language sql stable security invoker set search_path='' as $$ select eduqr72_private.list_access() $$;
create function public.eduqr72_access_set(p_id uuid,p_expected text,p_status text) returns boolean language sql security invoker set search_path='' as $$ select eduqr72_private.set_access(p_id,p_expected,p_status) $$;
revoke all on function public.eduqr72_access_request(),public.eduqr72_access_list(),public.eduqr72_access_set(uuid,text,text) from public,anon,authenticated;
grant execute on function public.eduqr72_access_request(),public.eduqr72_access_list(),public.eduqr72_access_set(uuid,text,text) to authenticated;
-- Owner policies remain unchanged. Restrictive policy adds active check, including admin.
create policy eduqr72_active_guard on public.eduqr_state as restrictive for all to authenticated using(owner=(select auth.uid()) and (select eduqr72_private.active())) with check(owner=(select auth.uid()) and (select eduqr72_private.active()));
create policy eduqr72_active_guard on public.eduqr_grades as restrictive for all to authenticated using(owner=(select auth.uid()) and (select eduqr72_private.active())) with check(owner=(select auth.uid()) and (select eduqr72_private.active()));
create policy eduqr72_active_guard on public.eduqr_exams as restrictive for all to authenticated using(owner=(select auth.uid()) and (select eduqr72_private.active())) with check(owner=(select auth.uid()) and (select eduqr72_private.active()));
-- Existing eduqr_save and eduqr_restore_backup are SECURITY INVOKER; guarded by RLS.
-- Explicit gate on portal management because this legacy RPC bypasses RLS.
create or replace function public.eduqr_portal_manage(p_student text,p_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_owner uuid := auth.uid();
begin
 if v_owner is null or not eduqr72_private.active() then raise exception 'Authentication required'; end if;
 if p_hash is null then
  delete from public.eduqr_portal_access where owner=v_owner and student_id=p_student;
  return true;
 end if;
 if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid hash'; end if;
 if not exists(select 1 from public.eduqr_state s cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x where s.owner=v_owner and x->>'id'=p_student) then
  return false;
 end if;
 insert into public.eduqr_portal_access(owner,student_id,code_hash) values(v_owner,p_student,p_hash)
 on conflict(owner,student_id) do update set code_hash=excluded.code_hash;
 return true;
end; $$;
revoke all on function public.eduqr_portal_manage(text,text) from public,anon,authenticated;
grant execute on function public.eduqr_portal_manage(text,text) to authenticated;

-- Student read endpoints remain unchanged: blocking professor login does not revoke existing individual student codes.
-- Service role only. No callable provisioning for authenticated or anon.
create function public.eduqr72_service_allowed(p_actor uuid,p_target uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from eduqr72_private.accounts a where a.user_id=p_actor and a.admin and a.status='active')
 and (p_target is null or (p_target<>p_actor and exists(select 1 from eduqr72_private.accounts t where t.user_id=p_target and not t.admin)))
$$;
create function public.eduqr72_service_provision(p_actor uuid,p_id uuid,p_name text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not public.eduqr72_service_allowed(p_actor,null) or p_id is null or p_id=p_actor or p_name is null or length(trim(p_name)) not between 1 and 150 or not exists(select 1 from auth.users where id=p_id and email_confirmed_at is not null) then raise exception 'Operação não autorizada'; end if;
 insert into eduqr72_private.accounts(user_id,name,status,admin) values(p_id,trim(p_name),'active',false);
 return true;
end; $$;
grant usage on schema eduqr72_private to service_role;
grant select,insert on eduqr72_private.accounts to service_role;
revoke all on function public.eduqr72_service_allowed(uuid,uuid),public.eduqr72_service_provision(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.eduqr72_service_allowed(uuid,uuid),public.eduqr72_service_provision(uuid,uuid,text) to service_role;
commit;