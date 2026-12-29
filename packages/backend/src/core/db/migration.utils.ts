import { type Knex } from 'knex';

/**
 * Common columns that are shared between many models.
 *
 * @see QuizzemModel
 */
function addQuizzemColumns(db: Knex, t: Knex.CreateTableBuilder): void {
  t.uuid('id').defaultTo(db.fn.uuid()).primary();
  t.datetime('created_at').defaultTo(db.fn.now());
  t.datetime('updated_at').nullable();
  t.datetime('deleted_at').nullable();
}

export const MigrationUtils = { addQuizzemColumns };
