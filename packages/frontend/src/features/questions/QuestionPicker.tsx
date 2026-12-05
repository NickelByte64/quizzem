import type { QuestionBody, QuestionDoc, QuestionListItem, QuestionType } from "@quizzem/shared";
import { useState } from "react";
import { api } from "@/core/api/api";
import { useApi } from "@/core/api/use-api";
import { Button } from "@/core/ui/button";
import { TextInput } from "@/core/ui/fields";

/** "+ From bank": search the question bank for questions of `type` and add one (same question, shared with other games). */
export function QuestionPicker<T extends QuestionType>(props: { type: T; used: string[]; onPick: (q: QuestionBody<T>) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        + From bank
      </Button>
    );
  }
  return <PickerPanel {...props} onClose={() => setOpen(false)} />;
}

function PickerPanel<T extends QuestionType>(props: { type: T; used: string[]; onPick: (q: QuestionBody<T>) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const { data, error } = useApi<QuestionListItem[]>(`/questions?type=${props.type}&q=${encodeURIComponent(q)}`);
  const available = data?.filter((item) => !props.used.includes(item.id));

  async function pick(id: string) {
    const { type: _type, updatedAt: _updatedAt, ...body } = await api<QuestionDoc>("GET", `/questions/${id}`);
    props.onPick(body as unknown as QuestionBody<T>);
  }

  return (
    <div className="flex w-full flex-col gap-2 rounded border p-2">
      <div className="flex gap-2">
        <TextInput value={q} onChange={setQ} placeholder="Search the question bank" />
        <Button size="sm" variant="ghost" onClick={props.onClose}>
          Close
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {available?.length === 0 && <p className="text-sm opacity-60">No other questions of this type.</p>}
      <ul className="flex max-h-60 flex-col overflow-y-auto">
        {available?.map((item) => (
          <li key={item.id}>
            <button type="button" className="w-full truncate rounded px-2 py-1 text-left text-sm hover:bg-muted" onClick={() => void pick(item.id)}>
              {item.prompt || "(media only)"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
