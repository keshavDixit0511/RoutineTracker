import type { Dispatch, SetStateAction } from "react";
import type {
  BoardData,
  Task,
  RoutineTask,
  FocusSession,
  Habit,
} from "@/types";
export function activityActions(
  setBoardData: Dispatch<SetStateAction<BoardData>>,
) {
  const addHabit = (
    habitData: Omit<
      Habit,
      "id" | "completedDates" | "streak" | "longestStreak" | "createdAt"
    >,
  ) => {
    const newId = `h-${crypto.randomUUID()}`;
    const newHabit: Habit = {
      ...habitData,
      id: newId,
      completedDates: [],
      streak: 0,
      longestStreak: 0,
      createdAt: new Date().toISOString(),
    };
    setBoardData((prev) => ({
      ...prev,
      habits: [...prev.habits, newHabit],
    }));
  };

  const addDailyTask = (
    taskData: Omit<Task, "id" | "status" | "projectId">,
    date: string,
  ) => {
    const newId = `DT-${crypto.randomUUID()}`;
    const newTask: Task = {
      ...taskData,
      id: newId,
      status: "Todo",
      projectId: "daily", // Special project ID for daily tasks
      dailyDate: date,
      completedAt: undefined,
    };

    setBoardData((prev) => ({
      ...prev,
      tasks: { ...prev.tasks, [newId]: newTask },
    }));
  };

  const toggleDailyTask = (taskId: string) => {
    setBoardData((prev) => {
      const task = prev.tasks[taskId];
      if (!task) return prev;
      const newStatus = task.status === "Done" ? "Todo" : "Done";
      return {
        ...prev,
        tasks: {
          ...prev.tasks,
          [taskId]: {
            ...task,
            status: newStatus,
            completedAt:
              newStatus === "Done" ? new Date().toISOString() : undefined,
          },
        },
      };
    });
  };

  const toggleHabit = (habitId: string, date: string) => {
    setBoardData((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const isCompleted = h.completedDates.includes(date);
        const newDates = isCompleted
          ? h.completedDates.filter((d) => d !== date)
          : [...h.completedDates, date];
        return { ...h, completedDates: newDates };
      }),
    }));
  };

  const toggleRoutineTask = (type: "morning" | "night", taskId: string) => {
    setBoardData((prev) => ({
      ...prev,
      routines: {
        ...prev.routines,
        [type]: {
          ...prev.routines[type],
          tasks: prev.routines[type].tasks.map((t) => {
            if (t.id === taskId) {
              return { ...t, completed: !t.completed };
            }
            return t;
          }),
        },
      },
    }));
  };

  const addRoutineTask = (type: "morning" | "night", title: string) => {
    const newTask: RoutineTask = {
      id: `rt-${crypto.randomUUID()}`,
      title,
      completed: false,
    };
    setBoardData((prev) => ({
      ...prev,
      routines: {
        ...prev.routines,
        [type]: {
          ...prev.routines[type],
          tasks: [...prev.routines[type].tasks, newTask],
        },
      },
    }));
  };

  const addFocusSession = (session: Omit<FocusSession, "id" | "date">) => {
    const newSession: FocusSession = {
      ...session,
      id: `fs-${Date.now()}`,
      date: new Date().toISOString(),
    };
    setBoardData((prev) => ({
      ...prev,
      focusSessions: [...prev.focusSessions, newSession],
    }));
  };

  return {
    addHabit,
    addDailyTask,
    toggleDailyTask,
    toggleHabit,
    toggleRoutineTask,
    addRoutineTask,
    addFocusSession,
  };
}
