import {
  LEVELS,
  QUESTION_TYPES,
  type QuestionBody,
  type QuestionDoc,
  type QuestionListItem,
  type QuestionType,
  errorMessage,
  questionInputSchema,
} from "@quizzem/shared";
import { useState, type JSX } from "react";
import { api } from "@/core/api/api";
import { useApi } from "@/core/api/use-api";
import { Button } from "@/core/ui/button";
import { Select, TextInput } from "@/core/ui/fields";
import { HostPage } from "@/core/ui/host-page";
import { categoryLabel, levelLabel, useCategories } from "@/features/categories/use-categories";
import { QUESTION_LABELS, blankQuestion } from "./model";
import { QuestionFields } from "./question-fields";

type Filter = QuestionType | "all";
const FILTERS: [Filter, string][] = [["all", "All types"], ...QUESTION_TYPES.map((t): [Filter, string] => [t, QUESTION_LABELS[t]])];

/** `/host/questions`: the question bank. Questions used in shows can be edited here: every show using one sees the change. */
export function QuestionsView(): JSX.Element {
  const [q, setQ] = useState("");
  const [type, setType] = useState<Filter>("all");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const categories = useCategories();
  const byId = new Map(categories?.map((c) => [c.id, c]));
  const [newType, setNewType] = useState<QuestionType>("buzzer");
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState<{ type: QuestionType; body: QuestionBody }>();
  const { data, error, reload, run } = useApi<QuestionListItem[]>(
    `/questions?q=${encodeURIComponent(q)}${type === "all" ? "" : `&type=${type}`}${category ? `&category=${category}` : ""}${level ? `&level=${level}` : ""}`,
  );

  return (
    <HostPage title="Question bank" error={error} onPin={reload}>
      <div className="flex flex-wrap gap-2">
        <TextInput value={q} onChange={setQ} placeholder="Search questions and answers" className="flex-1" />
        <Select value={type} onChange={setType} options={FILTERS} className="w-44" />
        <Select
          value={category}
          onChange={setCategory}
          options={[["", "All categories"], ["none", "No category"], ...(categories ?? []).map((c): [string, string] => [c.id, categoryLabel(c)])]}
          className="w-48"
        />
        <Select
          value={level}
          onChange={setLevel}
          options={[["", "All levels"], ...LEVELS.map((l): [string, string] => [String(l), levelLabel(l)])]}
          className="w-32"
        />
      </div>

      {draft ? (
        <QuestionEditor
          type={draft.type}
          initial={draft.body}
          onSave={async (body) => {
            await api("POST", "/questions", { ...body, type: draft.type });
            setDraft(undefined);
            reload();
          }}
          onCancel={() => setDraft(undefined)}
        />
      ) : (
        <div className="flex gap-2">
          <Select value={newType} onChange={setNewType} options={QUESTION_TYPES.map((t) => [t, QUESTION_LABELS[t]])} className="w-44" />
          <Button onClick={() => setDraft({ type: newType, body: blankQuestion(newType) })}>New question</Button>
        </div>
      )}

      {!data && !error && <p className="opacity-60">Loading…</p>}
      {data?.length === 0 && <p className="opacity-60">No questions yet. Questions you add in the show editor land here too.</p>}
      {data?.map((item) =>
        editing === item.id ? (
          <ExistingQuestion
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
              <span className="font-semibold">{item.prompt || "(media only)"}</span>
              <span className="text-xs opacity-60">
                {QUESTION_LABELS[item.type]} · {item.categoryId ? categoryLabel(byId.get(item.categoryId), "(deleted category)") : "No category"} ·{" "}
                {levelLabel(item.level)}
                {item.hasMedia && " · media"}
              </span>
            </button>
            <Button size="sm" variant="outline" onClick={() => setEditing(item.id)}>
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => void run(() => api("POST", `/questions/${item.id}/duplicate`))}>
              Duplicate
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                confirm("Remove this question from the bank? Shows that use it keep it.") && void run(() => api("DELETE", `/questions/${item.id}`))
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

function ExistingQuestion({ id, onDone }: { id: string; onDone: () => void }) {
  const { data, error } = useApi<QuestionDoc>(`/questions/${id}`);
  if (error) return <p className="text-destructive">{error.message}</p>;
  if (!data) return <p className="opacity-60">Loading…</p>;
  const { type, updatedAt: _updatedAt, ...body } = data;
  return (
    <QuestionEditor
      type={type}
      initial={body as QuestionBody}
      onSave={async (next) => {
        await api("PUT", `/questions/${id}`, { ...next, type });
        onDone();
      }}
      onCancel={onDone}
    />
  );
}

/** Checked with the same schema as the server before saving. */
function QuestionEditor(props: { type: QuestionType; initial: QuestionBody; onSave: (q: QuestionBody) => Promise<void>; onCancel: () => void }) {
  const [body, setBody] = useState(props.initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save() {
    const checked = questionInputSchema.safeParse({ ...body, type: props.type });
    if (!checked.success) return setError(errorMessage(checked.error));
    setBusy(true);
    try {
      await props.onSave(body);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border-2 border-primary/40 p-3">
      <span className="text-xs font-semibold tracking-widest uppercase opacity-60">{QUESTION_LABELS[props.type]}</span>
      <QuestionFields type={props.type} value={body} onChange={setBody} />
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
