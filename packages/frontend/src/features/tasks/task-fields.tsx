import type { TaskDoc, TaskInput, TaskListItem, TimerMode } from "@quizzem/shared";
import { useState } from "react";
import { api } from "@/core/api/api";
import { useApi } from "@/core/api/use-api";
import { Button } from "@/core/ui/button";
import { Field, NumberInput, Select, TextArea, TextInput } from "@/core/ui/fields";

const TIMERS: [TimerMode, string][] = [
  ["none", "No timer"],
  ["stopwatch", "Stopwatch"],
  ["countdown", "Countdown"],
];

/** Edits a physical task. Used in the show editor and the task library. */
export function TaskFields({ task, onChange }: { task: TaskInput; onChange: (t: TaskInput) => void }) {
  return (
    <>
      <Field label="Task name (in the library)">
        <TextInput value={task.title} maxLength={100} placeholder="e.g. Stack the cups" onChange={(title) => onChange({ ...task, title })} />
      </Field>
      <Field label="Instructions (shown on the screen)">
        <TextArea value={task.instructions} onChange={(instructions) => onChange({ ...task, instructions })} />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field label="Timer">
          <Select value={task.timer} onChange={(timer) => onChange({ ...task, timer })} options={TIMERS} />
        </Field>
        {task.timer === "countdown" && (
          <Field label="Seconds">
            <NumberInput value={task.seconds} min={1} max={3600} step={1} onChange={(seconds) => onChange({ ...task, seconds })} />
          </Field>
        )}
      </div>
    </>
  );
}

/** "Use a task from the library": the game then shares that task. */
export function TaskPicker({ current, onPick }: { current?: string; onPick: (t: TaskInput) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button size="sm" variant="outline" className="self-start" onClick={() => setOpen(true)}>
        Use a task from the library
      </Button>
    );
  }
  return <TaskList current={current} onPick={onPick} onClose={() => setOpen(false)} />;
}

function TaskList({ current, onPick, onClose }: { current?: string; onPick: (t: TaskInput) => void; onClose: () => void }) {
  const { data, error } = useApi<TaskListItem[]>("/tasks");
  const others = data?.filter((t) => t.id !== current);
  return (
    <div className="flex flex-col gap-1 rounded border p-2">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {others?.length === 0 && <p className="text-sm opacity-60">No other tasks yet.</p>}
      {others?.map((t) => (
        <button
          key={t.id}
          type="button"
          className="truncate rounded px-2 py-1 text-left text-sm hover:bg-muted"
          onClick={async () => {
            const { updatedAt: _updatedAt, ...task } = await api<TaskDoc>("GET", `/tasks/${t.id}`);
            onPick(task);
            onClose();
          }}
        >
          {t.title}
        </button>
      ))}
      <Button size="sm" variant="ghost" className="self-start" onClick={onClose}>
        Close
      </Button>
    </div>
  );
}
