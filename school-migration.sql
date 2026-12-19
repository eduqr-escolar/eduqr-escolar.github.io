-- EduQR: cadastro da escola e consulta multidisciplinar com o cartão existente.
-- Instala com o cadastro compartilhado desativado. A conta principal o ativa em Configurações.
begin;

create schema if not exists eduqr_school_private;
revoke all on schema eduqr_school_private from public, anon, authenticated;
grant usage on schema eduqr_school_private to anon, authenticated;

create table if not exists eduqr_school_private.settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into eduqr_school_private.settings(singleton) values (true) on conflict do nothing;

create table if not exists eduqr_school_private.student_links (
  teacher uuid not null references auth.users(id) on delete cascade,
  student_id text not null,
  old_student_id text not null,
  primary key (teacher, student_id),
  unique (teacher, old_student_id)
);
create index if not exists eduqr_school_student_links_student
  on eduqr_school_private.student_links (student_id, teacher);

alter table eduqr_school_private.settings enable row level security;
alter table eduqr_school_private.student_links enable row level security;
revoke all on all tables in schema eduqr_school_private from public, anon, authenticated;

create or replace function eduqr_school_private.principal()
returns uuid language sql immutable set search_path = '' as $$
  select 'b1a0fe87-851d-4954-a628-a96521b107e4'::uuid
$$;

create or replace function eduqr_school_private.array_at(doc jsonb, key text)
returns jsonb language sql immutable set search_path = '' as $$
  select case when pg_catalog.jsonb_typeof(doc->key) = 'array' then doc->key else '[]'::jsonb end
$$;

create or replace function eduqr_school_private.object_at(doc jsonb, key text)
returns jsonb language sql immutable set search_path = '' as $$
  select case when pg_catalog.jsonb_typeof(doc->key) = 'object' then doc->key else '{}'::jsonb end
$$;

create or replace function eduqr_school_private.enabled()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select s.enabled from eduqr_school_private.settings s where s.singleton), false)
$$;

create or replace function eduqr_school_private.central_payload()
returns jsonb language sql stable set search_path = '' as $$
  select s.payload from public.eduqr_state s where s.owner = eduqr_school_private.principal()
$$;

create or replace function eduqr_school_private.classes(doc jsonb)
returns table(turma text) language sql immutable set search_path = '' as $$
  select name from pg_catalog.jsonb_array_elements_text(eduqr_school_private.array_at(doc,'classes')) c(name)
  where name is not null and pg_catalog.length(pg_catalog.btrim(name)) between 1 and 100
  union
  select student->>'turma' from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(doc,'students')) s(student)
  where pg_catalog.length(pg_catalog.btrim(student->>'turma')) between 1 and 100
$$;

create or replace function eduqr_school_private.roster(doc jsonb, teacher_id uuid)
returns table(card_id text, local_id text, nome text, turma text)
language sql stable set search_path = '' as $$
  select s.student->>'id', coalesce(l.old_student_id,s.student->>'id'), s.student->>'nome', s.student->>'turma'
  from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(doc,'students')) s(student)
  left join eduqr_school_private.student_links l on l.teacher = teacher_id and l.student_id = s.student->>'id'
  where s.student->>'id' ~ '^[a-zA-Z0-9-]{1,100}$'
    and pg_catalog.btrim(s.student->>'nome') <> ''
    and pg_catalog.btrim(s.student->>'turma') <> ''
$$;

create or replace function eduqr_school_private.context()
returns jsonb language plpgsql security definer stable set search_path = '' as $$
declare
  caller uuid := auth.uid();
  central jsonb;
begin
  if caller is null or not public.eduqr_teacher_allowed() then
    raise exception 'Acesso indisponível.' using errcode = '42501';
  end if;
  if not eduqr_school_private.enabled() or caller = eduqr_school_private.principal() then
    return pg_catalog.jsonb_build_object('active',eduqr_school_private.enabled(),'managed',false);
  end if;
  central := eduqr_school_private.central_payload();
  return pg_catalog.jsonb_build_object(
    'active',true,'managed',true,'principal',eduqr_school_private.principal(),
    'classes',(select coalesce(pg_catalog.jsonb_agg(c.turma order by c.turma),'[]'::jsonb)
               from eduqr_school_private.classes(central) c),
    'students',(select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'id',r.local_id,'cardId',r.card_id,'nome',r.nome,'turma',r.turma) order by r.nome,r.card_id),'[]'::jsonb)
      from eduqr_school_private.roster(central,caller) r)
  );
end
$$;

