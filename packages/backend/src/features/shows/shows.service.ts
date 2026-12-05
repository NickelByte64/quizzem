import { Injectable } from '@nestjs/common';
import {
  type BoardConfig,
  type Category,
  GAME_QUESTION_TYPE,
  type GameDef,
  type PhysicalConfig,
  type QuestionBody,
  type ShowDoc,
  type ShowEnvelope,
  type ShowListItem,
  DEFAULT_JOKER,
  TEAM_COLORS,
  showInputSchema,
} from '@quizzem/shared';
import { AppError, parseOrThrow, within } from '../../core/errors/app-error.js';
import { CategoriesService } from '../categories/categories.service.js';
import { gameModule } from '../games/registry.js';
import { QuestionsService } from '../questions/questions.service.js';
import { TasksService } from '../tasks/tasks.service.js';
import { type NewShow, ShowRepository, type StoredGame, type StoredShow } from './shows.repository.js';

/** Starting point for "New show". */
export function blankShow(): ShowEnvelope {
  return {
    title: 'New show',
    teams: [
      { id: 'red', name: 'Team Red', color: TEAM_COLORS[0] },
      { id: 'blue', name: 'Team Blue', color: TEAM_COLORS[1] },
    ],
    games: [{ title: 'Buzzer round', type: 'buzzer', config: { questions: [] } }],
    joker: DEFAULT_JOKER,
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
    private readonly categories: CategoriesService,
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

  /**
   * Like `create`, but questions and tasks always become new library items (show files, imports).
   * Categories: `categories` (from another installation) are matched by name or created; other unknown ids are dropped.
   */
  async importShow(raw: unknown, categories: Category[] = []): Promise<ShowDoc> {
    const show = withoutLibraryIds(parseShow(raw));
    const boardCategories = show.games.flatMap((g) => (g.type === 'board' ? list((g.config as Record<string, unknown>)?.categories) : []));
    const incoming = [...categories, ...boardCategories].filter(isCategory);
    const map = await this.categories.adopt(incoming);
    const known = new Set((await this.categories.resolve(categoryIds(show))).map((c) => c.id));
    for (const id of known) if (!map.has(id) && !incoming.some((c) => c.id === id)) map.set(id, id);
    return this.create(remapCategories(show, (id) => map.get(id)));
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
      const questionType = GAME_QUESTION_TYPE[type];
      if (questionType) {
        const { questions, ...settings } = g.config as { questions: QuestionBody[] };
        const questionIds = await this.questions.upsertAll(questionType, questions);
        if (type === 'board') {
          const { categories, ...rest } = settings as Omit<BoardConfig, 'questions'>;
          games.push({ id, title, description, type, config: { ...rest, categoryIds: categories.map((c) => c.id), questionIds } });
        } else {
          games.push({ id, title, description, type, config: { ...settings, questionIds } });
        }
      } else {
        const { task, ...settings } = g.config as PhysicalConfig;
        const taskId = await this.tasks.upsert(task, title);
        games.push({ id, title, description, type, config: { ...settings, taskId } });
      }
    }
    return { title: show.title, teams: show.teams, games, joker: show.joker };
  }

  private async resolve(show: StoredShow): Promise<ShowDoc> {
    const games: GameDef[] = [];
    for (const g of show.games) games.push((await this.resolveGame(g)) as GameDef);
    return { id: show.id, title: show.title, updatedAt: show.updatedAt, teams: show.teams, games, joker: show.joker };
  }

  private async resolveGame(g: StoredGame & { id: string }): Promise<GameDef> {
    const { questionIds, taskId, categoryIds, ...settings } = g.config as { questionIds?: unknown; taskId?: unknown; categoryIds?: unknown };
    const base = { id: g.id, title: g.title, ...(g.description ? { description: g.description } : {}), type: g.type };
    const questionType = GAME_QUESTION_TYPE[g.type];
    if (questionType) {
      const questions = await this.questions.resolve(questionType, strings(questionIds));
      const categories = g.type === 'board' ? { categories: await this.categories.resolve(strings(categoryIds)) } : {};
      return { ...base, config: { ...settings, ...categories, questions } } as GameDef;
    }
    const task = typeof taskId === 'string' ? await this.tasks.resolve(taskId) : undefined;
    return { ...base, config: { ...settings, task: task ?? { title: g.title, instructions: '', timer: 'none', seconds: 60 } } } as GameDef;
  }
}

export function parseShow(raw: unknown): ShowEnvelope {
  return parseOrThrow(showInputSchema, raw);
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((id): id is string => typeof id === 'string') : []);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function isCategory(v: unknown): v is Category {
  const c = v as Partial<Category> | null;
  return !!c && typeof c.id === 'string' && typeof c.name === 'string' && !!c.name.trim();
}

/** Every category id a show uses (its questions' and boards'). */
function categoryIds(show: ShowEnvelope): string[] {
  const ids = new Set<string>();
  for (const g of show.games) {
    const config = (g.config ?? {}) as Record<string, unknown>;
    for (const q of list(config.questions))
      if (typeof (q as { categoryId?: unknown })?.categoryId === 'string') ids.add((q as { categoryId: string }).categoryId);
    for (const c of list(config.categories)) if (typeof (c as { id?: unknown })?.id === 'string') ids.add((c as { id: string }).id);
  }
  return [...ids];
}

/** Replaces category ids in questions and boards via `fn`; undefined drops them. */
function remapCategories(show: ShowEnvelope, fn: (id: string) => string | undefined): ShowEnvelope {
  return {
    ...show,
    games: show.games.map((g) => {
      const config = (g.config && typeof g.config === 'object' ? g.config : {}) as Record<string, unknown>;
      const questions = list(config.questions).map((q) => {
        const { categoryId, ...rest } = (q && typeof q === 'object' ? q : {}) as { categoryId?: unknown };
        const id = typeof categoryId === 'string' ? fn(categoryId) : undefined;
        return id ? { ...rest, categoryId: id } : rest;
      });
      const categories = list(config.categories).flatMap((c) => {
        const id = isCategory(c) ? fn(c.id) : undefined;
        return id ? [{ ...(c as Category), id }] : [];
      });
      return {
        ...g,
        config: { ...config, ...(Array.isArray(config.questions) ? { questions } : {}), ...(Array.isArray(config.categories) ? { categories } : {}) },
      };
    }),
  };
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
