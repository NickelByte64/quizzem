import type {
  BuzzerQuestion,
  ChoiceQuestion,
  EstimateQuestion,
  MapQuestion,
  MatchQuestion,
  OrderQuestion,
  QuestionBody,
  QuestionType,
  TextQuestion,
} from "@quizzem/shared";
import {
  DEFAULT_MEMORIZE_SECONDS,
  DEFAULT_SNIPPETS,
  LEVELS,
  MAX_MATCH_PAIRS,
  MAX_ORDER_ITEMS,
  PICTURE_REVEALS,
  type MemorizeWhere,
  type Reveal,
  type RevealKind,
} from "@quizzem/shared";
import { Button } from "@/core/ui/button";
import { ItemButtons, NumberInput, Select, TextArea, TextInput } from "@/core/ui/fields";
import { move, remove, replace } from "@/core/ui/list-ops";
import { categoryLabel, levelLabel, useCategories } from "@/features/categories/use-categories";
import { MapImage } from "@/features/games/map-image";
import { MediaField } from "@/features/media/media-field";

/**
 * Edits one question's content. Used in the show editor and the question bank.
 * `meta: false` hides category and level (a board cell sets them).
 */
export function QuestionFields<T extends QuestionType>(props: { type: T; value: QuestionBody<T>; onChange: (q: QuestionBody<T>) => void; meta?: boolean }) {
  const set = props.onChange as (q: QuestionBody) => void;
  return (
    <>
      <ContentFields type={props.type} value={props.value} set={set} />
      <MemorizeFields q={props.value} set={set} />
      {props.meta !== false && <CategoryLevelFields q={props.value} set={set} />}
    </>
  );
}

function ContentFields({ type, value, set }: { type: QuestionType; value: QuestionBody; set: (q: QuestionBody) => void }) {
  switch (type) {
    case "buzzer":
      return <BuzzerFields q={value as BuzzerQuestion} set={set} />;
    case "choice":
      return <ChoiceFields q={value as ChoiceQuestion} set={set} />;
    case "estimate":
      return <EstimateFields q={value as EstimateQuestion} set={set} />;
    case "map":
      return <MapFields q={value as MapQuestion} set={set} />;
    case "order":
      return <OrderFields q={value as OrderQuestion} set={set} />;
    case "match":
      return <MatchFields q={value as MatchQuestion} set={set} />;
    default:
      return <TextFields q={value as TextQuestion} set={set} />;
  }
}

const WHERE_OPTIONS: [MemorizeWhere, string][] = [
  ["screen", "on the screen"],
  ["phones", "on the phones"],
];

/** "Memorize first": text and/or a picture shown for a few seconds before the question. */
function MemorizeFields({ q, set }: { q: QuestionBody; set: (q: QuestionBody) => void }) {
  const m = q.memorize;
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={!!m}
          onChange={(e) => set({ ...q, memorize: e.target.checked ? { seconds: DEFAULT_MEMORIZE_SECONDS, where: "screen" } : undefined })}
        />
        Memorize first (shown for a few seconds, then hidden; the question asks about it)
      </label>
      {m && (
        <div className="flex flex-col gap-2 rounded border border-dashed p-2">
          <TextArea
            value={m.text ?? ""}
            onChange={(text) => set({ ...q, memorize: { ...m, text } })}
            placeholder='What to remember, e.g. "The red car has number 17"'
            maxLength={1000}
          />
          <MediaField value={m.media} onChange={(media) => set({ ...q, memorize: { ...m, media } })} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            Show for
            <NumberInput value={m.seconds} min={2} max={120} step={1} onChange={(seconds) => set({ ...q, memorize: { ...m, seconds } })} />
            seconds
            <Select value={m.where} onChange={(where) => set({ ...q, memorize: { ...m, where } })} options={WHERE_OPTIONS} className="w-40" />
          </div>
        </div>
      )}
    </div>
  );
}

const LEVEL_OPTIONS = LEVELS.map((l): [string, string] => [String(l), levelLabel(l)]);

