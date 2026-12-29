import { type Knex } from 'knex';

const QUESTIONS_TABLE = 'questions';
const QUESTION_CATEGORIES_TABLE = 'question_categories';

export async function up(db: Knex): Promise<void> {
  await db.schema.alterTable(QUESTIONS_TABLE, (t) => {
    t.dropColumn('category_id');
  });

  await db.schema.dropTableIfExists(QUESTION_CATEGORIES_TABLE);
}

export async function down(db: Knex): Promise<void> {
  await db.schema.createTable(QUESTION_CATEGORIES_TABLE, (t) => {
    t.uuid('id').defaultTo(db.fn.uuid()).primary();
  });

  await db.schema.alterTable(QUESTIONS_TABLE, (t) => {
    t.uuid('category_id')
      .nullable()
      .references('id')
      .inTable(QUESTION_CATEGORIES_TABLE)
      .onDelete('SET NULL')
      .index();
  });
}
