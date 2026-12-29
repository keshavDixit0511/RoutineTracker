-- A milestone owns a group of tasks in one project. Task membership is optional.
create table work.milestones (
 id uuid primary key default gen_random_uuid(),
 project uuid not null references work.projects on delete cascade,
 name text not null check (length(trim(name)) between 1 and 100),
 target date not null,
 unique(project,id)
);
alter table work.tasks add column milestone uuid,
 add foreign key(project,milestone) references work.milestones(project,id) on delete set null (milestone);
create index tasks_milestone on work.tasks(milestone);
create index active_assignments on work.tasks(assignee) where assignee is not null;

-- Only shared records are projected. No board snapshots, email addresses, comments or activity logs.
create function public.team_report(selected uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 w uuid;
 membership text;
begin
 select m.space,m.role into w,membership from work.members m join work.spaces s on m.space=s.id
 where m.person=auth.uid() and (selected is null or selected=m.space)
 order by s.name,s.id limit 1;
 if selected is not null and w is null then raise exception 'Workspace unavailable'; end if;
 return jsonb_build_object(
 'id',w,'role',membership,
 'spaces',array(select jsonb_build_object('id',s.id,'name',s.name)
   from work.spaces s join work.members m on m.space=s.id where m.person=auth.uid() order by s.name,s.id),
 'people',array(select jsonb_build_object('id',m.person,'name',coalesce(p.display_name,'Teammate'))
   from work.members m left join public.profiles p on p.id=m.person where m.space=w order by p.display_name),
 'projects',array(select jsonb_build_object('id',id,'name',name)
   from work.projects where space=w and not archived order by name),
 'milestones',array(select to_jsonb(m) from work.milestones m join work.projects p on p.id=m.project
   where p.space=w and not p.archived order by m.target),
 'tasks',array(select jsonb_build_object('id',t.id,'title',t.title,'project',t.project,'status',t.status,
   'due',t.due,'assignee',t.assignee,'milestone',t.milestone)
   from work.tasks t join work.projects p on t.project=p.id
   where t.space=w and not p.archived order by t.due nulls last,t.title)
 );
end $$;

create function public.save_milestone(ws uuid, proj uuid, label text, deadline date, items uuid[],
 existing uuid default null, previous uuid[] default '{}') returns uuid
language plpgsql security definer set search_path='' as $$
declare mid uuid;
begin
 perform 1 from work.spaces where id=ws for update;
 if not exists(select 1 from work.members where person=auth.uid() and space=ws and role in ('Owner','Manager'))
 or not exists(select 1 from work.projects where id=proj and space=ws and not archived)
 then raise exception 'Manager access required'; end if;
 if items is null or (select count(*) from work.tasks where project=proj and id=any(items)
   and (milestone is null or milestone=existing))<>cardinality(items)
 then raise exception 'Task selection changed'; end if;
 if existing is null then
   insert into work.milestones(project,name,target) values(proj,trim(label),deadline) returning id into mid;
 else
   if array(select id from work.tasks where milestone=existing order by id)
      is distinct from array(select v from unnest(previous) v order by v) then raise exception 'Task selection changed'; end if;
   update work.milestones set name=trim(label),target=deadline where id=existing and project=proj returning id into mid;
   if not found then raise exception 'Milestone unavailable'; end if;
 end if;
 with changed as (
   update work.tasks set milestone=case when id=any(items) then mid else null end,version=version+1,updated=now()
    where project=proj and ((milestone=mid and not(id=any(items))) or (milestone is null and id=any(items)))
    returning id,milestone
 ) insert into work.events(task,actor,body)
 select id,auth.uid(),case when milestone is null then 'Removed from milestone' else 'Added to milestone · '||label end from changed;
 return mid;
end $$;

create function public.export_personal() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('exportedAt',now(),
 'profile',(select to_jsonb(p) from public.profiles p where p.id=auth.uid()),
 'privateBoard',(select snapshot from public.private_boards where id=auth.uid()),
 'memberships',array(select jsonb_build_object('id',m.space,'name',s.name,'role',m.role) from work.members m
   join work.spaces s on s.id=m.space where m.person=auth.uid()),
 'assignments',public.my_assignments(),
 'activity',array(select to_jsonb(e) from work.events e join work.tasks t on t.id=e.task
    join work.members m on m.space=t.space and m.person=auth.uid() where e.actor=auth.uid() order by e.id),
 'notifications',array(select to_jsonb(a) from work.alerts a where a.recipient=auth.uid()))
$$;

-- Shared work remains with the team. Owners must explicitly choose a successor.
create function public.close_account(confirmation text, successors jsonb, remove_solo boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 address text;
 membership record;
 successor uuid;
begin
 select email into address from auth.users where id=me and last_sign_in_at>now()-interval '10 minutes' for update;
 if address is null or confirmation is distinct from ('DELETE '||address) then raise exception 'Confirm a recent sign-in'; end if;
 for membership in select m.space,m.role from work.spaces s join work.members m on m.space=s.id
   where m.person=me order by m.space for update of s loop
   if membership.role='Owner' then
     if not exists(select 1 from work.members where space=membership.space and person<>me) then
       if remove_solo is not true then raise exception 'Confirm solo workspace removal'; end if;
       delete from work.spaces where id=membership.space;
       continue;
     end if;
     successor:=(successors->>membership.space::text)::uuid;
     update work.members set role='Member' where space=membership.space and person=me;
     update work.members set role='Owner' where space=membership.space and person=successor and person<>me;
     if not found then raise exception 'Select a successor'; end if;
   end if;
   update work.tasks set assignee=null,status=case when status='Done' then 'Done' else 'Backlog' end,
    version=version+1,updated=now() where space=membership.space and assignee=me;
 end loop;
 delete from work.invites where email=lower(address);
 delete from auth.users where id=me;
end $$;

create function public.owned_spaces() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,
 'people',array(select jsonb_build_object('id',m.person,'name',coalesce(p.display_name,'Teammate'))
 from work.members m left join public.profiles p on p.id=m.person where m.space=s.id and m.person<>auth.uid()))),'[]'::jsonb)
 from work.spaces s join work.members owner on owner.space=s.id and owner.person=auth.uid() and owner.role='Owner'
$$;

revoke execute on function public.team_report(uuid),public.save_milestone(uuid,uuid,text,date,uuid[],uuid,uuid[]),
 public.export_personal(),public.close_account(text,jsonb,boolean),public.owned_spaces() from public,anon;
grant execute on function public.team_report(uuid),public.save_milestone(uuid,uuid,text,date,uuid[],uuid,uuid[]),
 public.export_personal(),public.close_account(text,jsonb,boolean),public.owned_spaces() to authenticated;
