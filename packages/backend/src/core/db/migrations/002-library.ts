import { randomUUID } from 'node:crypto';
import type { Knex } from 'knex';

const QUESTION_GAMES = new Set(['buzzer', 'choice', 'estimate', 'text']);

/** Question bank and task library: games reference them by id instead of holding copies. */
export async function up(db: Knex): Promise<void> {
  // Adopted from before Knex with these tables already (legacy v5).
  if (await db.schema.hasTable('questions')) return;
  await db.schema.createTable('questions', (t) => {
    t.string('id', 64).primary();
    t.string('type', 32).notNullable();
    t.text('prompt').notNullable();
    t.text('media_json');
    t.text('data_json').notNullable().defaultTo('{}');
    t.bigInteger('created_at').notNullable();
    t.bigInteger('updated_at').notNullable();
    t.bigInteger('deleted_at');
    t.index(['deleted_at', 'updated_at'], 'questions_list');
  });
  await db.schema.createTable('tasks', (t) => {
    t.string('id', 64).primary();
    t.text('title').notNullable();
    t.text('instructions').notNullable();
    t.string('timer', 16).notNullable();
    t.integer('seconds').notNullable();
    t.bigInteger('created_at').notNullable();
    t.bigInteger('updated_at').notNullable();
    t.bigInteger('deleted_at');
    t.index(['deleted_at', 'updated_at'], 'tasks_list');
  });
  await moveGameContentToLibrary(db);
}

export async function down(db: Knex): Promise<void> {
  await db.schema.dropTableIfExists('questions');
  await db.schema.dropTableIfExists('tasks');
}

/** Questions and physical tasks inside game configs → own rows; configs keep `questionIds` / `taskId`. */
async function moveGameContentToLibrary(db: Knex): Promise<void> {
  const now = Date.now();
  const games = await db('games').select<{ id: string; title: string; type: string; config_json: string }[]>('id', 'title', 'type', 'config_json');
  for (const game of games) {
    let config: Record<string, unknown>;
    try {
      config = JSON.parse(game.config_json) as Record<string, unknown>;
    } catch {
      config = {};
    }
    if (QUESTION_GAMES.has(game.type)) {
      const { questions, ...rest } = config;
      const questionIds: string[] = [];
      for (const q of Array.isArray(questions) ? (questions as Record<string, unknown>[]) : []) {
        const { id: _id, prompt, media, ...data } = q && typeof q === 'object' ? q : {};
        const id = randomUUID();
        await db('questions').insert({
          id,
          type: game.type,
          prompt: typeof prompt === 'string' ? prompt : '',
          media_json: media ? JSON.stringify(media) : null,
          data_json: JSON.stringify(data),
          created_at: now,
          updated_at: now,
        });
        questionIds.push(id);
      }
      await db('games')
        .where({ id: game.id })
        .update({ config_json: JSON.stringify({ ...rest, questionIds }) });
    } else if (game.type === 'physical') {
      const { instructions, timer, seconds, ...rest } = config;
      const taskId = randomUUID();
      await db('tasks').insert({
        id: taskId,
        title: game.title,
        instructions: typeof instructions === 'string' ? instructions : '',
        timer: typeof timer === 'string' ? timer : 'none',
        seconds: typeof seconds === 'number' ? seconds : 60,
        created_at: now,
        updated_at: now,
      });
      await db('games')
        .where({ id: game.id })
        .update({ config_json: JSON.stringify({ ...rest, taskId }) });
    }
  }
}
