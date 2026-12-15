-- Individual PINs, server-generated and protected by a private HMAC key.
alter table public.eduqr_portal_access add column pin_mode boolean not null default false, add column failed_attempts integer not null default 0 check(failed_attempts between 0 and 5), add column locked_until timestamptz;
create table eduqr_private.portal_pin_secret(singleton boolean primary key check(singleton), secret bytea not null);
alter table eduqr_private.portal_pin_secret enable row level security;
revoke all on eduqr_private.portal_pin_secret from public,anon,authenticated;
insert into eduqr_private.portal_pin_secret values(true,extensions.gen_random_bytes(32));
create unique index eduqr_portal_pin_unique on public.eduqr_portal_access(owner,code_hash) where pin_mode;
create function eduqr_private.pin_hash(p_owner uuid,p_pin text) returns text language sql stable set search_path='' as $$
select pg_catalog.encode(extensions.hmac(pg_catalog.convert_to(p_owner::text||':'||p_pin,'UTF8'),secret,'sha256'),'hex') from eduqr_private.portal_pin_secret where singleton
$$;
revoke all on function eduqr_private.pin_hash(uuid,text) from public,anon,authenticated;
create function public.eduqr_portal_issue_pin(p_student text) returns text language plpgsql security definer set search_path='' as $$
declare v_owner uuid:=auth.uid(); v_bytes bytea; v_num integer; v_pin text; v_hash text; i integer;
begin
if v_owner is null or not eduqr_private.teacher_allowed() then raise exception 'Acesso bloqueado ou sessão inválida' using errcode='42501'; end if;
if p_student is null or length(p_student)>100 or not exists(select 1 from public.eduqr_state s cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x where s.owner=v_owner and x->>'id'=p_student) then return null; end if;
for i in 1..100 loop
v_bytes:=extensions.gen_random_bytes(3); v_num:=pg_catalog.get_byte(v_bytes,0)*65536+pg_catalog.get_byte(v_bytes,1)*256+pg_catalog.get_byte(v_bytes,2);
if v_num>=16000000 then continue; end if;
v_pin:=pg_catalog.lpad((v_num%1000000)::text,6,'0'); v_hash:=eduqr_private.pin_hash(v_owner,v_pin);
begin
if exists(select 1 from public.eduqr_portal_access where owner=v_owner and code_hash=v_hash and pin_mode) then continue; end if;
insert into public.eduqr_portal_access(owner,student_id,code_hash,pin_mode) values(v_owner,p_student,v_hash,true) on conflict(owner,student_id) do update set code_hash=excluded.code_hash,pin_mode=true,failed_attempts=0,locked_until=null;
return v_pin;
exception when unique_violation then null;
end;
end loop;
raise exception 'Não foi possível emitir PIN único.';
end $$;
revoke all on function public.eduqr_portal_issue_pin(text) from public,anon,authenticated;
grant execute on function public.eduqr_portal_issue_pin(text) to authenticated;
create function eduqr_private.portal_verify(p_owner uuid,p_student text,p_code text) returns boolean language plpgsql set search_path='' as $$
declare a public.eduqr_portal_access%rowtype; v_hash text; v_attempts integer; v_now timestamptz;
begin
if p_owner is null or p_student is null or length(p_student)>100 or p_code is null or p_code !~ '^([0-9]{6}|[0-9a-f]{24})$' then return false; end if;
select * into a from public.eduqr_portal_access where owner=p_owner and student_id=p_student for update;
if not found then return false; end if;
v_now:=clock_timestamp();
if a.locked_until is not null and a.locked_until>v_now then return false; end if;
v_attempts:=case when a.locked_until is not null then 0 else a.failed_attempts end;
if a.pin_mode and p_code ~ '^[0-9]{6}$' then v_hash:=eduqr_private.pin_hash(p_owner,p_code);
elsif not a.pin_mode and p_code ~ '^[0-9a-f]{24}$' then v_hash:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8')),'hex');
else v_hash:=null; end if;
if v_hash=a.code_hash then
if a.failed_attempts<>0 or a.locked_until is not null then update public.eduqr_portal_access set failed_attempts=0,locked_until=null where owner=p_owner and student_id=p_student; end if;
return true;
end if;
v_attempts:=least(5,v_attempts+1);
update public.eduqr_portal_access set failed_attempts=v_attempts,locked_until=case when v_attempts>=5 then v_now+interval '15 minutes' else null end where owner=p_owner and student_id=p_student;
return false;
end $$;
revoke all on function eduqr_private.portal_verify(uuid,text,text) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.eduqr_portal_manage(p_student text, p_hash text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid:=auth.uid();
begin
 if v_owner is null or not eduqr_private.teacher_allowed() then raise exception 'Acesso bloqueado ou sessão inválida' using errcode='42501'; end if;
 if p_hash is null then delete from public.eduqr_portal_access where owner=v_owner and student_id=p_student; return true; end if;
 if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid hash'; end if;
 if not exists(select 1 from public.eduqr_state s cross join lateral pg_catalog.jsonb_array_elements(s.payload->'students') x where s.owner=v_owner and x->>'id'=p_student) then return false; end if;
 insert into public.eduqr_portal_access(owner,student_id,code_hash) values(v_owner,p_student,p_hash) on conflict(owner,student_id) do update set code_hash=excluded.code_hash,pin_mode=false,failed_attempts=0,locked_until=null;
 return true;
end $function$
;
CREATE OR REPLACE FUNCTION public.eduqr_portal_read(p_owner uuid, p_student text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_payload jsonb; v_student jsonb; v_activities jsonb;
begin
 if not eduqr_private.portal_verify(p_owner,p_student,p_code) then return null; end if;
 select s.payload into v_payload from public.eduqr_portal_access a join public.eduqr_state s on s.owner=a.owner
 where a.owner=p_owner and a.student_id=p_student;
 if v_payload is null then return null; end if;
 select x into v_student from pg_catalog.jsonb_array_elements(v_payload->'students') x where x->>'id'=p_student limit 1;
 if v_student is null then return null; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'titulo',a->>'titulo','disciplina',a->>'disciplina','bimestre',a->>'bimestre','data',a->>'data',
  'concluida', (v_payload->'records') ? ((a->>'id')||'|'||p_student),
  'nota', (v_payload->'records'->((a->>'id')||'|'||p_student))->>'nota',
  'conclusao', (v_payload->'records'->((a->>'id')||'|'||p_student))->>'date'
 ) order by a->>'data',a->>'titulo'),'[]'::jsonb) into v_activities
 from pg_catalog.jsonb_array_elements(v_payload->'activities') a where a->>'turma'=v_student->>'turma';
 return pg_catalog.jsonb_build_object('nome',v_student->>'nome','turma',v_student->>'turma','atividades',v_activities);
end; $function$
;
CREATE OR REPLACE FUNCTION public.eduqr_grades_read(p_owner uuid, p_student text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare outdata jsonb;
begin
 if not eduqr_private.portal_verify(p_owner,p_student,p_code) then return null; end if;
 if not exists(select 1 from public.eduqr_portal_access a join public.eduqr_state s on s.owner=a.owner
 where a.owner=p_owner and a.student_id=p_student
 and exists(select 1 from pg_catalog.jsonb_array_elements(s.payload->'students') x where x->>'id'=p_student)) then return null; end if;
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('year',g.year,'subject',g.subject,'notes',g.published) order by g.year desc,g.subject),'[]'::jsonb) into outdata
 from public.eduqr_grades g where g.owner=p_owner and g.student_id=p_student and g.published is not null;
 return outdata;
end; $function$
;
