import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { DEFAULT_JOKER, type GameType, type JokerSetting, type ShowTeam } from '@quizzem/shared';
import { KNEX } from '../../core/db/knex.js';

/** A game as stored: its config references library items (`questionIds`, `taskId`) instead of holding them. */
export interface StoredGame {
  id?: string;
  title: string;
  description?: string;
  type: GameType;
  config: Record<string, unknown>;
}

export interface NewShow {
  title: string;
  teams: ShowTeam[];
  /** `id` keeps a game's id on update (if it belongs to the show). */
  games: StoredGame[];
  joker: JokerSetting;
}

export interface StoredShow extends NewShow {
  id: string;
  updatedAt: number;
  games: (StoredGame & { id: string })[];
}

/** Storage interface; abstract class so it doubles as the Nest DI token. */
export abstract class ShowRepository {
  abstract create(show: NewShow): Promise<StoredShow>;
  abstract get(id: string): Promise<StoredShow | undefined>;
  /** Oldest first; without deleted shows. */
  abstract list(): Promise<{ id: string; title: string; games: number; updatedAt: number }[]>;
  /** Replaces title, teams and games. undefined if the show doesn't exist. */
  abstract update(id: string, show: NewShow): Promise<StoredShow | undefined>;
  /** Hides the show; matches played with it stay in history. */
  abstract delete(id: string): Promise<boolean>;
}

type Row = Record<string, unknown>;

/** SQLite or Postgres via Knex. */
@Injectable()
export class KnexShowRepository extends ShowRepository {
  constructor(@Inject(KNEX) private readonly db: Knex) {
    super();
  }

  async create(show: NewShow): Promise<StoredShow> {
    const id = randomUUID();
    const now = Date.now();
    await this.db.transaction(async (trx) => {
      await trx('shows').insert({ id, title: show.title, settings_json: settingsJson(show), created_at: now, updated_at: now });
      await insertParts(trx, id, show, new Set());
    });
    return (await this.get(id))!;
  }

  async update(id: string, show: NewShow): Promise<StoredShow | undefined> {
    const updated = await this.db.transaction(async (trx) => {
      const changed = await trx('shows')
        .where({ id })
        .whereNull('deleted_at')
        .update({ title: show.title, settings_json: settingsJson(show), updated_at: Date.now() });
      if (changed === 0) return false;
      const own = new Set(await trx('games').where({ show_id: id }).pluck<string[]>('id'));
      await trx('teams').where({ show_id: id }).delete();
      await trx('games').where({ show_id: id }).delete();
      await insertParts(trx, id, show, own);
      return true;
    });
    return updated ? this.get(id) : undefined;
  }

  async delete(id: string): Promise<boolean> {
    return (await this.db('shows').where({ id }).whereNull('deleted_at').update({ deleted_at: Date.now() })) > 0;
  }

  async get(id: string): Promise<StoredShow | undefined> {
    const show = await this.db('shows').select('id', 'title', 'settings_json', 'updated_at').where({ id }).whereNull('deleted_at').first<Row | undefined>();
    if (!show) return undefined;
    const teams: Row[] = await this.db('teams').select('id', 'name', 'color').where({ show_id: id }).orderBy('position');
    const games: Row[] = await this.db('games').select('id', 'title', 'description', 'type', 'config_json').where({ show_id: id }).orderBy('position');
    return {
      id: show.id as string,
      title: show.title as string,
      updatedAt: Number(show.updated_at),
      joker: readSettings(show.settings_json).joker,
      teams: teams.map((t) => ({ id: t.id as string, name: t.name as string, color: t.color as string })),
      games: games.map((g) => ({
        id: g.id as string,
        title: g.title as string,
        description: (g.description as string | null) ?? undefined,
        type: g.type as GameType,
        config: JSON.parse(g.config_json as string) as Record<string, unknown>,
      })),
    };
  }

  async list(): Promise<{ id: string; title: string; games: number; updatedAt: number }[]> {
    const rows: Row[] = await this.db('shows as s')
      .select('s.id', 's.title', 's.updated_at')
      .select(this.db('games as g').count('*').whereRaw('g.show_id = s.id').as('games'))
      .whereNull('s.deleted_at')
      .orderBy('s.created_at');
    return rows.map((r) => ({ id: r.id as string, title: r.title as string, games: Number(r.games), updatedAt: Number(r.updated_at) }));
  }
}

const settingsJson = (show: NewShow) => JSON.stringify({ joker: show.joker });

/** Settings as stored; shows saved before settings existed get the defaults. */
function readSettings(json: unknown): { joker: JokerSetting } {
  const raw = typeof json === 'string' ? (JSON.parse(json) as { joker?: Partial<JokerSetting> }) : {};
  return { joker: { ...DEFAULT_JOKER, ...raw.joker } };
}

/** Teams and games of a show. Game ids are kept only if they already belong to it (`own`). */
async function insertParts(trx: Knex.Transaction, showId: string, show: NewShow, own: Set<string>): Promise<void> {
  if (show.teams.length) {
    await trx('teams').insert(show.teams.map((t, i) => ({ show_id: showId, id: t.id, position: i, name: t.name, color: t.color })));
  }
  if (show.games.length) {
    await trx('games').insert(
      show.games.map((g, i) => ({
        id: g.id && own.has(g.id) ? g.id : randomUUID(),
        show_id: showId,
        position: i,
        title: g.title,
        description: g.description ?? null,
        type: g.type,
        config_json: JSON.stringify(g.config),
      })),
    );
  }
}
