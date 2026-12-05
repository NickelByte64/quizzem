import { type BoardCell, type BoardConfig, type BoardView, type BuzzerConfig, DEFAULT_LEVEL_POINTS, LEVELS, categorySchema } from '@quizzem/shared';
import { AppError, parseOrThrow } from '../../core/errors/app-error.js';
import {
  type BuzzerPlay,
  beginBuzzerRound,
  buzzerGame,
  buzzerQuestionView,
  buzzerRules,
  resumeBuzzer,
  showBuzzerMemorize,
  skipBuzzerMemorize,
} from './buzzer.game.js';
import { int, list, obj, questions as readQuestions } from './config.js';
import type { GameContext, GameModule } from './engine.js';

export const MAX_BOARD_CATEGORIES = 8;

interface Pick {
  category: number;
  level: number;
}

interface BoardPlay extends BuzzerPlay {
  /** The cell played in each round (same index as `results`). */
  picks: Pick[];
}

type Ctx = GameContext<BoardConfig, BoardPlay>;

/** The cell's question: the board question with that column's category and that level. */
function questionAt(config: BoardConfig, { category, level }: Pick) {
  const id = config.categories[category]?.id;
  return id ? config.questions.find((q) => q.categoryId === id && q.level === level) : undefined;
}

/** The cell being played (its question). */
function pickedQuestion(ctx: Ctx) {
  const pick = ctx.play.phase === 'ready' ? undefined : ctx.play.picks[ctx.play.round];
  return pick && questionAt(ctx.config, pick);
}

/** The board plays its cells with the buzzer quiz's rules. */
const asBuzzer = (ctx: Ctx) => ctx as unknown as GameContext<BuzzerConfig, BuzzerPlay>;

function filledCells(config: BoardConfig): Pick[] {
  return config.categories.flatMap((_, category) => LEVELS.map((level) => ({ category, level })).filter((p) => questionAt(config, p)));
}

const pointsOf = (config: BoardConfig, level: number) => config.points[level - 1] ?? 0;
const same = (a: Pick | undefined, b: Pick) => !!a && a.category === b.category && a.level === b.level;

/** Board points per team from the finished rounds. A steal with 3+ teams gives the cell's points to every other team. */
function boardPoints(ctx: Ctx): Record<string, number> {
  const points: Record<string, number> = Object.fromEntries(ctx.match.teams.map((t) => [t.id, 0]));
  ctx.play.results.forEach((teamId, round) => {
    const pick = ctx.play.picks[round];
    if (!pick) return;
    const cell = pointsOf(ctx.config, pick.level);
    const own = ctx.play.points?.[round];
    if (own) for (const [id, n] of Object.entries(own)) points[id] = (points[id] ?? 0) + n * cell;
    else if (teamId && teamId in points) points[teamId] += cell;
  });
  return points;
}

/** Wins the game: most board points once no other team can catch up with the points still on the board. */
function leader(ctx: Ctx, points: Record<string, number>): string | undefined {
  const played = ctx.play.picks.slice(0, ctx.play.results.length);
  const left = filledCells(ctx.config)
    .filter((cell) => !played.some((p) => same(p, cell)))
    .reduce((sum, cell) => sum + pointsOf(ctx.config, cell.level), 0);
  const [top, second] = Object.entries(points).sort((a, b) => b[1] - a[1]);
  if (!top || top[1] === 0) return undefined;
  return top[1] - (second?.[1] ?? 0) > left ? top[0] : undefined;
}

// The buzzer quiz's handlers only touch the buzzer fields of `play`, which the board shares.
const buzzer = buzzerGame as unknown as GameModule<BoardConfig, BoardPlay>;

/**
 * Category board: the host picks a cell (category × level), it plays as a buzzer round,
 * a correct answer earns the cell's points. Most board points wins the game.
 */
