import type { GameDef, GameType, JokerKind, JokerSetting, ShowDoc, ShowInput, ShowTeam } from "@quizzem/shared";
import { useEffect, useRef, useState, type JSX } from "react";
import { LibraryNav } from "@/core/ui/host-page";
import { PinForm } from "@/core/ui/pin-form";
import { Button } from "@/core/ui/button";
import { GAME_UI } from "@/features/games/registry";
import { api, ApiError, needsPin, pinMessage } from "@/core/api/api";
import { setHostPin } from "@/core/api/host-pin";
import { cn } from "@/core/ui/utils";
import { ConfigForm } from "@/features/shows/config-forms";
import { defaultConfig, TEAM_COLORS } from "@/features/shows/defaults";
import { Field, ItemButtons, NumberInput, Select, TextInput } from "@/core/ui/fields";
import { move, newKey, remove, replace } from "@/core/ui/list-ops";
import { UploadPathContext } from "@/core/ui/upload-context";

const SAVE_DELAY_MS = 800;
const MAX_TEAMS = 8;

/** Editor state: games get a client key so React keeps their open/closed state while reordering. */
interface Draft {
  title: string;
  teams: ShowTeam[];
  games: { key: string; def: GameDef }[];
  joker: JokerSetting;
}

const toDraft = (show: ShowDoc): Draft => ({
  title: show.title,
  teams: show.teams,
  games: show.games.map((def) => ({ key: newKey(), def })),
  joker: show.joker,
});
const toInput = (draft: Draft): ShowInput => ({ ...draft, games: draft.games.map((g) => g.def) });

/** `/host/shows/:id` */
export function ShowEditorView({ id }: { id: string }): JSX.Element {
  const [show, setShow] = useState<ShowDoc>();
  const [error, setError] = useState<ApiError>();
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api<ShowDoc>("GET", `/shows/${id}`).then(
      (doc) => {
        setShow(doc);
        setError(undefined);
      },
      (err: ApiError) => setError(err),
    );
  }, [id, reload]);

  if (needsPin(error)) {
    return (
      <main className="flex min-h-dvh p-4">
        <PinForm
          message={pinMessage(error)}
          onSubmit={(pin) => {
            setHostPin(pin);
            setReload((n) => n + 1);
          }}
        />
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-4">
      {error && <p className="text-destructive">{error.message}</p>}
      {!show && !error && <p className="opacity-60">Loading…</p>}
      {show && (
        <UploadPathContext value={`/shows/${show.id}/media`}>
          <ShowEditor show={show} />
        </UploadPathContext>
      )}
    </main>
  );
}

