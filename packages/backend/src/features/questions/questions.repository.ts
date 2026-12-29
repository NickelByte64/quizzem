import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterKnex } from '@nestjs-cls/transactional-adapter-knex';
import { Injectable } from '@nestjs/common';
import { type UUID } from 'node:crypto';
import { QuestionsConstants } from '~/features/questions/questions.constants.js';
import { type CreateQuestionModel } from '~/features/questions/model/create-question.model.js';
import { type UpdateQuestionModel } from '~/features/questions/model/update-question.model.js';
import { MEDIA_STATUSES } from '~/features/questions/model/enums/media-status.enum.js';
import { type QuestionMediaModel } from '~/features/questions/model/question-media.model.js';
import {
  type AnyQuestionModel,
  type QuestionModel,
} from '~/features/questions/model/question.model.js';

@Injectable()
export class QuestionsRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterKnex>,
  ) {}

  /** The questions of `userId`, oldest first, without deleted ones. */
  async list(userId: UUID): Promise<AnyQuestionModel[]> {
    const rows = await this.txHost
      .tx<QuestionModel>(QuestionsConstants.table)
      .where({ user_id: userId })
      .whereNull('deleted_at')
      .select('*')
      .orderBy('created_at');
    return rows as AnyQuestionModel[];
  }

  async create(model: CreateQuestionModel): Promise<UUID> {
    const [row] = await this.txHost
      .tx(QuestionsConstants.table)
      .insert(model)
      .returning<{ id: UUID }[]>('id');
    return row.id;
  }

  /**
   * Replaces the question with `id` if it belongs to `userId` and is not
   * deleted. Returns whether there was such a question.
   */
  async update(
    id: UUID,
    userId: UUID,
    model: UpdateQuestionModel,
  ): Promise<boolean> {
    const tx = this.txHost.tx;
    const count = await tx<QuestionModel>(QuestionsConstants.table)
      .where({ id, user_id: userId })
      .whereNull('deleted_at')
      .update({
        type: model.type,
        prompt: model.prompt,
        level: model.level,
        media_id: model.media_id,
        memorize: model.memorize,
        body: model.body,
        updated_at: tx.fn.now(),
      });
    return count > 0;
  }

  /**
   * Marks the question with `id` as deleted if it belongs to `userId` and is
   * not deleted yet. The row stays; every read leaves deleted ones out.
   * Returns whether there was such a question.
   */
  async softDelete(id: UUID, userId: UUID): Promise<boolean> {
    const tx = this.txHost.tx;
    const count = await tx<QuestionModel>(QuestionsConstants.table)
      .where({ id, user_id: userId })
      .whereNull('deleted_at')
      .update({ deleted_at: tx.fn.now() });
    return count > 0;
  }

  /**
   * The question with `id` if it belongs to `userId` and is not deleted.
   * Someone else's question is `null` too, so callers cannot tell it exists.
   */
  async findById(id: UUID, userId: UUID): Promise<AnyQuestionModel | null> {
    const row = await this.txHost
      .tx<QuestionModel>(QuestionsConstants.table)
      .where({ id, user_id: userId })
      .whereNull('deleted_at')
      .first();
    return (row as AnyQuestionModel | undefined) ?? null;
  }

  /** The media rows for `ids`, deleted ones included; unknown ids are left out. */
  async findMediaByIds(ids: UUID[]): Promise<QuestionMediaModel[]> {
    if (ids.length === 0) return [];
    return await this.txHost
      .tx<QuestionMediaModel>(QuestionsConstants.mediaTable)
      .whereIn('id', ids)
      .select('*');
  }

  /**
   * Of `ids`, those that belong to `userId`, are uploaded and not deleted.
   */
  async findUsableMediaIds(userId: UUID, ids: UUID[]): Promise<UUID[]> {
    if (ids.length === 0) return [];
    const rows = await this.txHost
      .tx<QuestionMediaModel>(QuestionsConstants.mediaTable)
      .whereIn('id', ids)
      .andWhere({ user_id: userId, status: MEDIA_STATUSES.READY })
      .whereNull('deleted_at')
      .select('id');
    return rows.map((row) => row.id);
  }
}
