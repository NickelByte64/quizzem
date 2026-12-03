import type {
  BuzzerConfig,
  ChoiceConfig,
  EstimateConfig,
  GameDef,
  PhysicalConfig,
  TextConfig,
  TimerMode,
  WinRule,
} from "@quizzem/shared";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field, ItemButtons, NumberInput, Select, TextArea, TextInput } from "./fields";
import { move, remove, replace } from "./list-ops";
import { MediaField } from "./media-field";

/** Per-type settings of a game. The server checks them again on save. */
export function ConfigForm({ def, onChange }: { def: GameDef; onChange: (def: GameDef) => void }) {
  switch (def.type) {
    case "buzzer":
      return <BuzzerForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "choice":
      return <ChoiceForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "estimate":
      return <EstimateForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "text":
      return <TextForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "physical":
      return <PhysicalForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
  }
}

function BuzzerForm({ config, onChange }: { config: BuzzerConfig; onChange: (c: BuzzerConfig) => void }) {
  return (
    <>
      <Questions
        questions={config.questions}
        onChange={(questions) => onChange({ ...config, questions })}
        blank={{ prompt: "", answer: "" }}
        empty="No questions: the host asks out loud, rounds are unlimited."
        render={(q, set) => (
          <>
            <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question" maxLength={1000} />
            <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
            <TextInput value={q.answer} onChange={(answer) => set({ ...q, answer })} placeholder="Answer (shown to the host)" />
          </>
        )}
      />
      <WinRuleField
        rule={config.winRule}
        rounds={config.questions.length || null}
        onChange={(winRule) => onChange({ ...config, winRule })}
      />
    </>
  );
}

