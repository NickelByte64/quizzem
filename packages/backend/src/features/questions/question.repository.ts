import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { type UUID } from 'node:crypto';
import {
  QUESTION_CATEGORIES_TABLE,
  QUESTION_MEDIA_TABLE,
  QUESTIONS_TABLE,
} from '~/core/db/migrations/migrations/006_create-questions.js';
import { type CreateQuestionModel } from '~/features/questions/model/create-question.model.js';
import { MEDIA_STATUSES } from '~/features/questions/model/enums/media-status.enum.js';
import { type QuestionMediaModel } from '~/features/questions/model/question-media.model.js';

@Injectable()
export class QuestionsRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  async create(model: CreateQuestionModel): Promise<UUID> {
    const [row] = await this.txHost
      .tx(QUESTIONS_TABLE)
      .insert(model)
      .returning<{ id: UUID }[]>('id');
    return row.id;
  }

  /**
   * Of `ids`, those that belong to `userId`, are uploaded and not deleted.
   */
  async findUsableMediaIds(userId: UUID, ids: UUID[]): Promise<UUID[]> {
    if (ids.length === 0) return [];
    const rows = await this.txHost
      .tx<QuestionMediaModel>(QUESTION_MEDIA_TABLE)
      .whereIn('id', ids)
      .andWhere({ user_id: userId, status: MEDIA_STATUSES.READY })
      .whereNull('deleted_at')
      .select('id');
    return rows.map((row) => row.id);
  }

  // TODO: Refactor to use in category repository
  async categoryExists(id: UUID): Promise<boolean> {
    const row = await this.txHost
      .tx(QUESTION_CATEGORIES_TABLE)
      .where({ id })
      .first('id');
    return row !== undefined;
  }
}