-- Association of old records uses the exact unique enrollment number in both accounts and the same class.
-- Existing links stay fixed even if the central student changes class or registration details later.
create or replace function eduqr_school_private.reconcile()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  changes integer;
begin
  if auth.uid() is distinct from eduqr_school_private.principal() or not public.eduqr_teacher_allowed() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  with central_students as (
    select student->>'id' as id,student->>'turma' as turma,student->>'matricula' as enrolment,
      count(*) over (partition by student->>'matricula') as matches
    from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(eduqr_school_private.central_payload(),'students')) s(student)
    where pg_catalog.btrim(student->>'matricula') <> ''
  ), old_students as (
    select t.owner, t.payload,student->>'id' as id,student->>'turma' as turma,student->>'matricula' as enrolment,
      count(*) over (partition by t.owner,student->>'matricula') as matches
    from public.eduqr_state t
    cross join lateral pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(t.payload,'students')) s(student)
    where t.owner <> eduqr_school_private.principal() and pg_catalog.btrim(student->>'matricula') <> ''
  )
  insert into eduqr_school_private.student_links(teacher,student_id,old_student_id)
  select o.owner,c.id,o.id from central_students c join old_students o using (turma,enrolment)
  where c.matches = 1 and o.matches = 1 and c.id <> o.id
    and c.id ~ '^[a-zA-Z0-9-]{1,100}$' and o.id ~ '^[a-zA-Z0-9-]{1,100}$'
    and not exists (select 1 from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(eduqr_school_private.central_payload(),'students')) x
                    where x->>'id' = o.id)
    and not exists (select 1 from public.eduqr_grades g where g.owner = o.owner and g.student_id = c.id)
    and not exists (select 1 from pg_catalog.jsonb_object_keys(eduqr_school_private.object_at(o.payload,'records')) k
                    where pg_catalog.split_part(k,'|',2) = c.id)
  on conflict do nothing;
  get diagnostics changes = row_count;
  return changes;
end
$$;

create or replace function eduqr_school_private.activate()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  linked integer;
begin
  if auth.uid() is distinct from eduqr_school_private.principal() or not public.eduqr_teacher_allowed() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;
  update eduqr_school_private.settings set enabled = true where singleton;
  linked := eduqr_school_private.reconcile();
  return pg_catalog.jsonb_build_object('active',true,'linked',linked);
end
$$;

create or replace function eduqr_school_private.can_write_grade(student text)
returns boolean language sql security definer stable set search_path = '' as $$
  select auth.uid() is not null and public.eduqr_teacher_allowed() and (
    auth.uid() = eduqr_school_private.principal()
    or not eduqr_school_private.enabled()
    or exists (select 1 from eduqr_school_private.roster(eduqr_school_private.central_payload(),auth.uid()) r
               where r.local_id = student)
  )
$$;

drop policy if exists eduqr_school_grades_insert on public.eduqr_grades;
create policy eduqr_school_grades_insert on public.eduqr_grades
  as restrictive for insert to authenticated
  with check (eduqr_school_private.can_write_grade(student_id));
drop policy if exists eduqr_school_grades_update on public.eduqr_grades;
create policy eduqr_school_grades_update on public.eduqr_grades
  as restrictive for update to authenticated
  using (eduqr_school_private.can_write_grade(student_id))
  with check (eduqr_school_private.can_write_grade(student_id));

create or replace function eduqr_school_private.guard_teacher_state()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  before_state jsonb := '{}'::jsonb;
  central jsonb;
  field text;
begin
  if auth.uid() is distinct from new.owner or new.owner = eduqr_school_private.principal()
     or not eduqr_school_private.enabled() then return new; end if;
  if tg_op = 'UPDATE' then before_state := old.payload; end if;
  foreach field in array array['students','classes','classSubjects'] loop
    if eduqr_school_private.array_at(before_state,field) is distinct from eduqr_school_private.array_at(new.payload,field) then
      raise exception 'Cadastro de turmas e estudantes reservado ao perfil principal.' using errcode = '42501';
    end if;
  end loop;

  central := eduqr_school_private.central_payload();
  if exists (
    select 1
    from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(new.payload,'activities')) a(item)
    where not exists (select 1 from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(before_state,'activities')) b(item)
                      where b.item = a.item)
      and not exists (select 1 from eduqr_school_private.classes(central) c where c.turma = a.item->>'turma')
  ) then
    raise exception 'Selecione uma turma do cadastro da escola.' using errcode = '42501';
  end if;
  if exists (
    with changed as (
      select k from pg_catalog.jsonb_each(eduqr_school_private.object_at(new.payload,'records')) x(k,value)
      where (before_state->'records'->k) is distinct from value
    ), activities as (
      select item->>'id' as id,item->>'turma' as turma
      from pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(new.payload,'activities')) a(item)
    ), central_roster as (
      select r.local_id,r.turma from eduqr_school_private.roster(central,new.owner) r
    )
    select 1 from changed c where not exists (
      select 1 from activities a join central_roster r on r.turma = a.turma
      where c.k = a.id || '|' || r.local_id
    )
  ) then
    raise exception 'Use um estudante do cadastro principal na turma desta atividade.' using errcode = '42501';
  end if;
  return new;
