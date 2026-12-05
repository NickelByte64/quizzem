import type { BuzzerConfig, GameConfigs, GameDef, PhysicalConfig, QuestionBody, QuestionType, WinRule } from "@quizzem/shared";
import { Button } from "@/core/ui/button";
import { Field, ItemButtons, NumberInput, Select } from "@/core/ui/fields";
import { move, remove, replace } from "@/core/ui/list-ops";
import { QuestionPicker } from "@/features/questions/QuestionPicker";
import { blankQuestion } from "@/features/questions/model";
import { QuestionFields } from "@/features/questions/question-fields";
import { TaskFields, TaskPicker } from "@/features/tasks/task-fields";

/** Per-type settings of a game. The server checks them again on save. */
export function ConfigForm({ def, onChange }: { def: GameDef; onChange: (def: GameDef) => void }) {
  switch (def.type) {
    case "buzzer":
      return <BuzzerForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "choice":
      return <AnswersForm type="choice" config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "estimate":
      return <AnswersForm type="estimate" config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "text":
      return <AnswersForm type="text" config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "physical":
      return <PhysicalForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
  }
}

function BuzzerForm({ config, onChange }: { config: BuzzerConfig; onChange: (c: BuzzerConfig) => void }) {
  return (
    <>
      <Questions
        type="buzzer"
        questions={config.questions}
        onChange={(questions) => onChange({ ...config, questions })}
        empty="No questions: the host asks out loud, rounds are unlimited."
      />
      <WinRuleField
        rule={config.winRule}
        rounds={config.questions.length || null}
        onChange={(winRule) => onChange({ ...config, winRule })}
      />
    </>
  );
}

/** Choice, estimate and free text: time limit, questions, win rule. */
function AnswersForm<T extends "choice" | "estimate" | "text">(props: {
  type: T;
  config: GameConfigs[T];
  onChange: (c: GameConfigs[T]) => void;
}) {
  const { config, onChange } = props;
  return (
    <>
      <TimeLimit value={config.timeLimitSec} onChange={(timeLimitSec) => onChange({ ...config, timeLimitSec })} />
      <Questions
        type={props.type}
        questions={config.questions as QuestionBody<T>[]}
        onChange={(questions) => onChange({ ...config, questions } as GameConfigs[T])}
      />
      <WinRuleField rule={config.winRule} rounds={config.questions.length} onChange={(winRule) => onChange({ ...config, winRule })} />
    </>
  );
}

function PhysicalForm({ config, onChange }: { config: PhysicalConfig; onChange: (c: PhysicalConfig) => void }) {
  return (
    <>
      <TaskFields task={config.task} onChange={(task) => onChange({ ...config, task })} />
      <TaskPicker current={config.task.id} onPick={(task) => onChange({ ...config, task })} />
      <p className="text-xs opacity-60">The task is shared: editing it here changes every show that uses it.</p>
      <Field label="Rounds">
        <NumberInput value={config.rounds} min={1} max={50} step={1} onChange={(rounds) => onChange({ ...config, rounds })} />
      </Field>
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

/** A game's questions (one per round). New ones go into the question bank; "From bank" reuses existing ones. */
function Questions<T extends QuestionType>(props: {
  type: T;
  questions: QuestionBody<T>[];
  onChange: (q: QuestionBody<T>[]) => void;
  empty?: string;
}) {
  const { type, questions, onChange } = props;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm opacity-70">Questions (one per round)</span>
      {questions.length === 0 && props.empty && <p className="text-sm opacity-60">{props.empty}</p>}
      {questions.map((q, i) => (
        <div key={q.id ?? i} className="flex gap-2 rounded border border-dashed p-2">
          <span className="w-6 pt-1.5 text-sm font-semibold opacity-60">{i + 1}.</span>
          <div className="flex flex-1 flex-col gap-2">
            <QuestionFields type={type} value={q} onChange={(next) => onChange(replace(questions, i, next))} />
          </div>
          <ItemButtons
            index={i}
            count={questions.length}
            onMove={(to) => onChange(move(questions, i, to))}
            onRemove={() => onChange(remove(questions, i))}
          />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => onChange([...questions, blankQuestion(type)])}>
          + Question
        </Button>
        <QuestionPicker type={type} used={questions.flatMap((q) => (q.id ? [q.id] : []))} onPick={(q) => onChange([...questions, q])} />
      </div>
      <p className="text-xs opacity-60">Questions live in the question bank: editing one here changes it in every show that uses it.</p>
    </div>
  );
}
