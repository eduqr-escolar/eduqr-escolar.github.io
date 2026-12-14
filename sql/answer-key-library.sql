create table public.eduqr_answer_keys (
 owner uuid not null references auth.users(id) on delete cascade,
 id uuid not null default gen_random_uuid(),
 name text not null check (char_length(btrim(name)) between 1 and 120),
 answers text[] not null check (array_ndims(answers)=1 and cardinality(answers) between 1 and 50 and array_position(answers,null) is null and answers <@ array['A','B','C','D','E','*']::text[]),
 revision bigint not null default 0 check (revision>=0),
 updated_at timestamptz not null default now(),
 primary key(owner,id)
);
alter table public.eduqr_answer_keys enable row level security;
revoke all on public.eduqr_answer_keys from public, anon, authenticated;
grant select,insert,update,delete on public.eduqr_answer_keys to authenticated;
create policy answer_key_owner on public.eduqr_answer_keys for all to authenticated using (owner=(select auth.uid())) with check (owner=(select auth.uid()));
create policy teacher_access_allowed on public.eduqr_answer_keys as restrictive for all to authenticated using ((select eduqr_private.teacher_allowed())) with check ((select eduqr_private.teacher_allowed()));
