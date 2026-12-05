import {
  type BoardConfig,
  type BuzzerConfig,
  type BuzzerRules,
  type BuzzerQuestion,
  type Category,
  type GameConfigs,
  type GameDef,
  LEVELS,
  type PhysicalConfig,
  type QuestionBody,
  type QuestionType,
  type WinRule,
} from "@quizzem/shared";
import { Button } from "@/core/ui/button";
import { Field, ItemButtons, NumberInput, Select } from "@/core/ui/fields";
import { move, remove, replace } from "@/core/ui/list-ops";
import { categoryLabel, levelLabel, useCategories } from "@/features/categories/use-categories";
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
    case "map":
      return <AnswersForm type="map" config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "order":
      return <AnswersForm type="order" config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "match":
      return <AnswersForm type="match" config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "physical":
      return <PhysicalForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
    case "board":
      return <BoardForm config={def.config} onChange={(config) => onChange({ ...def, config })} />;
  }
}

const MAX_BOARD_CATEGORIES = 8;

/** Category board: points per level, then one column per category with a buzzer question per level. */
function BoardForm({ config, onChange }: { config: BoardConfig; onChange: (c: BoardConfig) => void }) {
  const all = useCategories() ?? [];
  const unused = all.filter((c) => !config.categories.some((used) => used.id === c.id));
  const toCategory = ({ id, name, color, emoji }: Category): Category => ({ id, name, color, ...(emoji ? { emoji } : {}) });

  function setCategory(index: number, id: string) {
    const next = all.find((c) => c.id === id);
    const old = config.categories[index];
    if (!next || !old) return;
    onChange({
      ...config,
      categories: replace(config.categories, index, toCategory(next)),
      questions: config.questions.map((q) => (q.categoryId === old.id ? { ...q, categoryId: next.id } : q)),
    });
  }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {LEVELS.map((level, i) => (
          <Field key={level} label={`${levelLabel(level)}: points`}>
            <NumberInput
              value={config.points[i] ?? level}
              min={0}
              max={10000}
              step={1}
              onChange={(n) => onChange({ ...config, points: replace(LEVELS.map((l, j) => config.points[j] ?? l), i, n) })}
            />
          </Field>
        ))}
      </div>
      <p className="text-xs opacity-60">A correct answer earns the cell's points. The team with the most points wins this game.</p>
      <BuzzerRulesFields rules={config} onChange={(rules) => onChange({ ...config, ...rules })} />
      {config.categories.map((category, c) => (
        <div key={category.id} className="flex flex-col gap-2 rounded border p-2" style={{ borderColor: category.color }}>
          <div className="flex items-center gap-2">
            <Select
              value={category.id}
              onChange={(id) => setCategory(c, id)}
              options={[[category.id, categoryLabel(category)], ...unused.map((u): [string, string] => [u.id, categoryLabel(u)])]}
              className="flex-1"
            />
            <ItemButtons
              index={c}
              count={config.categories.length}
              onMove={(to) => onChange({ ...config, categories: move(config.categories, c, to) })}
              onRemove={() =>
                onChange({
                  ...config,
                  categories: remove(config.categories, c),
                  questions: config.questions.filter((q) => q.categoryId !== category.id),
                })
              }
            />
          </div>
          {LEVELS.map((level, i) => (
            <BoardCellForm key={level} config={config} category={category} level={level} points={config.points[i] ?? level} onChange={onChange} />
          ))}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={unused.length === 0 || config.categories.length >= MAX_BOARD_CATEGORIES}
          onClick={() => unused[0] && onChange({ ...config, categories: [...config.categories, toCategory(unused[0])] })}
        >
          + Category
        </Button>
        <a className="text-xs underline opacity-60" href="/host/categories">
          Manage categories
        </a>
      </div>
      <p className="text-xs opacity-60">Questions live in the question bank with their category and level: editing one here changes it everywhere.</p>
    </>
  );
}

function BoardCellForm(props: { config: BoardConfig; category: Category; level: number; points: number; onChange: (c: BoardConfig) => void }) {
  const { config, category, level, onChange } = props;
  const index = config.questions.findIndex((q) => q.categoryId === category.id && q.level === level);
  const question = config.questions[index];
  const add = (q: BuzzerQuestion) => onChange({ ...config, questions: [...config.questions, { ...q, categoryId: category.id, level }] });
  return (
    <div className="flex gap-2 rounded border border-dashed p-2">
      <span className="w-20 shrink-0 pt-1.5 text-sm font-semibold opacity-70">
        {levelLabel(level)}
        <br />
        <span className="text-xs font-normal">
          {props.points} {props.points === 1 ? "point" : "points"}
        </span>
      </span>
      {question ? (
        <>
          <div className="flex flex-1 flex-col gap-2">
            <QuestionFields
              type="buzzer"
              value={question}
              meta={false}
              onChange={(next) => onChange({ ...config, questions: replace(config.questions, index, next) })}
            />
          </div>
          <button
            type="button"
            title="Remove from the board (stays in the bank)"
            className="size-8 shrink-0 rounded border text-sm text-destructive hover:bg-muted"
            onClick={() => onChange({ ...config, questions: remove(config.questions, index) })}
          >
            ✕
          </button>
        </>
      ) : (
        <div className="flex flex-1 flex-wrap items-start gap-2">
          <Button size="sm" variant="outline" onClick={() => add(blankQuestion("buzzer", { categoryId: category.id, level }))}>
            + Question
          </Button>
          <QuestionPicker
            type="buzzer"
            category={category.id}
            level={level}
            used={config.questions.flatMap((q) => (q.id ? [q.id] : []))}
            onPick={add}
          />
        </div>
      )}
    </div>
  );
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
      <BuzzerRulesFields rules={config} onChange={(rules) => onChange({ ...config, ...rules })} />
      <Field label="Gradual reveals: a quick right answer is worth up to … points (0 = off, 1 point per round)">
        <NumberInput value={config.earlyPoints} min={0} max={10} step={1} onChange={(earlyPoints) => onChange({ ...config, earlyPoints })} />
      </Field>
      <WinRuleField
        rule={config.winRule}
        rounds={config.questions.length || null}
        points={config.earlyPoints > 1}
        onChange={(winRule) => onChange({ ...config, winRule })}
      />
    </>
  );
}

/** Choice, estimate, free text, map guess and order game: time limit, questions, win rule. */
function AnswersForm<T extends "choice" | "estimate" | "text" | "map" | "order" | "match">(props: {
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
      {"partial" in config && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.partial} onChange={(e) => onChange({ ...config, partial: e.target.checked })} />
          Every team scores a point per {props.type === "match" ? "correct pair" : "item in the right place"} (otherwise the best team wins the round)
        </label>
      )}
      <WinRuleField
        rule={config.winRule}
        rounds={config.questions.length}
        points={"partial" in config && config.partial}
        onChange={(winRule) => onChange({ ...config, winRule })}
      />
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

/** Answer timer and what a wrong answer does ("Blamieren oder Kassieren": steal, 5 seconds). */
function BuzzerRulesFields({ rules, onChange }: { rules: BuzzerRules; onChange: (r: BuzzerRules) => void }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Wrong answer">
        <Select
          value={rules.wrong}
          onChange={(wrong) => onChange({ wrong, answerSec: wrong === "steal" && !rules.answerSec ? 5 : rules.answerSec })}
          options={[
            ["lockout", "Team is locked out, buzzer reopens"],
            ["steal", "Point goes to the other team(s)"],
          ]}
        />
      </Field>
      <Field label="Answer time in seconds (0 = none)">
        <NumberInput value={rules.answerSec} min={0} max={60} step={1} onChange={(answerSec) => onChange({ ...rules, answerSec })} />
      </Field>
    </div>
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

/** `rounds`: number of rounds, null = unlimited. `points`: rounds give several points (win rules count points). */
function WinRuleField({ rule, rounds, points, onChange }: { rule: WinRule; rounds: number | null; points?: boolean; onChange: (r: WinRule) => void }) {
  const majority = rounds ? Math.floor(rounds / 2) + 1 : 3;
  const options: [WinKind, string][] = [["firstTo", points ? "First team to … points" : "First team to win … rounds"]];
  if (rounds !== null) options.push(["mostAfterAll", points ? "Most points after all rounds" : "Most round wins after all rounds"]);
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
        <Field label={points ? "Points to win" : rounds ? `Rounds to win (of ${rounds})` : "Rounds to win"}>
          <NumberInput
            value={rule.rounds}
            min={1}
            max={points ? 99 : (rounds ?? 99)}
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
