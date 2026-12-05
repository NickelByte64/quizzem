import type { FinalTeam, MatchDetail, MatchListItem } from "@quizzem/shared";
import { useEffect, useState, type JSX } from "react";
import { LibraryNav } from "@/core/ui/host-page";
import { PinForm } from "@/core/ui/pin-form";
import { Button } from "@/core/ui/button";
import { GAME_UI } from "@/features/games/registry";
import { cn } from "@/core/ui/utils";
import { api, ApiError, needsPin, pinMessage } from "@/core/api/api";
import { setHostPin } from "@/core/api/host-pin";
import { onColor } from "@/core/ui/colors";

const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** `/host/history`: ended matches, newest first. */
export function HistoryView(): JSX.Element {
  const [matches, setMatches] = useState<MatchListItem[]>();
  const [error, setError] = useState<ApiError>();
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState<string>();

  useEffect(() => {
    api<MatchListItem[]>("GET", "/matches").then(
      (list) => {
        setMatches(list);
        setError(undefined);
      },
      (err: ApiError) => setError(err),
    );
  }, [reload]);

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

  async function remove(id: string) {
    try {
      await api("DELETE", `/matches/${id}`);
      setReload((n) => n + 1);
    } catch (err) {
      setError(err as ApiError);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-2xl font-bold">History</h1>
        <LibraryNav />
      </header>
      {error && <p className="text-destructive">{error.message}</p>}
      {matches?.length === 0 && <p className="opacity-60">No finished matches yet.</p>}
      {matches?.map((m) => (
        <div key={m.id} className="flex flex-col gap-3 rounded-lg border p-3">
          <button type="button" className="flex flex-wrap items-center gap-3 text-left" onClick={() => setOpen(open === m.id ? undefined : m.id)}>
            <span className="flex flex-1 flex-col">
              <span className="font-semibold">{m.title}</span>
              <span className="text-sm opacity-60">{date.format(m.endedAt)}</span>
            </span>
            <Scores teams={m.teams} winnerTeamId={m.winnerTeamId} />
          </button>
          {open === m.id && <Detail id={m.id} onDelete={() => confirm("Delete this match from the history?") && void remove(m.id)} />}
        </div>
      ))}
    </main>
  );
}

function Scores({ teams, winnerTeamId }: { teams: FinalTeam[]; winnerTeamId?: string }) {
  return (
    <span className="flex flex-wrap gap-2">
      {teams.map((t) => (
        <span key={t.id} className="rounded px-2 py-1 text-sm font-semibold text-white" style={onColor(t.color)}>
          {t.id === winnerTeamId && "🏆 "}
          {t.name} {t.score}
        </span>
      ))}
      {!winnerTeamId && <span className="text-sm opacity-60">tie</span>}
    </span>
  );
}

function Detail({ id, onDelete }: { id: string; onDelete: () => void }) {
  const [detail, setDetail] = useState<MatchDetail>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    api<MatchDetail>("GET", `/matches/${id}`).then(setDetail, (err: Error) => setError(err.message));
  }, [id]);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!detail) return <p className="opacity-60">Loading…</p>;
  const team = (teamId?: string) => detail.teams.find((t) => t.id === teamId);
  // Ended early: decided before every game was played.
  const regular = detail.games.filter((g) => !g.tiebreak);
  const lastPlayed = regular.findLastIndex((g) => g.winnerTeamId);
  const early = detail.winnerTeamId && regular.some((g) => !g.winnerTeamId) ? lastPlayed + 1 : 0;
  return (
    <div className="flex flex-col gap-3 border-t pt-3 text-sm">
      {early > 0 && (
        <p className="opacity-70">
          Decided after game {early} of {regular.length}
        </p>
      )}
      <table className="w-full">
        <tbody>
          {detail.games.map((g, i) => (
            <tr key={i} className={cn("border-b last:border-0", !g.winnerTeamId && early > 0 && "opacity-40")}>
              <td className="py-1 pr-2 opacity-60">{g.tiebreak ? "TB" : i + 1}</td>
              <td className="py-1">
                {g.title}
                {g.jokerTeamIds?.map((id) => (
                  <span
                    key={id}
                    className="ml-2 text-xs font-semibold"
                    style={{ color: team(id)?.color }}
                    title={detail.joker === "standIn" ? "Stand-in joker" : "Double points joker"}
                  >
                    🃏 {team(id)?.name}
                  </span>
                ))}
              </td>
              <td className="py-1 opacity-60">{GAME_UI[g.type]?.label ?? g.type}</td>
              <td className="py-1 text-right">{g.points} pts</td>
              <td className="py-1 pl-3 font-semibold" style={{ color: team(g.winnerTeamId)?.color }}>
                {team(g.winnerTeamId)?.name ?? "–"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-6">
        {detail.teams.map((t) => (
          <div key={t.id}>
            <p className="font-semibold" style={{ color: t.color }}>
              {t.name}
            </p>
            <p className="opacity-80">
              {detail.players
                .filter((p) => p.teamId === t.id)
                .map((p) => p.name)
                .join(", ") || "–"}
            </p>
          </div>
        ))}
      </div>
      <Button size="sm" variant="destructive" className="self-start" onClick={onDelete}>
        Delete
      </Button>
    </div>
  );
}
