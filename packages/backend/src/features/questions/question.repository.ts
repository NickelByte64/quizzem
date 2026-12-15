import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';

@Injectable()
export class QuestionsRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}
}