/** Category (from `/host/categories`) and difficulty. */
function CategoryLevelFields({ q, set }: { q: QuestionBody; set: (q: QuestionBody) => void }) {
  const categories = useCategories();
  const options: [string, string][] = [["", "No category"], ...(categories ?? []).map((c): [string, string] => [c.id, categoryLabel(c)])];
  if (q.categoryId && !options.some(([id]) => id === q.categoryId)) options.push([q.categoryId, "(deleted category)"]);
  return (
    <div className="flex flex-wrap gap-2">
      <Select value={q.categoryId ?? ""} onChange={(id) => set({ ...q, categoryId: id || undefined })} options={options} className="w-52" />
      <Select value={String(q.level ?? 1)} onChange={(l) => set({ ...q, level: Number(l) })} options={LEVEL_OPTIONS} className="w-32" />
    </div>
  );
}

function Prompt<Q extends QuestionBody>({ q, set }: { q: Q; set: (q: Q) => void }) {
  return (
    <>
      <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question" maxLength={1000} />
      <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
    </>
  );
}

/** Order game: the items in the right order (first = top), each with an optional value shown at the reveal. */
function OrderFields({ q, set }: { q: OrderQuestion; set: (q: OrderQuestion) => void }) {
  const setItem = (i: number, item: OrderQuestion["items"][number]) => set({ ...q, items: replace(q.items, i, item) });
  return (
    <>
      <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder='Question, e.g. "Oldest first"' maxLength={1000} />
      <p className="text-xs opacity-60">Items in the right order. Players get them shuffled.</p>
      {q.items.map((item, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <span className="w-5 font-semibold">{i + 1}.</span>
          <TextInput value={item.text} onChange={(text) => setItem(i, { ...item, text })} placeholder="Item" maxLength={200} className="min-w-40 flex-1" />
          <TextInput
            value={item.value ?? ""}
            onChange={(value) => setItem(i, { ...item, value: value || undefined })}
            placeholder="Value, e.g. 1969"
            maxLength={40}
            className="w-32"
          />
          <ItemButtons
            index={i}
            count={q.items.length}
            onMove={(to) => set({ ...q, items: move(q.items, i, to) })}
            onRemove={q.items.length > 3 ? () => set({ ...q, items: remove(q.items, i) }) : undefined}
          />
          <div className="basis-full pl-7">
            <MediaField value={item.media} onChange={(media) => setItem(i, { ...item, media })} />
          </div>
        </div>
      ))}
      {q.items.length < MAX_ORDER_ITEMS && (
        <Button size="sm" variant="outline" className="self-start" onClick={() => set({ ...q, items: [...q.items, { text: "" }] })}>
          + Item
        </Button>
      )}
    </>
  );
}

/** Matching game: pairs that belong together; text and/or a picture on each side. */
function MatchFields({ q, set }: { q: MatchQuestion; set: (q: MatchQuestion) => void }) {
  type Pair = MatchQuestion["pairs"][number];
  const setSide = (i: number, side: "left" | "right", item: Pair["left"]) => set({ ...q, pairs: replace(q.pairs, i, { ...q.pairs[i], [side]: item }) });
  return (
    <>
      <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder='Question, e.g. "Who leads which country?"' maxLength={1000} />
      <p className="text-xs opacity-60">Pairs that belong together. Players get the right side shuffled.</p>
      {q.pairs.map((pair, i) => (
        <div key={i} className="flex flex-col gap-1 rounded border border-dashed p-2">
          <div className="flex flex-wrap items-center gap-2">
            <TextInput
              value={pair.left.text}
              onChange={(text) => setSide(i, "left", { ...pair.left, text })}
              placeholder="Left, e.g. Macron"
              maxLength={200}
              className="min-w-32 flex-1"
            />
            <span>↔</span>
            <TextInput
              value={pair.right.text}
              onChange={(text) => setSide(i, "right", { ...pair.right, text })}
              placeholder="Right, e.g. France"
              maxLength={200}
              className="min-w-32 flex-1"
            />
            <ItemButtons
              index={i}
              count={q.pairs.length}
              onMove={(to) => set({ ...q, pairs: move(q.pairs, i, to) })}
              onRemove={q.pairs.length > 3 ? () => set({ ...q, pairs: remove(q.pairs, i) }) : undefined}
            />
          </div>
          <div className="flex flex-wrap gap-4">
            <MediaField value={pair.left.media} onChange={(media) => setSide(i, "left", { ...pair.left, media })} />
            <MediaField value={pair.right.media} onChange={(media) => setSide(i, "right", { ...pair.right, media })} />
          </div>
        </div>
      ))}
      {q.pairs.length < MAX_MATCH_PAIRS && (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() => set({ ...q, pairs: [...q.pairs, { left: { text: "" }, right: { text: "" } }] })}
        >
          + Pair
        </Button>
      )}
    </>
  );
}

