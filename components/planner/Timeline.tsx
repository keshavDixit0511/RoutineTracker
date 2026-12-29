"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  BriefcaseBusiness,
  CalendarClock,
  Check,
  Circle,
  GripVertical,
  Play,
  Star,
  ArrowUpRight,
  LockKeyhole,
} from "lucide-react";
import { useBoard } from "@/context/BoardContext";
import { type Entry, startTimer, toggle } from "@/lib/planner/day";
import { cn } from "@/lib/utils";

type Actions = {
  day: string;
  today: string;
  edit: (entry: Entry) => void;
  pin: (entry: Entry) => void;
};
function Row({
  entry: t,
  day,
  today,
  edit,
  pin,
  drag,
}: { entry: Entry; drag: boolean } & Actions) {
  const { boardData, setBoardData, updateTask } = useBoard();
  const router = useRouter();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: t.key,
    disabled: !drag,
  });
  const planned = t.block?.date === day;
  const pinned = planned && t.block?.pinned;
  const late =
    !t.done &&
    !!((t.due && t.due < today) || (t.block && t.block.date < today));
  const w = t.work;
  function complete() {
    if (t.task) updateTask(t.task, { status: t.done ? "Todo" : "Done" });
    if (t.series && t.occurrence)
      setBoardData((b) => ({
        ...b,
        series: b.series?.map((s) =>
          s.id === t.series?.id
            ? { ...s, completedDates: toggle(s.completedDates, t.occurrence!) }
            : s,
        ),
      }));
  }
  function focus() {
    if (!boardData.timer) {
      const timer = startTimer("focus", 25, t.key);
      setBoardData((b) => ({ ...b, timer }));
    }
    router.push("/pomodoro");
  }
  return (
    <article
      ref={setNodeRef}
      className={cn(
        "flex items-center gap-2 rounded-xl border border-border bg-surface px-2 py-3 sm:gap-3 sm:px-4",
        isDragging && "opacity-40",
        pinned && "border-primary/50",
      )}
    >
      {drag && (
        <button
          {...attributes}
          {...listeners}
          aria-label={"Drag " + t.title}
          className="touch-none cursor-grab text-text-muted"
        >
          <GripVertical size={18} />
        </button>
      )}
      {!drag && (
        <button
          aria-label={"Schedule " + t.title}
          onClick={() => edit(t)}
          className="w-12 shrink-0 text-center text-xs font-medium tabular-nums text-text-muted hover:text-primary"
        >
          {planned && t.block?.time ? (
            <>
              {t.block.time}
              <span className="block text-[10px] font-normal">
                {t.block.minutes} min
              </span>
            </>
          ) : (
            <CalendarClock className="mx-auto" size={16} />
          )}
        </button>
      )}
      {w ? (
        <BriefcaseBusiness size={18} className="shrink-0 text-sky-300" />
      ) : (
        <button
          disabled={day > today}
          aria-label={"Complete " + t.title}
          aria-pressed={t.done}
          className="shrink-0 text-text-muted disabled:opacity-40"
          onClick={complete}
        >
          {t.done ? (
            <Check size={19} className="text-success" />
          ) : (
            <Circle size={18} />
          )}
        </button>
      )}
      <div className="min-w-0 grow">
        <button
          className={cn(
            "block max-w-full break-words text-left font-medium hover:text-primary",
            t.done && "text-text-muted line-through",
          )}
          onClick={() => edit(t)}
        >
          {t.title}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-text-muted">
          {w ? (
            <Link
              className="inline-flex max-w-full items-center gap-1 text-sky-300 hover:underline"
              href={
                "/team?space=" +
                w.space +
                "&project=" +
                w.project +
                "&task=" +
                w.id
              }
            >
              <span className="truncate">
                {w.workspace} / {w.projectName} · {w.status}
              </span>
              <ArrowUpRight size={13} />
            </Link>
          ) : (
            <span className="flex items-center gap-1">
              <LockKeyhole size={11} />
              {t.appointment ? "Appointment" : (t.project ?? "Personal")}
              {t.series ? " · " + t.series.frequency : ""}
            </span>
          )}
          {drag && planned && t.block?.time && (
            <span>
              {t.block.time} · {t.block.minutes} min
            </span>
          )}
          {t.due && (
            <span className={t.due < today && !t.done ? "text-orange-300" : ""}>
              Due {t.due}
            </span>
          )}
          {late && <span className="text-orange-300">Overdue</span>}
          {t.block && !planned && <span>Planned {t.block.date}</span>}
        </div>
      </div>
      <button
        title="Daily priority"
        aria-label={"Prioritize " + t.title}
        aria-pressed={!!pinned}
        className={cn(
          "p-1 text-text-muted hover:text-primary",
          pinned && "text-primary",
        )}
        onClick={() => pin(t)}
      >
        <Star size={16} fill={pinned ? "currentColor" : "none"} />
      </button>
      {!t.done && day === today && (
        <button
          className="rounded-lg bg-surface-hover p-2 text-primary"
          aria-label={"Focus on " + t.title}
          title={
            boardData.timer
              ? "Return to current session"
              : "Start 25-minute focus"
          }
          onClick={focus}
        >
          <Play size={14} />
        </button>
      )}
    </article>
  );
}

function Slot({ hour, children }: { hour: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: hour });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-14 items-start gap-2 border-b border-border py-2",
        isOver && "bg-gold-bg",
      )}
    >
      <span className="w-14 shrink-0 py-2 text-xs tabular-nums text-text-muted">
        {hour}
      </span>
      <div className="min-w-0 grow space-y-1">{children}</div>
    </div>
  );
}

export function Timeline({
  items,
  blocking,
  drop,
  ...actions
}: {
  items: Entry[];
  blocking: boolean;
  drop: (entry: Entry, time: string) => void;
} & Actions) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const [active, setActive] = useState<Entry>();
  const row = (t: Entry) => (
    <Row key={t.key} entry={t} drag={blocking} {...actions} />
  );
  if (!blocking) return <div className="space-y-2">{items.map(row)}</div>;
  const at = (t: Entry) =>
    t.block?.date === actions.day ? t.block.time?.slice(0, 2) : undefined;
  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => setActive(items.find((t) => t.key === e.active.id))}
      onDragCancel={() => setActive(undefined)}
      onDragEnd={({ over }) => {
        if (active && over) drop(active, String(over.id));
        setActive(undefined);
      }}
    >
      <p className="mb-3 text-xs text-text-muted">
        Drag the grip onto an hour or select a title for an exact time.
      </p>
      <div className="max-h-44 overflow-y-auto custom-scrollbar">
        <Slot hour="Anytime">{items.filter((t) => !at(t)).map(row)}</Slot>
      </div>
      <div className="max-h-[48vh] overflow-y-auto custom-scrollbar">
        {Array.from({ length: 24 }, (_, i) => {
          const h = String(i).padStart(2, "0");
          return (
            <Slot key={h} hour={h + ":00"}>
              {items.filter((t) => at(t) === h).map(row)}
            </Slot>
          );
        })}
      </div>
      <DragOverlay>
        {active && (
          <div className="rounded-lg border border-primary bg-surface p-3">
            {active.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
