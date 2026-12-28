"use client";

import * as React from "react";
import { BoardData, Status, Task, Project, FocusSession, Habit } from "@/types";

import { taskActions } from "@/lib/board/taskActions";
import { activityActions } from "@/lib/board/activityActions";
import { usePrivateBoard } from "./usePrivateBoard";
interface BoardContextProps {
  saving: boolean;
  name: string;
  boardData: BoardData;
  setBoardData: React.Dispatch<React.SetStateAction<BoardData>>;
  addTask: (
    task: Omit<Task, "id" | "status" | "projectId">,
    columnId: Status,
  ) => void;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  toggleSubTask: (taskId: string, subTaskId: string) => void;
  removeSubTask: (taskId: string, subTaskId: string) => void;
  addSubTask: (taskId: string, title: string) => void;
  deleteTask: (taskId: string) => void;
  setActiveProjectId: (projectId: string) => void;
  addProject: (project: Omit<Project, "id">) => void;
  addHabit: (
    habit: Omit<
      Habit,
      "id" | "completedDates" | "streak" | "longestStreak" | "createdAt"
    >,
  ) => void;
  addDailyTask: (
    task: Omit<Task, "id" | "status" | "projectId">,
    date: string,
  ) => void;
  toggleDailyTask: (taskId: string) => void;
  toggleHabit: (habitId: string, date: string) => void;
  toggleRoutineTask: (type: "morning" | "night", taskId: string) => void;
  addRoutineTask: (type: "morning" | "night", title: string) => void;
  addFocusSession: (session: Omit<FocusSession, "id" | "date">) => void;
}

const BoardContext = React.createContext<BoardContextProps | undefined>(
  undefined,
);

export function BoardProvider({
  children,
  name,
  owner,
  initial,
  revision,
}: {
  children: React.ReactNode;
  name: string;
  owner: string;
  initial: BoardData;
  revision: number;
}) {
  const { boardData, setBoardData, dirty, failure, retry } = usePrivateBoard(
    owner,
    initial,
    revision,
  );
  // Auto-cleanup "Done" tasks from columns after 48 hours
  React.useEffect(() => {
    const cleanup = () => {
      const now = new Date().getTime();
      const fortyEightHoursInMs = 48 * 60 * 60 * 1000;

      setBoardData((prev) => {
        let hasChanges = false;
        const newColumns = { ...prev.columns };
        const doneCol = newColumns["Done"];

        if (!doneCol) return prev;

        const updatedDoneTaskIds = doneCol.taskIds.filter((taskId) => {
          const task = prev.tasks[taskId];
          if (task && task.status === "Done" && task.completedAt) {
            const completedTime = new Date(task.completedAt).getTime();
            if (now - completedTime > fortyEightHoursInMs) {
              hasChanges = true;
              return false; // Remove from column
            }
          }
          return true;
        });

        if (!hasChanges) return prev;

        return {
          ...prev,
          columns: {
            ...prev.columns,
            Done: { ...doneCol, taskIds: updatedDoneTaskIds },
          },
        };
      });
    };

    // Run once on mount and then every hour
    cleanup();
    const interval = setInterval(cleanup, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [setBoardData]);

  return (
    <BoardContext.Provider
      value={{
        boardData,
        setBoardData,
        name,
        saving: dirty,
        ...taskActions(setBoardData, boardData),
        ...activityActions(setBoardData),
      }}
    >
      {failure ? (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 z-[100] bg-surface p-4 shadow-xl"
        >
          {failure}{" "}
          <button onClick={retry} className="text-primary">
            Retry
          </button>{" "}
          <a
            className="text-primary"
            download="routine-edits.json"
            href={
              "data:application/json;charset=utf-8," +
              encodeURIComponent(JSON.stringify(boardData))
            }
          >
            Download edits
          </a>
        </div>
      ) : (
        dirty && (
          <span
            role="status"
            className="fixed bottom-4 right-4 z-50 bg-surface p-2"
          >
            Saving…
          </span>
        )
      )}
      {children}
    </BoardContext.Provider>
  );
}
export function useBoard() {
  const context = React.useContext(BoardContext);
  if (context === undefined) {
    throw new Error("useBoard must be used within a BoardProvider");
  }
  return context;
}
