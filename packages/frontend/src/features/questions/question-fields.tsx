import type {
  BuzzerQuestion,
  ChoiceQuestion,
  EstimateQuestion,
  QuestionBody,
  QuestionType,
  TextQuestion,
} from "@quizzem/shared";
import { Button } from "@/core/ui/button";
import { NumberInput, TextInput } from "@/core/ui/fields";
import { remove, replace } from "@/core/ui/list-ops";
import { MediaField } from "@/features/media/media-field";

/** Edits one question's content. Used in the show editor and the question bank. */
export function QuestionFields<T extends QuestionType>(props: { type: T; value: QuestionBody<T>; onChange: (q: QuestionBody<T>) => void }) {
  const set = props.onChange as (q: QuestionBody) => void;
  switch (props.type) {
    case "buzzer":
      return <BuzzerFields q={props.value as BuzzerQuestion} set={set} />;
    case "choice":
      return <ChoiceFields q={props.value as ChoiceQuestion} set={set} />;
    case "estimate":
      return <EstimateFields q={props.value as EstimateQuestion} set={set} />;
    default:
      return <TextFields q={props.value as TextQuestion} set={set} />;
  }
}

function Prompt<Q extends QuestionBody>({ q, set }: { q: Q; set: (q: Q) => void }) {
  return (
    <>
      <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question" maxLength={1000} />
      <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
    </>
  );
}

function BuzzerFields({ q, set }: { q: BuzzerQuestion; set: (q: BuzzerQuestion) => void }) {
  return (
    <>
      <Prompt q={q} set={set} />
      <TextInput value={q.answer} onChange={(answer) => set({ ...q, answer })} placeholder="Answer (shown to the host)" />
    </>
  );
}

function ChoiceFields({ q, set }: { q: ChoiceQuestion; set: (q: ChoiceQuestion) => void }) {
  return (
    <>
      <Prompt q={q} set={set} />
      {q.options.map((option, i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="radio" title="Correct answer" checked={q.correct === i} onChange={() => set({ ...q, correct: i })} />
          <span className="w-5 font-semibold">{String.fromCharCode(65 + i)}</span>
          <TextInput value={option} onChange={(v) => set({ ...q, options: replace(q.options, i, v) })} placeholder="Option" maxLength={200} />
          <button
            type="button"
            title="Remove option"
            className="size-8 shrink-0 rounded border text-destructive disabled:opacity-30"
            disabled={q.options.length <= 2}
            onClick={() =>
              set({ ...q, options: remove(q.options, i), correct: q.correct === i ? 0 : q.correct > i ? q.correct - 1 : q.correct })
            }
          >
            ✕
          </button>
        </div>
      ))}
      {q.options.length < 6 && (
        <Button size="xs" variant="ghost" className="self-start" onClick={() => set({ ...q, options: [...q.options, ""] })}>
          + Option
        </Button>
      )}
      <p className="text-xs opacity-60">Mark the correct option on the left.</p>
    </>
  );
}

function EstimateFields({ q, set }: { q: EstimateQuestion; set: (q: EstimateQuestion) => void }) {
  return (
    <>
      <Prompt q={q} set={set} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm opacity-70">Answer</span>
        <NumberInput value={q.answer} onChange={(answer) => set({ ...q, answer })} className="w-40" />
        <TextInput value={q.unit ?? ""} onChange={(unit) => set({ ...q, unit })} placeholder="Unit (optional)" maxLength={20} className="w-40" />
      </div>
    </>
  );
}

function TextFields({ q, set }: { q: TextQuestion; set: (q: TextQuestion) => void }) {
  return (
    <>
      <Prompt q={q} set={set} />
      <TextInput value={q.answer ?? ""} onChange={(answer) => set({ ...q, answer })} placeholder="Expected answer (hint for the host)" />
    </>
  );
}
