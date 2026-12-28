# RoutineTrack · Shared projects and personal planning

**One account, two spaces, one view of the day.** Managers plan product work and assign tasks. Each person can organize that work alongside their own activities. Everyone gets the same personal tools, including the manager.

## The first demo

Maya manages a checkout redesign. She creates a release milestone, assigns “Build the payment form” to Ravi for Friday and assigns herself “Review the checkout copy.” She adds a dentist appointment to her own day.

Ravi sees the assignment in My Work. He schedules it for Wednesday morning, adds an evening workout and starts a focus session. Maya sees his task move to In Progress. His workout, chosen work time and focus minutes stay private. Ravi cannot see Maya’s appointment.

Ravi submits the form for review. Maya requests a change in a comment, Ravi revises it and Maya marks it Done. The project board and both users’ work views reflect the same task. Neither person had to keep a second task list up to date.

## Product decisions for the first release

- **Today is personal.** Combine assigned work, review requests, personal tasks, appointments and routines. Label every item with its project or a lock and “Personal.” Offer All, Work and Personal filters. Open the project board for screen sharing.
- **Assignment and scheduling are separate.** Every assignment appears immediately in My Work. Today shows tasks planned for today, due today or overdue, once each. Keep new assignments visible in an inbox even when due later. Changing a private plan never changes the project deadline.
- **Creation is explicit.** Quick add from Today defaults to Personal. The board composer names the destination project and who can see the task. Keep personal items out of shared boards, including drag and drop.
- **Roles belong to a workspace.** Manager and Member describe permissions. A junior developer is a Member. A person can manage one workspace and contribute to another without changing accounts.
- **Proposed visibility default.** All workspace members can see that workspace’s projects and shared tasks. Personal data is owner-only, including activity counts. If teams need confidential projects, add project membership before onboarding those teams.

## What each person can do

| Action | Manager | Member |
| --- | --- | --- |
| Create personal tasks, habits, routines and focus sessions | Own only | Own only |
| Schedule assigned work privately | Yes | Yes |
| See the project board, milestones and shared comments | Yes | Yes |
| Create projects, set deadlines, assign and reassign work | Yes, including to self | No |
| Update progress and submit for review | Any workspace task | Own assigned tasks |
| Request changes, approve or reopen | Yes | No |
| Invite people and manage membership | Yes | No |
| View another person’s private plan or personal analytics | No | No |

Start with one assignee per task and the existing Todo → In Progress → In Review → Done states. A change request returns the task to In Progress with a comment. Managers can complete their own tasks. Track who changed the status and when.

## Navigation and existing components

| Area | First release | Existing foundation |
| --- | --- | --- |
| Today | Unified daily plan, quick add and private scheduling | DailyTasksView, HabitRoutineSection |
| My Work | Assigned to me, assigned by me, due soon and awaiting review | MyTasksView, TaskDetailPanel |
| Personal | Private tasks, appointments, daily habits, morning and evening routines, focus timer | DailyTasksView, PomodoroView |
| Projects | Product backlog, release milestones, Kanban board, subtasks and shared discussion | KanbanBoard, TaskForm, ProjectForm |
| Team | Real members, invites, roles and open assignments | TeamView, Sidebar |
| Overview | Milestone progress, overdue work and review queue from shared tasks only | DashboardView |

Use Today as the landing page and retain the board as a first-class destination. On mobile, prioritize Today, My Work, Projects and Personal. Keep Team and Overview accessible from the workspace menu.

## Implementation order

### 1 · Accounts, workspaces and private data

- [ ] Keep Next.js and TypeScript. Use a shared database and authentication from the first milestone. Supabase Auth and Postgres with row-level security are the proposed starting point.
- [ ] Replace name-only assignees with account IDs and replace demo teammates with invitations, acceptance and workspace membership. Support a personal account before joining any workspace.
- [ ] Separate personal records keyed by owner from shared records keyed by workspace. Enforce membership, role and permitted field changes on the server and in database policies. Clear account-specific caches at sign-out.
- [ ] Introduce storage adapters behind BoardContext. Preserve the original routineTrackBoard snapshot and offer export. Preview local imports, exclude demo data by default and require an explicit project destination before sharing anything. Never infer account identity from a display name.

**Exit check** — A manager invites one member. Each saves a private task and signs back in. Both see the same team roster and only their own private tasks. A third account outside the workspace has no project access.

### 2 · Deliver one complete assignment

- [ ] Create a project, milestone and backlog. Assign a task with priority, subtasks and a deadline. Show an in-app assignment notification.
- [ ] Connect the board, My Work and detail panel to one shared task record. Save comments and status history. Notify the manager when work needs review and the member when changes are requested.
- [ ] Handle reassignment, stale edits and removal. On reassignment, remove the old personal schedule link and notify the new assignee. On membership removal, revoke workspace access and return open assignments to the backlog. Preserve independent personal records.

**Exit check** — Run the checkout example in two separate browser sessions through assignment, revision and approval. Reload both sessions. Confirm one task, one current assignee and consistent history.

### 3 · Bring work and life together in Today

- [ ] Add private plans referencing shared task IDs, with a local date, optional time and personal ordering. Keep the project deadline on the shared task. Do not copy project descriptions into private records.
- [ ] Add personal appointments, quick capture and rescheduling. Make shared status actions visibly distinct from private planning actions.
- [ ] Fix routine completion by storing each step’s checkoff per local date. Derive habit streaks from completion history. Preserve ambiguous legacy checkmarks without inventing dates.
- [ ] Keep focus logs private even when linked to a work task. Persist timer state across navigation and reloads.

**Exit check** — Both users mix personal activities and assigned work on the same day. Move a work session without moving its deadline. Check Monday’s routine and verify Tuesday starts fresh. Confirm the team board contains only work.

### 4 · Pilot with a small team

- [ ] Build the work-only Overview and separate personal weekly review. Keep personal activity out of team search, notifications, reports and exports.
- [ ] Add automated tests for role permissions, account switching, removal, migration, dates and the two-user workflow. Run lint, type checks, tests and a production build. Verify keyboard and mobile use.
- [ ] Run a one-week pilot with a manager and two contributors. Ask each person to predict who can see an item before saving it. Record missed assignments, duplicate updates and confusing visibility labels.

**Release criteria** — The team can assign, review and finish real work without duplicate entry. Everyone can plan personal activities independently. No private item or aggregate appears in another account. A departing member retains their personal planner.

## First engineering tickets

1. Define accounts, workspaces, memberships, invitations, projects, work tasks and personal tasks. Add a repeatable two-user test fixture and permission tests.
2. Implement sign-in, workspace creation and invite acceptance. Replace the static Team roster.
3. Connect one task from the manager’s assignment form to the member’s My Work list and back to the board through a status update.
4. Display that assignment beside a private appointment in Today for each user. Verify visibility before expanding the dashboard.

Defer advanced product roadmaps, dependencies, external calendars, chat, AI scheduling and time tracking for managers until the pilot shows which problems remain.
