-- Only the two authenticated RPCs below expose team data. Keep work out of the Data API.
create schema work;
revoke all on schema work from public, anon, authenticated;

create table work.spaces (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 80)
);
create table work.members (
 space uuid references work.spaces on delete cascade,
 person uuid references auth.users on delete cascade,
 role text not null check(role in ('Owner','Manager','Member')),
 primary key(space,person)
);
create index memberships on work.members(person);
create unique index one_owner on work.members(space) where role='Owner';

create table work.invites (
 id uuid primary key default gen_random_uuid(),
 space uuid not null references work.spaces on delete cascade,
 email text not null check(length(email) between 3 and 254),
 expires timestamptz not null default now()+interval '7 days',
 unique(space,email)
);
create table work.projects (
 id uuid primary key default gen_random_uuid(),
 space uuid not null references work.spaces on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80),
 description text not null default '' check(length(description)<=2000),
 archived boolean not null default false,
 version integer not null default 1,
 unique(space,id)
);
create table work.tasks (
 id uuid primary key default gen_random_uuid(),
 space uuid not null,
 project uuid not null,
 foreign key(space,project) references work.projects(space,id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 160),
 description text not null default '' check(length(description)<=4000),
 assignee uuid,
 foreign key(space,assignee) references work.members(space,person) on delete set null (assignee),
 creator uuid not null,
 priority text not null check(priority in ('Low','Medium','High','Urgent')),
 due date,
 status text not null default 'Todo' check(status in ('Backlog','Todo','In Progress','In Review','Done')),
 version integer not null default 1,
 updated timestamptz not null default now()
);
create index project_tasks on work.tasks(space,project);
create table work.steps (
 id uuid primary key default gen_random_uuid(),
 task uuid not null references work.tasks on delete cascade,
 title text not null check(length(trim(title)) between 1 and 160),
 completed boolean not null default false
);
create index task_steps on work.steps(task);
create table work.events (
 id bigint generated always as identity primary key,
 task uuid not null references work.tasks on delete cascade,
 actor uuid not null,
 body text not null check(length(trim(body)) between 1 and 2400),
 created timestamptz not null default now()
);
create index task_events on work.events(task,id);
create table work.alerts (
 id uuid primary key default gen_random_uuid(),
 space uuid not null,
 recipient uuid not null,
 foreign key(space,recipient) references work.members(space,person) on delete cascade,
 task uuid not null references work.tasks on delete cascade,
 body text not null,
 created timestamptz not null default now(),
 seen boolean not null default false
);
create index inbox on work.alerts(recipient,created desc);

-- Resolve invitation recipients from verified Auth identities, never user-editable metadata.
create function work.email() returns text language sql stable set search_path='' as $$
 select lower(email) from auth.users where id=auth.uid() and email_confirmed_at is not null
$$;

