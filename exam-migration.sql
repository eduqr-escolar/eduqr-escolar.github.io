-- Alpha 6 candidate migration. Review/test before deployment.
begin;
create table public.eduqr_exams (
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 config jsonb not null check(jsonb_typeof(config)='object' and octet_length(config::text)<=16000),
 results jsonb not null default '{}'::jsonb check(jsonb_typeof(results)='object' and octet_length(results::text)<=2000000),
 notes_launched_at timestamptz, -- NULL until a post-reset grade launch is confirmed.
 revision integer not null default 1 check(revision>0),
 updated_at timestamptz not null default now(),
 primary key(owner,id)
);
alter table public.eduqr_exams enable row level security;
revoke all on public.eduqr_exams from public,anon,authenticated;
grant select,insert,update on public.eduqr_exams to authenticated;
create policy exam_owner_select on public.eduqr_exams for select to authenticated using(owner=(select auth.uid()));
create policy exam_owner_insert on public.eduqr_exams for insert to authenticated with check(owner=(select auth.uid()));
create policy exam_owner_update on public.eduqr_exams for update to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
commit;