end
$$;

drop trigger if exists eduqr_school_state_guard on public.eduqr_state;
create trigger eduqr_school_state_guard before insert or update of payload on public.eduqr_state
  for each row execute function eduqr_school_private.guard_teacher_state();

-- Calls the existing portal endpoint once to preserve existing PIN validation, revocation and lockout.
create or replace function eduqr_school_private.portal(p_owner uuid,p_student text,p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  base jsonb;
  grades jsonb;
  added_activities jsonb;
  school_card boolean;
begin
  base := public.eduqr_portal_read(p_owner,p_student,p_code);
  if base is null then return null; end if;
  school_card := p_owner = eduqr_school_private.principal() and eduqr_school_private.enabled();

  if school_card then
    select coalesce(pg_catalog.jsonb_agg(g.row_data order by g.yr desc,g.discipline,g.teacher),'[]'::jsonb) into grades
    from (
      select distinct on (b.owner,b.year,pg_catalog.lower(b.subject))
        b.year as yr,b.subject as discipline,b.owner as teacher,
        pg_catalog.jsonb_build_object('year',b.year,'subject',b.subject,'notes',b.published,
          'professor',nullif(pg_catalog.btrim(u.raw_user_meta_data->>'name'),'')) as row_data
      from public.eduqr_grades b join auth.users u on u.id = b.owner
      left join eduqr_school_private.student_links l on l.teacher = b.owner and l.student_id = p_student
      where b.published is not null and (b.student_id = p_student or b.student_id = l.old_student_id)
      order by b.owner,b.year,pg_catalog.lower(b.subject),(b.student_id = coalesce(l.old_student_id,p_student)) desc,b.subject
    ) g;

    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'titulo',a.item->>'titulo','disciplina',a.item->>'disciplina','bimestre',a.item->>'bimestre','data',a.item->>'data',
      'concluida', (rec.item is not null),'nota',rec.item->>'nota','conclusao',rec.item->>'date',
      'professor',nullif(pg_catalog.btrim(u.raw_user_meta_data->>'name'),'')
    ) order by a.item->>'data',a.item->>'titulo',t.owner),'[]'::jsonb) into added_activities
    from public.eduqr_state t join auth.users u on u.id = t.owner
    left join eduqr_school_private.student_links l on l.teacher = t.owner and l.student_id = p_student
    cross join lateral pg_catalog.jsonb_array_elements(eduqr_school_private.array_at(t.payload,'activities')) a(item)
    cross join lateral (select coalesce(t.payload->'records'->((a.item->>'id')||'|'||l.old_student_id),
                                         t.payload->'records'->((a.item->>'id')||'|'||p_student)) as item) rec
    where t.owner <> p_owner and a.item->>'turma' = base->>'turma'
      and (a.item->'school' = 'true'::jsonb or l.old_student_id is not null);
    base := pg_catalog.jsonb_set(base,'{atividades}',(base->'atividades') || added_activities);
  else
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('year',g.year,'subject',g.subject,'notes',g.published)
      order by g.year desc,g.subject),'[]'::jsonb) into grades
    from public.eduqr_grades g where g.owner = p_owner and g.student_id = p_student and g.published is not null;
  end if;
  return base || pg_catalog.jsonb_build_object('notas',grades,'escola',school_card);
end
$$;

revoke all on all functions in schema eduqr_school_private from public, anon, authenticated;
grant execute on function eduqr_school_private.context(), eduqr_school_private.activate(),
 eduqr_school_private.reconcile(), eduqr_school_private.can_write_grade(text) to authenticated;
grant execute on function eduqr_school_private.portal(uuid,text,text) to anon, authenticated;

create or replace function public.eduqr_school_context()
returns jsonb language sql security invoker set search_path = '' as $$ select eduqr_school_private.context() $$;
create or replace function public.eduqr_school_activate()
returns jsonb language sql security invoker set search_path = '' as $$ select eduqr_school_private.activate() $$;
create or replace function public.eduqr_school_reconcile()
returns integer language sql security invoker set search_path = '' as $$ select eduqr_school_private.reconcile() $$;
create or replace function public.eduqr_school_portal_read(p_owner uuid,p_student text,p_code text)
returns jsonb language sql security invoker set search_path = '' as $$ select eduqr_school_private.portal(p_owner,p_student,p_code) $$;

revoke all on function public.eduqr_school_context(), public.eduqr_school_activate(), public.eduqr_school_reconcile(),
 public.eduqr_school_portal_read(uuid,text,text) from public, anon, authenticated;
grant execute on function public.eduqr_school_context(), public.eduqr_school_activate(), public.eduqr_school_reconcile() to authenticated;
grant execute on function public.eduqr_school_portal_read(uuid,text,text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