function ChoiceForm({ config, onChange }: { config: ChoiceConfig; onChange: (c: ChoiceConfig) => void }) {
  return (
    <>
      <TimeLimit value={config.timeLimitSec} onChange={(timeLimitSec) => onChange({ ...config, timeLimitSec })} />
      <Questions
        questions={config.questions}
        onChange={(questions) => onChange({ ...config, questions })}
        blank={{ prompt: "", options: ["", ""], correct: 0 }}
        render={(q, set) => (
          <>
            <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question" maxLength={1000} />
            <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
            {q.options.map((option, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" title="Correct answer" checked={q.correct === i} onChange={() => set({ ...q, correct: i })} />
                <span className="w-5 font-semibold">{String.fromCharCode(65 + i)}</span>
                <TextInput
                  value={option}
                  onChange={(v) => set({ ...q, options: replace(q.options, i, v) })}
                  placeholder="Option"
                  maxLength={200}
                />
                <button
                  type="button"
                  title="Remove option"
                  className="size-8 shrink-0 rounded border text-destructive disabled:opacity-30"
                  disabled={q.options.length <= 2}
                  onClick={() =>
                    set({
                      ...q,
                      options: remove(q.options, i),
                      correct: q.correct === i ? 0 : q.correct > i ? q.correct - 1 : q.correct,
                    })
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
        )}
      />
      <WinRuleField rule={config.winRule} rounds={config.questions.length} onChange={(winRule) => onChange({ ...config, winRule })} />
    </>
  );
}

function EstimateForm({ config, onChange }: { config: EstimateConfig; onChange: (c: EstimateConfig) => void }) {
  return (
    <>
      <TimeLimit value={config.timeLimitSec} onChange={(timeLimitSec) => onChange({ ...config, timeLimitSec })} />
      <Questions
        questions={config.questions}
        onChange={(questions) => onChange({ ...config, questions })}
        blank={{ prompt: "", answer: NaN }}
        render={(q, set) => (
          <>
            <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question" maxLength={1000} />
            <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm opacity-70">Answer</span>
              <NumberInput value={q.answer} onChange={(answer) => set({ ...q, answer })} className="w-40" />
              <TextInput
                value={q.unit ?? ""}
                onChange={(unit) => set({ ...q, unit })}
                placeholder="Unit (optional)"
                maxLength={20}
                className="w-40"
              />
            </div>
          </>
        )}
      />
      <WinRuleField rule={config.winRule} rounds={config.questions.length} onChange={(winRule) => onChange({ ...config, winRule })} />
    </>
  );
}

function TextForm({ config, onChange }: { config: TextConfig; onChange: (c: TextConfig) => void }) {
  return (
    <>
      <TimeLimit value={config.timeLimitSec} onChange={(timeLimitSec) => onChange({ ...config, timeLimitSec })} />
      <Questions
        questions={config.questions}
        onChange={(questions) => onChange({ ...config, questions })}
        blank={{ prompt: "" }}
        render={(q, set) => (
          <>
            <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question" maxLength={1000} />
            <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
            <TextInput
              value={q.answer ?? ""}
              onChange={(answer) => set({ ...q, answer })}
              placeholder="Expected answer (hint for the host)"
            />
          </>
        )}
      />
      <WinRuleField rule={config.winRule} rounds={config.questions.length} onChange={(winRule) => onChange({ ...config, winRule })} />
    </>
  );
}

const TIMERS: [TimerMode, string][] = [
  ["none", "No timer"],
  ["stopwatch", "Stopwatch"],
  ["countdown", "Countdown"],
];

function PhysicalForm({ config, onChange }: { config: PhysicalConfig; onChange: (c: PhysicalConfig) => void }) {
  return (
    <>
      <Field label="Instructions (shown on the screen)">
        <TextArea value={config.instructions} onChange={(instructions) => onChange({ ...config, instructions })} />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field label="Timer">
          <Select value={config.timer} onChange={(timer) => onChange({ ...config, timer })} options={TIMERS} />
        </Field>
        {config.timer === "countdown" && (
          <Field label="Seconds">
            <NumberInput value={config.seconds} min={1} max={3600} step={1} onChange={(seconds) => onChange({ ...config, seconds })} />
          </Field>
        )}
        <Field label="Rounds">
          <NumberInput value={config.rounds} min={1} max={50} step={1} onChange={(rounds) => onChange({ ...config, rounds })} />
        </Field>
      </div>
      <WinRuleField rule={config.winRule} rounds={config.rounds} onChange={(winRule) => onChange({ ...config, winRule })} />
    </>
  );
}

function TimeLimit({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <Field label="Time limit in seconds (0 = none)">
      <NumberInput value={value} min={0} max={600} step={1} onChange={onChange} />
    </Field>
  );
}

type WinKind = WinRule["kind"];

/** `rounds`: number of rounds, null = unlimited. */
function WinRuleField({ rule, rounds, onChange }: { rule: WinRule; rounds: number | null; onChange: (r: WinRule) => void }) {
  const majority = rounds ? Math.floor(rounds / 2) + 1 : 3;
  const options: [WinKind, string][] = [["firstTo", "First team to win … rounds"]];
  if (rounds !== null) options.push(["mostAfterAll", "Most round wins after all rounds"]);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Game is won by">
        <Select
          value={rule.kind}
          onChange={(kind) => onChange(kind === "firstTo" ? { kind, rounds: majority } : { kind })}
          options={options}
        />
      </Field>
      {rule.kind === "firstTo" && (
        <Field label={rounds ? `Rounds to win (of ${rounds})` : "Rounds to win"}>
          <NumberInput
            value={rule.rounds}
            min={1}
            max={rounds ?? 99}
            step={1}
            onChange={(n) => onChange({ kind: "firstTo", rounds: n })}
          />
        </Field>
      )}
    </div>
  );
}

function Questions<Q>(props: {
  questions: Q[];
  onChange: (q: Q[]) => void;
  blank: Q;
  empty?: string;
  render: (q: Q, set: (q: Q) => void) => ReactNode;
}) {
  const { questions, onChange } = props;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm opacity-70">Questions (one per round)</span>
      {questions.length === 0 && props.empty && <p className="text-sm opacity-60">{props.empty}</p>}
      {questions.map((q, i) => (
        <div key={i} className="flex gap-2 rounded border border-dashed p-2">
          <span className="w-6 pt-1.5 text-sm font-semibold opacity-60">{i + 1}.</span>
          <div className="flex flex-1 flex-col gap-2">{props.render(q, (next) => onChange(replace(questions, i, next)))}</div>
          <ItemButtons
            index={i}
            count={questions.length}
            onMove={(to) => onChange(move(questions, i, to))}
            onRemove={() => onChange(remove(questions, i))}
          />
        </div>
      ))}
      <Button size="sm" variant="outline" className="self-start" onClick={() => onChange([...questions, props.blank])}>
        + Question
      </Button>
    </div>
  );
}
