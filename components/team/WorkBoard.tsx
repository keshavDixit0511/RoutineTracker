import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { TaskCard } from "@/components/board/TaskCard";
import { stages, type Stage, type View, type WorkTask } from "@/lib/work/model";
import { cn } from "@/lib/utils";

type Props = {
  data: View;
  tasks: WorkTask[];
  open: (task: WorkTask) => void;
  move: (task: WorkTask, status: Stage) => void;
  locked: boolean;
};

function card(task: WorkTask, data: View) {
  const person = data.members.find((m) => m.id === task.assignee);
  return {
    id: task.id,
    title: task.title,
    priority: task.priority,
    subTasks: task.steps,
    dueDate: task.due ?? undefined,
    assignee: person,
    projectId: task.project,
    status: task.status,
  };
}

function Lane({
  status,
  tasks,
  data,
  open,
  locked,
}: Omit<Props, "move"> & { status: Stage }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex min-h-64 w-72 shrink-0 flex-col gap-3 rounded-2xl border border-border bg-surface/40 p-3",
        isOver && "border-primary",
      )}
    >
      <h3 className="flex items-center justify-between px-1 py-2 font-semibold">
        {status}
        <span className="rounded-full bg-surface-hover px-2 text-xs text-text-muted">
          {tasks.length}
        </span>
      </h3>
      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={card(task, data)}
            shared
            disabled={locked || !canProgress(data, task)}
            onClick={() => open(task)}
          />
        ))}
      </SortableContext>
      {!tasks.length && (
        <div className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-text-muted">
          No tasks
        </div>
      )}
    </section>
  );
}

export function canProgress(data: View, task: WorkTask) {
  return (
    data.role !== "Member" ||
    (task.assignee === data.me && !["In Review", "Done"].includes(task.status))
  );
}

export function WorkBoard(props: Props) {
  const [active, setActive] = useState<WorkTask>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e) =>
        setActive(props.tasks.find((t) => t.id === e.active.id))
      }
      onDragCancel={() => setActive(undefined)}
      onDragEnd={(e) => {
        const next =
          stages.find((s) => s === e.over?.id) ??
          props.tasks.find((t) => t.id === e.over?.id)?.status;
        if (active && next && next !== active.status) props.move(active, next);
        setActive(undefined);
      }}
    >
      <div className="flex gap-4 overflow-x-auto pb-5 custom-scrollbar">
        {stages.map((status) => (
          <Lane
            key={status}
            {...props}
            status={status}
            tasks={props.tasks.filter((t) => t.status === status)}
          />
        ))}
      </div>
      <DragOverlay>
        {active ? (
          <div className="rounded-xl border border-primary bg-surface p-5">
            {active.title}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
