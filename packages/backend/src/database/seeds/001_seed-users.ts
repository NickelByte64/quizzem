import { Logger } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { type Knex } from 'knex';
import { UsersConstants } from '~/features/users/users.constants.js';
import { UserModel } from '~/features/users/model/user.model.js';

const SEED_USERS_DATA: UserModel[] = [
  {
    id: '081d6cd5-03ff-4e50-b58b-c5cb3ee1e3e4',
    name: 'Bobby',
    created_at: new Date(),
    password: 'Password1234!',
    updated_at: null,
  },
  {
    id: '1e1177e2-a738-4f72-954d-a664fc3866a4',
    name: 'Kalle',
    created_at: new Date(),
    password: 'Password1234!',
    updated_at: null,
  },
  {
    id: 'd1909e86-2ff0-4fd5-a6a1-507feb113d1b',
    name: 'Nickels',
    created_at: new Date(),
    password: 'Password1234!',
    updated_at: null,
  },
];

// Same cost as CryptoService, so sign-in compares it the same way.
const SALT_ROUNDS = 10;

async function seedUser(db: Knex, user: UserModel): Promise<void> {
  const existing = await db<UserModel>(UsersConstants.table)
    .whereRaw('lower(name) = lower(?)', [user.name])
    .first('id');
  if (existing) return;

  const password = await bcrypt.hash(user.password, SALT_ROUNDS);
  await db<UserModel>(UsersConstants.table).insert({
    id: user.id,
    name: user.name,
    password,
  });
}

export async function seedUsers(db: Knex, logger: Logger): Promise<void> {
  logger.debug('Start seeding users');

  for (const user of SEED_USERS_DATA) {
    // oxlint-disable-next-line no-await-in-loop -- one transaction is one connection: queries must not overlap
    await seedUser(db, user); // NOSONAR: sequential on purpose, see above
  }

  logger.debug('Finished seeding users');
}