/** Map guess: the map image, click it to place the right spot, optional label for the reveal. */
function MapFields({ q, set }: { q: MapQuestion; set: (q: MapQuestion) => void }) {
  const placed = q.answer.x >= 0 && q.answer.y >= 0;
  return (
    <>
      <TextInput value={q.prompt} onChange={(prompt) => set({ ...q, prompt })} placeholder="Question, e.g. Where is Timbuktu?" maxLength={1000} />
      <MediaField value={q.media} onChange={(media) => set({ ...q, media })} />
      {q.media?.kind === "image" ? (
        <>
          <p className="text-xs opacity-60">{placed ? "Click the map to move the right spot." : "Click the map where the right answer is."}</p>
          <MapImage
            media={q.media}
            pins={placed ? [{ ...q.answer, color: "#facc15", target: true }] : []}
            onTap={(answer) => set({ ...q, answer })}
            onAspect={(aspect) => Math.abs(aspect - q.aspect) > 0.001 && set({ ...q, aspect })}
            className="max-w-md"
          />
        </>
      ) : (
        <p className="text-xs opacity-60">Upload a map image (world map, country, city plan, …).</p>
      )}
      <TextInput
        value={q.label ?? ""}
        onChange={(label) => set({ ...q, label: label || undefined })}
        placeholder="Label at the reveal (optional), e.g. Timbuktu, Mali"
        maxLength={100}
      />
    </>
  );
}

function BuzzerFields({ q, set }: { q: BuzzerQuestion; set: (q: BuzzerQuestion) => void }) {
  return (
    <>
      <Prompt q={q} set={set} />
      <TextInput value={q.answer} onChange={(answer) => set({ ...q, answer })} placeholder="Answer (shown to the host)" />
      {(q.media?.kind === "image" || q.media?.kind === "audio") && <RevealFields q={q} set={set} />}
    </>
  );
}

const REVEAL_OPTIONS: Record<"image" | "audio", [RevealKind | "", string][]> = {
  image: [
    ["", "Show the picture right away"],
    ["zoom", "Zoom out from very close"],
    ["blur", "Unblur"],
    ["pixelate", "Pixels get finer"],
  ],
  audio: [
    ["", "Play normally"],
    ["reverse", "Play it backwards"],
    ["snippets", "Longer and longer snippets"],
  ],
};

/** Gradual reveal of the question's picture or audio. */
function RevealFields({ q, set }: { q: BuzzerQuestion; set: (q: BuzzerQuestion) => void }) {
  const kind = q.media!.kind as "image" | "audio";
  const reveal = q.reveal && PICTURE_REVEALS.includes(q.reveal.kind) === (kind === "image") ? q.reveal : undefined;
  const change = (next: Partial<Reveal> & { kind: RevealKind }) => set({ ...q, reveal: { seconds: 15, steps: DEFAULT_SNIPPETS, ...reveal, ...next } });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={reveal?.kind ?? ""}
        onChange={(k) => (k ? change({ kind: k }) : set({ ...q, reveal: undefined }))}
        options={REVEAL_OPTIONS[kind]}
        className="w-60"
      />
      {reveal && PICTURE_REVEALS.includes(reveal.kind) && (
        <label className="flex items-center gap-2 text-sm">
          over
          <NumberInput value={reveal.seconds} min={3} max={120} step={1} onChange={(seconds) => change({ kind: reveal.kind, seconds })} />
          seconds
        </label>
      )}
      {reveal?.kind === "snippets" && (
        <label className="flex items-center gap-2 text-sm">
          Snippet lengths (s)
          <TextInput
            value={reveal.steps.join(", ")}
            onChange={(v) => {
              const steps = v
                .split(/[,\s]+/)
                .map(Number)
                .filter((n) => n >= 0.5 && n <= 120);
              change({ kind: "snippets", steps: steps.length ? steps.slice(0, 6) : DEFAULT_SNIPPETS });
            }}
            className="w-32"
          />
        </label>
      )}
    </div>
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
            onClick={() => set({ ...q, options: remove(q.options, i), correct: q.correct === i ? 0 : q.correct > i ? q.correct - 1 : q.correct })}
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
