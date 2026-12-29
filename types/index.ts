export type Priority = "Low" | "Medium" | "High" | "Urgent";
export type Status = "Todo" | "In Progress" | "In Review" | "Done";

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
  priority?: Priority;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: Status;
  priority: Priority;
  projectId: string;
  dailyDate?: string;
  appointment?: boolean;
  assignee?: {
    name: string;
    avatar?: string;
  };
  dueDate?: string;
  subTasks?: SubTask[];
  completedAt?: string; // ISO date string
}

export interface Column {
  id: Status;
  title: string;
  taskIds: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  email: string;
  avatar?: string;
  bio?: string;
}

export interface Habit {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  color: string;
  frequency: "daily" | "weekly";
  completedDates: string[]; // ISO dates (YYYY-MM-DD)
  streak: number;
  longestStreak: number;
  archivedOn?: string;
  createdAt: string;
}

export interface RoutineTask {
  completedDates?: string[];
  starts?: string;
  archivedOn?: string;
  id: string;
  title: string;
  completed: boolean;
}

export interface Routine {
  id: string;
  type: "morning" | "night";
  tasks: RoutineTask[];
}

export interface FocusSession {
  itemKey?: string;
  localDay?: string;
  id: string;
  duration: number; // minutes
  date: string;
  type: "focus" | "break";
}

export interface Block {
  date: string;
  time?: string;
  minutes: number;
  pinned?: boolean;
}

export interface Series {
  id: string;
  title: string;
  starts: string;
  until?: string;
  frequency: "Daily" | "Weekdays" | "Weekly";
  time?: string;
  minutes: number;
  appointment: boolean;
  completedDates: string[];
}

export interface Timer {
  id: string;
  type: "focus" | "break";
  seconds: number;
  remaining: number;
  end?: number;
  itemKey?: string;
}

export interface BoardData {
  blocks?: Record<string, Block>;
  series?: Series[];
  reviews?: Record<string, string>;
  timer?: Timer;
  tasks: Record<string, Task>;
  columns: Record<Status, Column>;
  columnOrder: Status[];
  team: TeamMember[];
  projects: Project[];
  activeProjectId: string;
  habits: Habit[];
  routines: { morning: Routine; night: Routine };
  focusSessions: FocusSession[];
}
