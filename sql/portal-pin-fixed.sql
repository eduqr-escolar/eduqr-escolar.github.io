-- Reprintable PINs: ciphertext in private schema, bound to current hash.
create table eduqr_private.portal_pin_print(
 owner uuid not null, student_id text not null, code_hash text not null, cipher bytea not null,
 primary key(owner,student_id),
 foreign key(owner,student_id) references public.eduqr_portal_access(owner,student_id) on delete cascade
);
alter table eduqr_private.portal_pin_print enable row level security;
revoke all on eduqr_private.portal_pin_print from public,anon,authenticated;
create table eduqr_private.portal_print_key(singleton boolean primary key check(singleton), secret bytea not null);
alter table eduqr_private.portal_print_key enable row level security;
revoke all on eduqr_private.portal_print_key from public,anon,authenticated;
insert into eduqr_private.portal_print_key values(true,extensions.gen_random_bytes(32));
create function public.eduqr_portal_card_pin(p_student text,p_reset boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_owner uuid:=auth.uid(); a public.eduqr_portal_access%rowtype; v_pin text; v_key text; v_hash text; v_cipher bytea;
begin
 if v_owner is null or not eduqr_private.teacher_allowed() then raise exception 'Acesso bloqueado ou sessão inválida' using errcode='42501'; end if;
 if p_student is null or length(p_student)>100 or p_reset is null or not exists(select 1 from public.eduqr_state s cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x where s.owner=v_owner and x->>'id'=p_student) then raise exception 'Estudante indisponível'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text||':'||p_student,0));
 select * into a from public.eduqr_portal_access where owner=v_owner and student_id=p_student for update;
 select pg_catalog.encode(secret,'hex') into strict v_key from eduqr_private.portal_print_key where singleton;
 if found and a.code_hash is not null and not p_reset then
  select cipher into v_cipher from eduqr_private.portal_pin_print where owner=v_owner and student_id=p_student and code_hash=a.code_hash;
  if v_cipher is null or not a.pin_mode then return pg_catalog.jsonb_build_object('status','legacy'); end if;
  v_pin:=extensions.pgp_sym_decrypt(v_cipher,v_key);
  if v_pin !~ '^[0-9]{6}$' or eduqr_private.pin_hash(v_owner,v_pin)<>a.code_hash then raise exception 'Senha protegida inconsistente'; end if;
  return pg_catalog.jsonb_build_object('status','ready','pin',v_pin);
 end if;
 v_pin:=public.eduqr_portal_issue_pin(p_student);
 if v_pin is null then raise exception 'Não foi possível emitir senha'; end if;
 v_hash:=eduqr_private.pin_hash(v_owner,v_pin);
 insert into eduqr_private.portal_pin_print(owner,student_id,code_hash,cipher) values(v_owner,p_student,v_hash,extensions.pgp_sym_encrypt(v_pin,v_key,'cipher-algo=aes256')) on conflict(owner,student_id) do update set code_hash=excluded.code_hash,cipher=excluded.cipher;
 return pg_catalog.jsonb_build_object('status','ready','pin',v_pin);
end $$;
revoke all on function public.eduqr_portal_card_pin(text,boolean) from public,anon,authenticated;
grant execute on function public.eduqr_portal_card_pin(text,boolean) to authenticated;
