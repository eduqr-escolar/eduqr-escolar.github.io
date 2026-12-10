-- Preserve lesson data when an older cached application saves an otherwise valid payload.
begin;
create or replace function public.eduqr_save(expected_revision bigint, payload jsonb)
returns bigint language plpgsql security invoker set search_path='' as $$
declare r bigint;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if expected_revision=0 then
  insert into public.eduqr_state(owner,payload,revision) values(auth.uid(),eduqr_save.payload,1) on conflict do nothing returning revision into r;
 else
  update public.eduqr_state s set payload=case when s.payload ? 'lessons' and not (eduqr_save.payload ? 'lessons') then eduqr_save.payload||jsonb_build_object('lessons',s.payload->'lessons') else eduqr_save.payload end,revision=s.revision+1
  where s.owner=auth.uid() and s.revision=expected_revision returning s.revision into r;
 end if;
 return r;
end $$;
commit;
