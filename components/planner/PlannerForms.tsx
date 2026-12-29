import { useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { useBoard } from "@/context/BoardContext";
import type { Series, Task, Block } from "@/types";
import { shift, type Entry } from "@/lib/planner/day";
import { Button } from "@/components/ui/Button";

function TimeFields({
  block,
  required = false,
}: {
  block?: Block;
  required?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label>
        Start time
        <input
          className="account-input"
          type="time"
          required={required}
          name="time"
          defaultValue={block?.time}
        />
      </label>
      <label>
        Minutes
        <input
          className="account-input"
          name="minutes"
          type="number"
          min="1"
          max="1440"
          defaultValue={block?.minutes ?? 30}
          required
        />
      </label>
    </div>
  );
}
const readBlock = (f: FormData, date: string): Block => ({
  date,
  time: String(f.get("time") ?? "") || undefined,
  minutes: Number(f.get("minutes") ?? 30),
});

export function QuickAdd({
  day,
  created,
}: {
  day: string;
  created: () => void;
}) {
  const { setBoardData } = useBoard();
  const [details, setDetails] = useState(false);
  const [appointment, setAppointment] = useState(false);
  return (
    <form
      className="rounded-xl border border-border bg-surface px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        const title = String(f.get("title")).trim();
        if (!title) return;
        const id = crypto.randomUUID();
        const block = readBlock(f, day);
        const frequency = f.get("repeat");
        const meeting = details && appointment;
        setBoardData((b) => {
          if (
            frequency === "Daily" ||
            frequency === "Weekdays" ||
            frequency === "Weekly"
          ) {
            const series: Series = {
              id,
              title,
              starts: day,
              appointment: meeting,
              frequency,
              time: block.time,
              minutes: block.minutes,
              completedDates: [],
            };
            return { ...b, series: [...(b.series ?? []), series] };
          }
          const task: Task = {
            id,
            title,
            dailyDate: day,
            appointment: meeting,
            status: "Todo",
            priority: "Medium",
            projectId: "daily",
          };
          return {
            ...b,
            tasks: { ...b.tasks, [id]: task },
            blocks: { ...b.blocks, ["personal:" + id]: block },
          };
        });
        form.reset();
        setDetails(false);
        setAppointment(false);
        created();
      }}
    >
      <div className="flex items-center gap-2">
        <Plus size={19} className="text-primary" />
        <input
          className="min-w-0 grow py-2 outline-none placeholder:text-text-muted"
          name="title"
          required
          maxLength={160}
          aria-label="New personal activity"
          placeholder="Add a personal activity…"
        />
        <button
          type="button"
          className="p-2 text-text-muted"
          aria-expanded={details}
          aria-label="Time and repeat options"
          title="Time and repeat options"
          onClick={() => setDetails(!details)}
        >
          <SlidersHorizontal size={17} />
        </button>
        <Button size="sm">Add</Button>
      </div>
      {details && (
        <div className="grid gap-4 py-3 text-xs text-text-muted sm:grid-cols-2">
          <label>
            Activity type
            <select
              className="account-input"
              value={appointment ? "Appointment" : "Task"}
              onChange={(e) => setAppointment(e.target.value === "Appointment")}
            >
              <option>Task</option>
              <option>Appointment</option>
            </select>
          </label>
          <label>
            Repeat
            <select className="account-input" name="repeat">
              {["Once", "Daily", "Weekdays", "Weekly"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <TimeFields required={appointment} />
          </div>
        </div>
      )}
    </form>
  );
}

export function PlanForm({
  entry,
  day,
  save,
  close,
}: {
  entry: Entry;
  day: string;
  save: (block: Block) => void;
  close: () => void;
}) {
  const { setBoardData, deleteTask, updateTask } = useBoard();
  return (
    <form
      className="space-y-5 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const date = String(f.get("day"));
        if (entry.task && f.get("title"))
          updateTask(entry.task, {
            title: String(f.get("title")).trim() || entry.title,
          });
        save(readBlock(f, date));
        close();
      }}
    >
      {entry.task ? (
        <label className="block">
          Title
          <input
            className="account-input"
            name="title"
            maxLength={160}
            required
            defaultValue={entry.title}
          />
        </label>
      ) : (
        <h3 className="break-words text-lg font-semibold">{entry.title}</h3>
      )}
      <p className="text-text-muted">
        {entry.work
          ? "Only you see this time block. The shared deadline stays the same."
          : entry.series
            ? "Changes apply to this occurrence only."
            : "Only you can see this activity."}
      </p>
      <label className="block">
        Planned date
        <input
          className="account-input"
          required
          type="date"
          name="day"
          defaultValue={day}
        />
      </label>
      <TimeFields block={entry.block} required={entry.appointment} />
      <div className="flex flex-wrap gap-3">
        <Button>Save plan</Button>
        {entry.block && (entry.work || entry.project) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setBoardData((board) => {
                const blocks = { ...board.blocks };
                delete blocks[entry.key];
                if (!entry.task) return { ...board, blocks };
                const task = board.tasks[entry.task];
                return {
                  ...board,
                  blocks,
                  tasks: {
                    ...board.tasks,
                    [task.id]: { ...task, dailyDate: undefined },
                  },
                };
              });
              close();
            }}
          >
            Clear time block
          </Button>
        )}
        {entry.task && !entry.project && (
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              if (confirm("Delete this personal activity?")) {
                deleteTask(entry.task!);
                close();
              }
            }}
          >
            Delete
          </Button>
        )}
        {entry.series && entry.occurrence && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              if (!confirm("Stop this series from this occurrence onward?"))
                return;
              setBoardData((b) => ({
                ...b,
                series: b.series?.map((s) =>
                  s.id === entry.series?.id
                    ? { ...s, until: shift(entry.occurrence!, -1) }
                    : s,
                ),
              }));
              close();
            }}
          >
            End series here
          </Button>
        )}
      </div>
    </form>
  );
}

export function Review({
  day,
  items,
  move,
  close,
}: {
  day: string;
  items: Entry[];
  move: (entry: Entry, day: string) => void;
  close: () => void;
}) {
  const { boardData, setBoardData } = useBoard();
  return (
    <div className="space-y-5 text-sm">
      <p className="text-text-muted">
        {items.filter((t) => t.done).length} of {items.length} finished. Move
        unfinished activities or leave them in place.
      </p>
      {items
        .filter((t) => !t.done)
        .map((t) => (
          <div key={t.key} className="flex items-center justify-between gap-2">
            <span className="min-w-0 break-words">{t.title}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => move(t, shift(day, 1))}
            >
              Next day
            </Button>
          </div>
        ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const note = String(new FormData(e.currentTarget).get("note"));
          setBoardData((b) => ({
            ...b,
            reviews: { ...b.reviews, [day]: note },
          }));
          close();
        }}
        className="space-y-4"
      >
        <label>
          Private reflection
          <textarea
            name="note"
            rows={5}
            className="account-input h-auto min-h-28 py-3"
            placeholder="What worked today? What would you change?"
            defaultValue={boardData.reviews?.[day]}
            maxLength={2000}
          />
        </label>
        <Button>Save review</Button>
      </form>
    </div>
  );
}
