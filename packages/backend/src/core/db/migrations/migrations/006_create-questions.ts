import { type Knex } from 'knex';
import { MigrationUtils } from '~/core/db/migrations/migration.utils.js';
import { USERS_TABLE } from '~/core/db/migrations/migrations/005_rename-hosts-to-user.js';

export const QUESTIONS_TABLE = 'questions';
export const QUESTION_MEDIA_TABLE = 'question_media';
export const QUESTION_CATEGORIES_TABLE = 'question_categories';

const QUESTION_TYPES = [
  'BUZZER',
  'CHOICE',
  'ESTIMATE',
  'TEXT',
  'MAP',
  'ORDER',
  'MATCH',
];
const MEDIA_KINDS = ['IMAGE', 'AUDIO', 'VIDEO'];
const MEDIA_STATUSES = ['PENDING', 'READY'];

export async function up(db: Knex): Promise<void> {
  /**
   * Metadata only: the file lives in object storage under a key derived from id.
   */
  await db.schema.createTable(QUESTION_MEDIA_TABLE, (t) => {
    MigrationUtils.addQuizzemColumns(db, t);
    t.uuid('user_id')
      .notNullable()
      .references('id')
      .inTable(USERS_TABLE)
      .onDelete('CASCADE')
      .index();
    t.enum('kind', MEDIA_KINDS).notNullable();
    t.enum('status', MEDIA_STATUSES).notNullable().defaultTo('PENDING');
    t.string('mime_type', 255).notNullable();
    // integer (up to ~2 GB) rather than bigint, which pg returns as a string
    t.integer('size_bytes').notNullable();
    t.string('name', 1000).nullable();
  });

  /**
   * Just create the table with the id for now.
   * TODO: Categories will be implemented later.
   */
  await db.schema.createTable(QUESTION_CATEGORIES_TABLE, (t) => {
    t.uuid('id').defaultTo(db.fn.uuid()).primary();
  });

  await db.schema.createTable(QUESTIONS_TABLE, (t) => {
    MigrationUtils.addQuizzemColumns(db, t);
    t.enum('type', QUESTION_TYPES).notNullable();
    t.string('prompt', 1000).nullable();
    t.smallint('level').notNullable();
    t.uuid('media_id')
      .nullable()
      .references('id')
      .inTable(QUESTION_MEDIA_TABLE)
      .onDelete('SET NULL')
      .index();
    t.uuid('category_id')
      .nullable()
      .references('id')
      .inTable(QUESTION_CATEGORIES_TABLE)
      .onDelete('SET NULL')
      .index();
    t.jsonb('memorize').nullable();
    t.jsonb('body').notNullable();
    t.uuid('user_id')
      .notNullable()
      .references('id')
      .inTable(USERS_TABLE)
      .onDelete('CASCADE')
      .index();
    // a question without a prompt is only media, so it needs one or the other
    t.check(
      '?? IS NOT NULL OR ?? IS NOT NULL',
      ['prompt', 'media_id'],
      'questions_prompt_or_media',
    );
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.dropTableIfExists(QUESTIONS_TABLE);
  await db.schema.dropTableIfExists(QUESTION_MEDIA_TABLE);
  await db.schema.dropTableIfExists(QUESTION_CATEGORIES_TABLE);
}
