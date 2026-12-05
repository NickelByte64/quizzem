import { type TaskDoc, type TaskInput, type TaskListItem, errorMessage, taskInputSchema } from "@quizzem/shared";
import { useState, type JSX } from "react";
import { api } from "@/core/api/api";
import { useApi } from "@/core/api/use-api";
import { Button } from "@/core/ui/button";
import { TextInput } from "@/core/ui/fields";
import { HostPage } from "@/core/ui/host-page";
import { blankTask } from "./model";
import { TaskFields } from "./task-fields";

const TIMER_LABELS = { none: "No timer", stopwatch: "Stopwatch", countdown: "Countdown" };

/** `/host/tasks`: the library of physical tasks. Editing one changes every show that uses it. */
export function TasksView(): JSX.Element {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState<TaskInput>();
  const { data, error, reload, run } = useApi<TaskListItem[]>(`/tasks?q=${encodeURIComponent(q)}`);

  return (
    <HostPage title="Physical tasks" error={error} onPin={reload}>
      <TextInput value={q} onChange={setQ} placeholder="Search tasks" />
      {draft ? (
        <TaskEditor
          initial={draft}
          onSave={async (task) => {
            await api("POST", "/tasks", task);
            setDraft(undefined);
            reload();
          }}
          onCancel={() => setDraft(undefined)}
        />
      ) : (
        <Button className="self-start" onClick={() => setDraft(blankTask())}>
          New task
        </Button>
      )}

      {!data && !error && <p className="opacity-60">Loading…</p>}
      {data?.length === 0 && <p className="opacity-60">No tasks yet. Physical games you add in the show editor land here too.</p>}
      {data?.map((item) =>
        editing === item.id ? (
          <ExistingTask
            key={item.id}
            id={item.id}
            onDone={() => {
              setEditing(undefined);
              reload();
            }}
          />
        ) : (
          <div key={item.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
            <button type="button" className="flex flex-1 flex-col text-left" onClick={() => setEditing(item.id)}>
              <span className="font-semibold">{item.title}</span>
              <span className="text-xs opacity-60">{TIMER_LABELS[item.timer]}</span>
            </button>
            <Button size="sm" variant="outline" onClick={() => setEditing(item.id)}>
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => void run(() => api("POST", `/tasks/${item.id}/duplicate`))}>
              Duplicate
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                confirm(`Remove "${item.title}" from the library? Shows that use it keep it.`) && void run(() => api("DELETE", `/tasks/${item.id}`))
              }
            >
              Delete
            </Button>
          </div>
        ),
      )}
    </HostPage>
  );
}

function ExistingTask({ id, onDone }: { id: string; onDone: () => void }) {
  const { data, error } = useApi<TaskDoc>(`/tasks/${id}`);
  if (error) return <p className="text-destructive">{error.message}</p>;
  if (!data) return <p className="opacity-60">Loading…</p>;
  const { updatedAt: _updatedAt, ...task } = data;
  return (
    <TaskEditor
      initial={task}
      onSave={async (next) => {
        await api("PUT", `/tasks/${id}`, next);
        onDone();
      }}
      onCancel={onDone}
    />
  );
}

/** Checked with the same schema as the server before saving. */
function TaskEditor(props: { initial: TaskInput; onSave: (t: TaskInput) => Promise<void>; onCancel: () => void }) {
  const [task, setTask] = useState(props.initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save() {
    const checked = taskInputSchema.safeParse(task);
    if (!checked.success) return setError(errorMessage(checked.error));
    setBusy(true);
    try {
      await props.onSave(task);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border-2 border-primary/40 p-3">
      <TaskFields task={task} onChange={setTask} />
      {error && <p className="text-sm whitespace-pre-line text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={() => void save()} disabled={busy}>
          Save
        </Button>
        <Button variant="ghost" onClick={props.onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
