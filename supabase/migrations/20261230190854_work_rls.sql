-- Work is only accessible through role-checked functions owned by the table owner.
-- Deny direct row access even if the schema is exposed in the future.
alter table work.spaces enable row level security;
alter table work.members enable row level security;
alter table work.invites enable row level security;
alter table work.projects enable row level security;
alter table work.tasks enable row level security;
alter table work.steps enable row level security;
alter table work.events enable row level security;
alter table work.alerts enable row level security;
alter table work.milestones enable row level security;