create function public.work_view(selected uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 w uuid;
 level text;
 result jsonb;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select m.space,m.role into w,level from work.members m join work.spaces s on s.id=m.space
 where m.person=me order by (m.space=selected) desc,s.name,m.space limit 1;
 select jsonb_build_object(
 'me',me,'current',w,'role',level,
 'spaces',array(select jsonb_build_object('id',s.id,'name',s.name,'role',m.role)
    from work.spaces s join work.members m on m.space=s.id where m.person=me order by s.name),
 'offers',array(select jsonb_build_object('id',i.id,'space',i.space,'name',s.name)
    from work.invites i join work.spaces s on s.id=i.space where i.email=work.email() and i.expires>now()),
 'invites',array(select to_jsonb(i) from work.invites i where i.space=w and level in ('Owner','Manager') and i.expires>now()),
 'members',array(select jsonb_build_object('id',m.person,'name',coalesce(p.display_name,'Teammate'),'role',m.role)
    from work.members m left join public.profiles p on p.id=m.person where m.space=w order by p.display_name),
 'projects',array(select to_jsonb(p) from work.projects p where p.space=w order by p.archived,p.name),
 'tasks',array(select to_jsonb(t)||jsonb_build_object(
   'steps',array(select to_jsonb(sub) from work.steps sub where sub.task=t.id order by sub.id),
   'events',array(select to_jsonb(e) from work.events e where e.task=t.id order by e.id desc))
   from work.tasks t where t.space=w order by t.updated desc),
 'alerts',array(select to_jsonb(a)||jsonb_build_object('title',t.title,'project',t.project)
    from work.alerts a join work.tasks t on t.id=a.task where recipient=me order by a.created desc limit 100)
 ) into result;
 return result;
end $$;

-- Lock one workspace per mutation so revocation, assignment and approval cannot race.
create function public.work_change(cmd jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 w uuid := (cmd->>'space')::uuid;
 op text := cmd->>'op';
 target uuid := (cmd->>'id')::uuid;
 who uuid := nullif(cmd->>'assignee','')::uuid;
 mail text := lower(trim(cmd->>'email'));
 label text := trim(cmd->>'name');
 detail text := coalesce(cmd->>'description','');
 message text := trim(cmd->>'body');
 next_status text := cmd->>'status';
 level text;
 manager boolean;
 t work.tasks;
 previous uuid;
 note text;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if op='create' then
   insert into work.spaces(name) values(label) returning id into w;
   insert into work.members values(w,me,'Owner');
   return w;
 end if;
 perform 1 from work.spaces where id=w for update;
 if op in ('accept','decline') then
   delete from work.invites where id=target and space=w and email=work.email() and expires>now();
   if not found then raise exception 'Invitation expired or unavailable'; end if;
   if op='accept' then insert into work.members values(w,me,'Member') on conflict do nothing; end if;
   return w;
 end if;
 select role into level from work.members where space=w and person=me;
 if level is null then raise exception 'Workspace unavailable'; end if;
 manager := level in ('Owner','Manager');
 if op='read' then
   update work.alerts set seen=true where recipient=me and space=w and id=target;
   return w;
 end if;
 if op in ('rename','role','remove') then
   if level<>'Owner' then raise exception 'Owner permission required'; end if;
   if op='rename' then update work.spaces set name=label where id=w;
   elsif op='role' then
     if coalesce(cmd->>'role','') not in ('Manager','Member') then raise exception 'Invalid role'; end if;
     update work.members set role=cmd->>'role' where space=w and person=target and role<>'Owner';
   else
     if target=me then raise exception 'Owner cannot be removed'; end if;
     with unassigned as (
       update work.tasks set assignee=null,status=case when status='Done' then status else 'Backlog' end,
         version=version+1,updated=now() where space=w and assignee=target returning id
     ) insert into work.events(task,actor,body) select id,me,'Assignee removed from workspace' from unassigned;
     delete from work.members where space=w and person=target and role<>'Owner';
   end if;
   if not found then raise exception 'Member unavailable'; end if;
   return w;
 end if;
 if op in ('invite','cancel','project','editProject','archive') then
   if not manager then raise exception 'Manager permission required'; end if;
   if op='invite' then
     if exists(select 1 from work.members m join auth.users u on u.id=m.person where m.space=w and lower(u.email)=mail)
       then raise exception 'Already a member'; end if;
     insert into work.invites(space,email) values(w,mail)
       on conflict(space,email) do update set expires=excluded.expires,id=excluded.id;
   elsif op='cancel' then delete from work.invites where id=target and space=w;
   elsif op='project' then insert into work.projects(space,name,description) values(w,label,detail);
   else
     update work.projects set name=case when op='editProject' then label else name end,
       description=case when op='editProject' then detail else description end,
       archived=case when op='archive' then not archived else archived end,version=version+1
       where id=target and space=w and version=(cmd->>'version')::int;
   end if;
   if not found then raise exception 'Project or invitation changed'; end if;
   return w;
 end if;

 if op='task' then
   if not manager then raise exception 'Manager permission required'; end if;
   insert into work.tasks(space,project,title,description,assignee,creator,priority,due,status)
     select w,id,label,detail,who,me,cmd->>'priority',nullif(cmd->>'due','')::date,coalesce(next_status,'Todo')
     from work.projects where space=w and id=(cmd->>'project')::uuid and not archived returning * into t;
   if not found then raise exception 'Project unavailable'; end if;
   note := 'Created task';
 else
   select a.* into t from work.tasks a join work.projects p on p.id=a.project
     where a.space=w and a.id=target and not p.archived;
   if not found then raise exception 'Task unavailable'; end if;
   previous:=t.assignee;
   if op<>'comment' and t.version is distinct from (cmd->>'version')::int then
     raise exception 'Task changed. Reopen it before saving';
   end if;
   if op='comment' then
     note:=message;
   elsif op='editTask' and manager then
     t.title:=label; t.description:=detail; t.priority:=cmd->>'priority';
     t.due:=nullif(cmd->>'due','')::date; t.assignee:=who;
     note:=case when previous is distinct from who then 'Changed assignee to '||coalesce((select display_name from public.profiles where id=who),'Unassigned') else 'Updated task details' end;
   elsif op='move' and (manager or (me=t.assignee and t.status in ('Backlog','Todo','In Progress') and next_status in ('Todo','In Progress','In Review'))) then
     if t.status='In Review' and next_status='In Progress' and coalesce(message,'')='' then raise exception 'Add review feedback'; end if;
     note:=t.status||' → '||next_status||case when coalesce(message,'')<>'' then ' · '||message else '' end;
     t.status:=next_status;
   elsif op in ('step','toggle','deleteStep') and (manager or (me=t.assignee and t.status not in ('Done','In Review'))) then
     if op='step' then insert into work.steps(task,title) values(t.id,label); note:='Added subtask · '||label;
     elsif op='toggle' then update work.steps set completed=not completed where task=t.id and id=(cmd->>'step')::uuid returning (case when completed then 'Completed ' else 'Reopened ' end)||title into note;
     else delete from work.steps where task=t.id and id=(cmd->>'step')::uuid returning 'Removed '||title into note;
     end if;
     if not found then raise exception 'Subtask unavailable'; end if;
   else raise exception 'Action unavailable for this role or task state';
   end if;
   update work.tasks set title=t.title,description=t.description,assignee=t.assignee,priority=t.priority,
    due=t.due,status=t.status,updated=now(),version=version+case when op='comment' then 0 else 1 end
    where id=t.id;
 end if;
 insert into work.events(task,actor,body) values(t.id,me,note);
 insert into work.alerts(space,recipient,task,body)
 select w,person,t.id,case when person=previous and previous is distinct from t.assignee then 'Reassigned'
   when person=t.assignee and previous is distinct from t.assignee then 'Assigned to you' else note end
 from work.members where space=w and person<>me and
   (person in (previous,t.assignee,t.creator) or (op='move' and t.status='In Review' and role in ('Owner','Manager')));
 return w;
end $$;

revoke execute on function public.work_view(uuid), public.work_change(jsonb) from public,anon;
grant execute on function public.work_view(uuid), public.work_change(jsonb) to authenticated;

create function public.work_unread() returns bigint
language sql stable security definer set search_path='' as $$
 select (select count(*) from work.alerts where recipient=auth.uid() and not seen)
      + (select count(*) from work.invites where email=work.email() and expires>now())
$$;
revoke execute on function public.work_unread() from public,anon;
grant execute on function public.work_unread() to authenticated;
