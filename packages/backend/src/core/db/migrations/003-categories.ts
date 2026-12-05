import type { Knex } from 'knex';
import { DEFAULT_CATEGORIES } from '@quizzem/shared';

/** Question categories (with the default ones) and a category + difficulty level per question. */
export async function up(db: Knex): Promise<void> {
  await db.schema.createTable('categories', (t) => {
    t.string('id', 64).primary();
    t.string('name', 40).notNullable();
    t.string('color', 7).notNullable();
    t.string('emoji', 8);
    t.integer('position').notNullable();
    t.bigInteger('created_at').notNullable();
    t.bigInteger('updated_at').notNullable();
    t.bigInteger('deleted_at');
  });
  const now = Date.now();
  await db('categories').insert(
    DEFAULT_CATEGORIES.map((c, position) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      emoji: c.emoji ?? null,
      position,
      created_at: now,
      updated_at: now,
    })),
  );
  await db.schema.alterTable('questions', (t) => {
    t.string('category_id', 64);
    t.integer('level').notNullable().defaultTo(1);
    t.index(['category_id', 'level'], 'questions_category');
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.alterTable('questions', (t) => {
    t.dropIndex(['category_id', 'level'], 'questions_category');
  });
  await db.schema.alterTable('questions', (t) => {
    t.dropColumn('category_id');
    t.dropColumn('level');
  });
  await db.schema.dropTableIfExists('categories');
}
