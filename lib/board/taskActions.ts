import type { Dispatch, SetStateAction } from "react";
import type { BoardData, Status, Task, Project, SubTask } from "@/types";
export function taskActions(
  setBoardData: Dispatch<SetStateAction<BoardData>>,
  boardData: BoardData,
) {
  const addTask = (
    taskData: Omit<Task, "id" | "status" | "projectId">,
    columnId: Status,
  ) => {
    const newId = `T-${crypto.randomUUID()}`;
    const newTask: Task = {
      ...taskData,
      id: newId,
      status: columnId,
      projectId: boardData.activeProjectId,
      subTasks: taskData.subTasks || [],
      completedAt: columnId === "Done" ? new Date().toISOString() : undefined,
    };

    setBoardData((prev) => {
      const col = prev.columns[columnId];
      return {
        ...prev,
        tasks: { ...prev.tasks, [newId]: newTask },
        columns: {
          ...prev.columns,
          [columnId]: { ...col, taskIds: [...col.taskIds, newId] },
        },
      };
    });
  };

  const updateTask = (taskId: string, updates: Partial<Task>) => {
    setBoardData((prev) => {
      const task = prev.tasks[taskId];
      if (!task) return prev;

      const newStatus = updates.status;
      let newColumns = prev.columns;
      const finalUpdates = { ...updates };

      // If status changed, we need to move the task between columns
      if (newStatus && newStatus !== task.status) {
        const oldCol = prev.columns[task.status];
        const newCol = prev.columns[newStatus];

        // Handle completedAt
        if (newStatus === "Done") {
          finalUpdates.completedAt = new Date().toISOString();
        } else {
          finalUpdates.completedAt = undefined;
        }

        newColumns = {
          ...prev.columns,
          [task.status]: {
            ...oldCol,
            taskIds: oldCol.taskIds.filter((id) => id !== taskId),
          },
          [newStatus]: { ...newCol, taskIds: [...newCol.taskIds, taskId] },
        };
      }

      return {
        ...prev,
        tasks: {
          ...prev.tasks,
          [taskId]: { ...task, ...finalUpdates },
        },
        columns: newColumns,
      };
    });
  };

  const toggleSubTask = (taskId: string, subTaskId: string) => {
    setBoardData((prev) => {
      const task = prev.tasks[taskId];
      if (!task || !task.subTasks) return prev;

      const updatedSubTasks = task.subTasks.map((st) =>
        st.id === subTaskId ? { ...st, completed: !st.completed } : st,
      );

      // Auto-complete logic
      const allDone = updatedSubTasks.every((st) => st.completed);
      const newStatus = allDone
        ? "Done"
        : task.status === "Done"
          ? "Todo"
          : task.status;

      const updates: Partial<Task> = {
        subTasks: updatedSubTasks,
        status: newStatus,
        completedAt:
          newStatus === "Done" && task.status !== "Done"
            ? new Date().toISOString()
            : newStatus !== "Done"
              ? undefined
              : task.completedAt,
      };

      let newColumns = prev.columns;
      if (newStatus !== task.status) {
        const oldCol = prev.columns[task.status];
        const newCol = prev.columns[newStatus];
        newColumns = {
          ...prev.columns,
          [task.status]: {
            ...oldCol,
            taskIds: oldCol.taskIds.filter((id) => id !== taskId),
          },
          [newStatus]: { ...newCol, taskIds: [...newCol.taskIds, taskId] },
        };
      }

      return {
        ...prev,
        tasks: {
          ...prev.tasks,
          [taskId]: { ...task, ...updates },
        },
        columns: newColumns,
      };
    });
  };

  const addSubTask = (taskId: string, title: string) => {
    setBoardData((prev) => {
      const task = prev.tasks[taskId];
      if (!task) return prev;
      const newSubTask: SubTask = {
        id: `st-${crypto.randomUUID()}`,
        title,
        completed: false,
      };
      return {
        ...prev,
        tasks: {
          ...prev.tasks,
          [taskId]: {
            ...task,
            subTasks: [...(task.subTasks || []), newSubTask],
          },
        },
      };
    });
  };

  const removeSubTask = (taskId: string, subTaskId: string) => {
    setBoardData((prev) => {
      const task = prev.tasks[taskId];
      if (!task || !task.subTasks) return prev;
      return {
        ...prev,
        tasks: {
          ...prev.tasks,
          [taskId]: {
            ...task,
            subTasks: task.subTasks.filter((st) => st.id !== subTaskId),
          },
        },
      };
    });
  };

  const deleteTask = (taskId: string) => {
    setBoardData((prev) => {
      const task = prev.tasks[taskId];
      if (!task) return prev;

      const newTasks = { ...prev.tasks };
      delete newTasks[taskId];
      const blocks = { ...prev.blocks };
      delete blocks["personal:" + taskId];

      const col = prev.columns[task.status];
      return {
        ...prev,
        tasks: newTasks,
        blocks,
        columns: {
          ...prev.columns,
          [task.status]: {
            ...col,
            taskIds: col.taskIds.filter((id) => id !== taskId),
          },
        },
      };
    });
  };

  const setActiveProjectId = (projectId: string) => {
    setBoardData((prev) => ({ ...prev, activeProjectId: projectId }));
  };

  const addProject = (projectData: Omit<Project, "id">) => {
    const newId = `p-${crypto.randomUUID()}`;
    const newProject: Project = { ...projectData, id: newId };

    setBoardData((prev) => ({
      ...prev,
      projects: [...prev.projects, newProject],
      activeProjectId: newId,
    }));
  };

  return {
    addTask,
    updateTask,
    deleteTask,
    toggleSubTask,
    removeSubTask,
    addSubTask,
    setActiveProjectId,
    addProject,
  };
}