function ShowEditor({ show }: { show: ShowDoc }) {
  const [draft, setDraft] = useState(() => toDraft(show));
  // Every edit bumps `version`; a save records the version it wrote.
  const [version, setVersion] = useState(0);
  const [saved, setSaved] = useState<{ version: number; error?: string }>({ version: 0 });
  const queue = useRef(Promise.resolve());

  function update(fn: (d: Draft) => Draft) {
    setDraft(fn);
    setVersion((v) => v + 1);
  }

  // Autosave shortly after the last edit; saves run one after another.
  useEffect(() => {
    if (version === 0) return;
    const timer = setTimeout(() => {
      queue.current = queue.current.then(() =>
        api("PUT", `/shows/${show.id}`, toInput(draft)).then(
          () => setSaved((s) => (s.version > version ? s : { version })),
          (err: Error) => setSaved((s) => (s.version > version ? s : { version, error: err.message })),
        ),
      );
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, version, show.id]);

  const pending = saved.version !== version;
  useEffect(() => {
    if (!pending && !saved.error) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [pending, saved.error]);

  const n = draft.games.length;
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-background py-2">
        <LibraryNav />
        <span className="flex-1" />
        <SaveStatus pending={pending} error={saved.error} />
      </header>

      <Field label="Show title">
        <TextInput
          className="font-heading h-12 text-2xl font-bold"
          value={draft.title}
          maxLength={100}
          onChange={(title) => update((d) => ({ ...d, title }))}
        />
      </Field>

      <section className="flex flex-col gap-2 rounded-lg border p-4">
        <h2 className="text-xs font-semibold tracking-widest uppercase opacity-60">Teams</h2>
        {draft.teams.map((team, i) => (
          <div key={team.id} className="flex items-center gap-2">
            <input
              type="color"
              title="Team color"
              className="size-9 shrink-0 cursor-pointer rounded border"
              value={team.color}
              onChange={(e) => update((d) => ({ ...d, teams: replace(d.teams, i, { ...team, color: e.target.value }) }))}
            />
            <TextInput
              value={team.name}
              maxLength={40}
              placeholder="Team name"
              onChange={(name) => update((d) => ({ ...d, teams: replace(d.teams, i, { ...team, name }) }))}
            />
            <ItemButtons
              index={i}
              count={draft.teams.length}
              onMove={(to) => update((d) => ({ ...d, teams: move(d.teams, i, to) }))}
              onRemove={
                draft.teams.length > 1
                  ? () => confirm(`Remove the team "${team.name || "unnamed"}"?`) && update((d) => ({ ...d, teams: remove(d.teams, i) }))
                  : undefined
              }
            />
          </div>
        ))}
        {draft.teams.length < MAX_TEAMS && (
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() =>
              update((d) => ({
                ...d,
                teams: [
                  ...d.teams,
                  { id: newKey(), name: `Team ${d.teams.length + 1}`, color: TEAM_COLORS[d.teams.length % TEAM_COLORS.length] },
                ],
              }))
            }
          >
            + Team
          </Button>
        )}
        <p className="text-xs opacity-60">Players keep their team in the next match if it is still here.</p>
      </section>

      <JokerField value={draft.joker} games={draft.games.length} onChange={(joker) => update((d) => ({ ...d, joker }))} />

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-widest uppercase opacity-60">
          Games · game n is worth n points · {(n * (n + 1)) / 2} points in total
        </h2>
        {draft.games.map((g, i) => (
          <GameCard
            key={g.key}
            def={g.def}
            index={i}
            count={n}
            onChange={(def) => update((d) => ({ ...d, games: replace(d.games, i, { ...g, def }) }))}
            onMove={(to) => update((d) => ({ ...d, games: move(d.games, i, to) }))}
            onRemove={
              n > 1
                ? () =>
                    confirm(`Remove game ${i + 1} "${g.def.title || "untitled"}" with its settings and questions? It is saved right away.`) &&
                    update((d) => ({ ...d, games: remove(d.games, i) }))
                : undefined
            }
          />
        ))}
        <Button
          variant="outline"
          className="self-start"
          onClick={() =>
            update((d) => ({
              ...d,
              games: [...d.games, { key: newKey(), def: { title: `Game ${d.games.length + 1}`, type: "buzzer", config: defaultConfig("buzzer") } }],
            }))
          }
        >
          + Game
        </Button>
      </section>
    </>
  );
}

function SaveStatus({ pending, error }: { pending: boolean; error?: string }) {
  if (pending) return <span className="text-sm opacity-60">Saving…</span>;
  if (error) return <span className="text-sm text-destructive">Not saved: {error}</span>;
  return <span className="text-sm text-green-700">Saved ✓</span>;
}

const TYPES = Object.entries(GAME_UI).map(([type, ui]) => [type, ui.label]) as [GameType, string][];

function GameCard(props: {
  def: GameDef;
  index: number;
  count: number;
  onChange: (def: GameDef) => void;
  onMove: (to: number) => void;
  onRemove?: () => void;
}) {
  const { def, index, onChange } = props;
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-center gap-3">
        <button type="button" className="flex flex-1 items-center gap-3 text-left" onClick={() => setOpen(!open)}>
          <span className={cn("text-sm transition-transform", open && "rotate-90")}>▶</span>
          <span className="font-heading w-8 text-2xl font-bold opacity-60">{index + 1}</span>
          <span className="flex flex-col">
            <span className="font-semibold">{def.title || "Untitled game"}</span>
            <span className="text-xs opacity-60">
              {GAME_UI[def.type].label} · {index + 1} {index === 0 ? "point" : "points"}
            </span>
          </span>
        </button>
        <ItemButtons index={index} count={props.count} onMove={props.onMove} onRemove={props.onRemove} />
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t pt-3">
          <div className="flex flex-wrap gap-3">
            <Field label="Title" className="flex-1">
              <TextInput value={def.title} maxLength={100} onChange={(title) => onChange({ ...def, title })} />
            </Field>
            <Field label="Type">
              <Select
                value={def.type}
                options={TYPES}
                onChange={(type) =>
                  type !== def.type &&
                  confirm("Switch the game type? Its questions and settings are replaced.") &&
                  onChange({ ...def, type, config: defaultConfig(type, def.title) } as GameDef)
                }
              />
            </Field>
          </div>
          <Field label="Description (optional)">
            <TextInput value={def.description ?? ""} maxLength={1000} onChange={(description) => onChange({ ...def, description })} />
          </Field>
          <ConfigForm def={def} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

const JOKER_OPTIONS: [JokerKind, string][] = [
  ["off", "No joker"],
  ["double", "Double points: the team wins twice the points of one game"],
  ["standIn", "Stand-in: someone else plays one game for the team"],
];

/** Joker per team, once per match (Schlag den Star): which kind, and up to which game. */
function JokerField({ value, games, onChange }: { value: JokerSetting; games: number; onChange: (v: JokerSetting) => void }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border p-4">
      <h2 className="text-xs font-semibold tracking-widest uppercase opacity-60">Joker</h2>
      <Select value={value.kind} onChange={(kind) => onChange({ ...value, kind })} options={JOKER_OPTIONS} />
      {value.kind !== "off" && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Each team may play it once, before a game starts, up to game
          <NumberInput value={value.untilGame} min={1} max={Math.max(1, games)} step={1} onChange={(untilGame) => onChange({ ...value, untilGame })} />
          and not once a team has match point. Phones can ask for it; you confirm.
        </label>
      )}
    </section>
  );
}
