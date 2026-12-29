import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type Knex } from 'knex';
import { ConfigUtils } from '~/core/config/config.utils.js';
import { KNEX_CONNECTION } from '~/core/db/knex.js';
import { seedUsers } from '~/database/seeds/001_seed-users.js';
import { seedQuestions } from '~/database/seeds/002_seed-questions.js';
import { SeedModule } from '~/database/seeds/seed.module.js';

const logger = new Logger('Seeder');

async function invokeAllSeedFiles(db: Knex) {
  await seedUsers(db, logger);
  await seedQuestions(db, logger);
}

async function seed(): Promise<void> {
  if (!ConfigUtils.isDevEnv()) {
    throw new Error('Seeding only runs with NODE_ENV=development.');
  }

  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['log', 'warn', 'error', 'debug'],
  });

  try {
    const db = app.get<Knex>(KNEX_CONNECTION);
    await db.transaction(async (trx) => {
      await invokeAllSeedFiles(trx);
    });
    logger.log(`Seeded data`);
  } finally {
    await app.close();
  }
}

await seed();
