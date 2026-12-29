-- A reassignment starts a fresh scheduling identity, even when a task comes back.
alter table work.tasks add column assignment_id uuid not null default gen_random_uuid();
create function work.renew_assignment() returns trigger language plpgsql set search_path='' as $$
begin
 if new.assignee is distinct from old.assignee then new.assignment_id := gen_random_uuid(); end if;
 return new;
end $$;
create trigger renew_assignment before update of assignee on work.tasks
 for each row execute function work.renew_assignment();

-- Read-only feed across the signed-in person's active workspaces.
create function public.my_assignments() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'key', t.assignment_id, 'id', t.id, 'title', t.title, 'status', t.status,
   'due', t.due, 'priority', t.priority, 'project', p.id, 'projectName', p.name,
   'space', s.id, 'workspace', s.name
 ) order by t.due nulls last, t.title),'[]'::jsonb)
 from work.tasks t
 join work.members m on m.space=t.space and m.person=t.assignee
 join work.projects p on p.id=t.project and p.space=t.space
 join work.spaces s on s.id=t.space
 where t.assignee=auth.uid() and not p.archived
$$;
revoke execute on function public.my_assignments() from public,anon;
grant execute on function public.my_assignments() to authenticated;