export const boardGame: GameModule<BoardConfig, BoardPlay> = {
  normalizeConfig(raw) {
    const c = obj(raw);
    const categories = list(c.categories)
      .map((v, i) => parseOrThrow(categorySchema, v, `Category ${i + 1}`))
      .filter((v): v is BoardConfig['categories'][number] => !!v.id)
      .filter((v, i, all) => all.findIndex((o) => o.id === v.id) === i);
    if (categories.length > MAX_BOARD_CATEGORIES) throw new AppError(`At most ${MAX_BOARD_CATEGORIES} categories.`);
    const points = LEVELS.map((level, i) => int(list(c.points)[i], DEFAULT_LEVEL_POINTS[i] ?? level, 0, 10_000));
    return { categories, points, ...buzzerRules(c), questions: readQuestions('buzzer', c.questions) };
  },
  rounds: (config) => filledCells(config).length,
  initialPlay: () => ({ ...(buzzerGame.initialPlay({} as BuzzerConfig) as BuzzerPlay), picks: [] }),
  resetRound: (play) => buzzerGame.resetRound(play),
  host: {
    pick(ctx, data) {
      const pick = { category: Number(data?.category), level: Number(data?.level) };
      if (!questionAt(ctx.config, pick)) throw new AppError('No question in that cell.');
      const { play } = ctx;
      if (play.picks.slice(0, play.results.length).some((p) => same(p, pick))) throw new AppError('That cell was played already.');
      // A finished round: move on to the next one (like "Next round").
      if (play.results.length > play.round) {
        play.round += 1;
        play.phase = 'ready';
        ctx.match.playback = undefined;
        buzzerGame.resetRound(play);
      }
      if (play.phase !== 'ready') throw new AppError('Finish this cell first.');
      play.picks = play.picks.slice(0, play.round);
      play.picks[play.round] = pick;
      beginBuzzerRound(asBuzzer(ctx), questionAt(ctx.config, pick));
    },
    skipMemorize: (ctx) => skipBuzzerMemorize(asBuzzer(ctx), pickedQuestion(ctx)),
    showMemorize: (ctx) => showBuzzerMemorize(asBuzzer(ctx), pickedQuestion(ctx)),
    openBuzzer: (ctx, data) => buzzer.host.openBuzzer!(ctx, data),
    revealAll: (ctx, data) => buzzer.host.revealAll!(ctx, data),
    nextSnippet: (ctx, data) => buzzer.host.nextSnippet!(ctx, data),
    closeBuzzer: (ctx, data) => buzzer.host.closeBuzzer!(ctx, data),
    judge: (ctx, data) => buzzer.host.judge!(ctx, data),
    reveal(ctx, data) {
      if (ctx.play.phase === 'ready') throw new AppError('Pick a cell first.');
      buzzer.host.reveal!(ctx, data);
    },
  },
  player: {
    buzz: (ctx, playerId, data) => buzzer.player.buzz!(ctx, playerId, data),
  },
  resume: (ctx) => resumeBuzzer(asBuzzer(ctx), pickedQuestion(ctx)),
  view(ctx, viewer): BoardView {
    const { config, play } = ctx;
    const pick = play.phase === 'ready' ? undefined : play.picks[play.round];
    const q = pick && questionAt(config, pick);
    const points = boardPoints(ctx);
    const cells: BoardCell[][] = config.categories.map((_, category) =>
      LEVELS.map((level) => {
        const cell = { category, level };
        const round = play.picks.findIndex((p, i) => i < play.results.length && same(p, cell));
        return {
          level,
          points: pointsOf(config, level),
          empty: !questionAt(config, cell),
          played: round >= 0,
          ...(round >= 0 ? { teamId: play.results[round] } : {}),
        };
      }),
    );
    return {
      type: 'board',
      round: play.round,
      rounds: filledCells(config).length,
      phase: play.phase,
      results: play.results,
      points,
      winRule: { kind: 'mostAfterAll' },
      gameLeaderTeamId: leader(ctx, points),
      categories: config.categories.map(({ name, color, emoji }) => ({ name, color, ...(emoji ? { emoji } : {}) })),
      cells,
      ...(pick ? { pick } : {}),
      boardPoints: points,
      question: q ? buzzerQuestionView(play, q, viewer, 0) : undefined,
      buzzer: play.buzzer,
      lockedTeams: play.lockedTeams,
      answerSec: config.answerSec,
      wrong: config.wrong,
    };
  },
};
