import { Injectable } from '@nestjs/common';
import {
  type GameDef,
  type GameType,
  type PhysicalConfig,
  QUESTION_TYPES,
  type QuestionBody,
  type QuestionType,
  type ShowDoc,
  type ShowEnvelope,
  type ShowListItem,
  TEAM_COLORS,
  showInputSchema,
} from '@quizzem/shared';
import { AppError, parseOrThrow, within } from '../../core/errors/app-error.js';
import { gameModule } from '../games/registry.js';
import { QuestionsService } from '../questions/questions.service.js';
import { TasksService } from '../tasks/tasks.service.js';
import { type NewShow, ShowRepository, type StoredGame, type StoredShow } from './shows.repository.js';

const usesQuestions = (type: GameType): type is QuestionType => (QUESTION_TYPES as readonly string[]).includes(type);

/** Starting point for "New show". */
export function blankShow(): ShowEnvelope {
  return {
    title: 'New show',
    teams: [
      { id: 'red', name: 'Team Red', color: TEAM_COLORS[0] },
      { id: 'blue', name: 'Team Blue', color: TEAM_COLORS[1] },
    ],
    games: [{ title: 'Buzzer round', type: 'buzzer', config: { questions: [] } }],
  };
}

/**
 * Shows with their games. Games hold settings and reference questions (bank) and tasks (library) by id;
 * the editor and matches get them resolved (`ShowDoc`). Saving writes new or changed questions/tasks back.
 */
@Injectable()
export class ShowsService {
  private inUse: () => string | undefined = () => undefined;

  constructor(
    private readonly shows: ShowRepository,
    private readonly questions: QuestionsService,
    private readonly tasks: TasksService,
  ) {}

  /** The matches feature tells which show the running match plays (it can't be deleted). Keeps the dependency one-way. */
  setInUse(fn: () => string | undefined): void {
    this.inUse = fn;
  }

  async list(): Promise<ShowListItem[]> {
    const inUse = this.inUse();
    return (await this.shows.list()).map((s) => ({ ...s, inUse: s.id === inUse }));
  }

  /** Resolved for the editor or a match; undefined if missing or deleted. */
  async get(id: string): Promise<ShowDoc | undefined> {
    const show = await this.shows.get(id);
    return show && this.resolve(show);
  }

  async create(raw: unknown = blankShow()): Promise<ShowDoc> {
    return this.resolve(await this.shows.create(await this.store(parseShow(raw))));
  }

  /** Like `create`, but questions and tasks always become new library items (show files, imports). */
  async importShow(raw: unknown): Promise<ShowDoc> {
    return this.create(withoutLibraryIds(parseShow(raw)));
  }

  /** undefined if the show doesn't exist. Checks everything before writing anything. */
  async update(id: string, raw: unknown): Promise<ShowDoc | undefined> {
    const show = parseShow(raw);
    if (!(await this.shows.get(id))) return undefined;
    const stored = await this.shows.update(id, await this.store(show));
    return stored && this.resolve(stored);
  }

  /** A copy with its own questions and tasks, so editing the copy doesn't change the original. */
  async duplicate(id: string): Promise<ShowDoc | undefined> {
    const show = await this.get(id);
    if (!show) return undefined;
    return this.importShow({ ...show, title: `${show.title} (copy)`.slice(0, 100) });
  }

  async delete(id: string): Promise<boolean> {
    if (id === this.inUse()) throw new AppError('The running match uses this show.');
    return this.shows.delete(id);
  }

  // ---- stored ↔ resolved ----

  /** Validates every game (with its game type), then saves questions/tasks and keeps only their ids. */
  private async store(show: ShowEnvelope): Promise<NewShow> {
    const checked = show.games.map((g, i) =>
      within(`Game ${i + 1}${g.title ? ` "${g.title}"` : ''}`, () => ({ ...g, config: gameModule(g.type).normalizeConfig(g.config) as unknown })),
    );
    const games: StoredGame[] = [];
    for (const g of checked) {
      const { id, title, description, type } = g;
      if (usesQuestions(type)) {
        const { questions, ...settings } = g.config as { questions: QuestionBody[] };
        const questionIds = await this.questions.upsertAll(type, questions);
        games.push({ id, title, description, type, config: { ...settings, questionIds } });
      } else {
        const { task, ...settings } = g.config as PhysicalConfig;
        const taskId = await this.tasks.upsert(task, title);
        games.push({ id, title, description, type, config: { ...settings, taskId } });
      }
    }
    return { title: show.title, teams: show.teams, games };
  }

  private async resolve(show: StoredShow): Promise<ShowDoc> {
    const games: GameDef[] = [];
    for (const g of show.games) games.push((await this.resolveGame(g)) as GameDef);
    return { id: show.id, title: show.title, updatedAt: show.updatedAt, teams: show.teams, games };
  }

  private async resolveGame(g: StoredGame & { id: string }): Promise<GameDef> {
    const { questionIds, taskId, ...settings } = g.config as { questionIds?: unknown; taskId?: unknown };
    const base = { id: g.id, title: g.title, ...(g.description ? { description: g.description } : {}), type: g.type };
    if (usesQuestions(g.type)) {
      const ids = Array.isArray(questionIds) ? questionIds.filter((id): id is string => typeof id === 'string') : [];
      return { ...base, config: { ...settings, questions: await this.questions.resolve(g.type, ids) } } as GameDef;
    }
    const task = typeof taskId === 'string' ? await this.tasks.resolve(taskId) : undefined;
    return { ...base, config: { ...settings, task: task ?? { title: g.title, instructions: '', timer: 'none', seconds: 60 } } } as GameDef;
  }
}

export function parseShow(raw: unknown): ShowEnvelope {
  return parseOrThrow(showInputSchema, raw);
}

/** Drops question and task ids: they get created anew. */
function withoutLibraryIds(show: ShowEnvelope): ShowEnvelope {
  return {
    ...show,
    games: show.games.map(({ id: _id, ...g }) => {
      const config = (g.config && typeof g.config === 'object' ? g.config : {}) as Record<string, unknown>;
      const strip = (v: unknown) => (v && typeof v === 'object' ? { ...(v as object), id: undefined } : v);
      return {
        ...g,
        config: {
          ...config,
          ...(Array.isArray(config.questions) ? { questions: config.questions.map(strip) } : {}),
          ...(config.task ? { task: strip(config.task) } : {}),
        },
      };
    }),
  };
}
