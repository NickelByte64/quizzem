import { type UUID } from 'node:crypto';
import { type CreateQuestionBodyDto } from '~/features/questions/dto/create-question/create-question-body.dto.js';
import { type CreateQuestionMemorizeDto } from '~/features/questions/dto/create-question/create-question-memorize.dto.js';
import { type CreateQuestionDto } from '~/features/questions/dto/create-question/create-question.dto.js';
import { type UpdateQuestionDto } from '~/features/questions/dto/update-question/update-question.dto.js';
import { type CreateBuzzerBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-buzzer-body.dto.js';
import { type CreateChoiceBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-choice-body.dto.js';
import { type CreateEstimateBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-estimate-body.dto.js';
import { type CreateMapBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-map-body.dto.js';
import { type CreateMatchBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-match-body.dto.js';
import { type CreateOrderBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-order-body.dto.js';
import { type CreateQuestionItemDto } from '~/features/questions/dto/create-question/question-bodies/create-question-item.dto.js';
import { type CreateQuestionOrderItemDto } from '~/features/questions/dto/create-question/question-bodies/create-question-order-item.dto.js';
import { type CreateTextBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-text-body.dto.js';
import { type QuestionItemDto } from '~/features/questions/dto/question/question-bodies/question-item.dto.js';
import { type QuestionOrderItemDto } from '~/features/questions/dto/question/question-bodies/question-order-item.dto.js';
import { type QuestionBodyDto } from '~/features/questions/dto/question/question-body.dto.js';
import { type QuestionMediaDto } from '~/features/questions/dto/question/question-media.dto.js';
import { type QuestionMemorizeDto } from '~/features/questions/dto/question/question-memorize.dto.js';
import { type QuestionDto } from '~/features/questions/dto/question/question.dto.js';
import { type CreateQuestionModel } from '~/features/questions/model/create-question.model.js';
import { type UpdateQuestionModel } from '~/features/questions/model/update-question.model.js';
import {
  QUESTION_TYPES,
  type QuestionType,
} from '~/features/questions/model/enums/question-type.enum.js';
import { type QuestionBodyModelMap } from '~/features/questions/model/question-body.model.js';
import { type QuestionItemModel } from '~/features/questions/model/question-item.model.js';
import { QuestionMediaModel } from '~/features/questions/model/question-media.model.js';
import { type QuestionMemorizeModel } from '~/features/questions/model/question-memorize.model.js';
import { type QuestionOrderItemModel } from '~/features/questions/model/question-order-item.model.js';
import { type AnyQuestionModel } from '~/features/questions/model/question.model.js';
import { UserDto } from '~/features/users/dto/user.dto.js';

export class QuestionsMapper {
  /**
   * `media` are the rows for `mediaIds(question)`, loaded by the caller; a
   * missing one is left out of the list, its id still stands where it is used.
   */
  static toDto(
    question: AnyQuestionModel,
    user: UserDto,
    media: QuestionMediaModel[],
  ): QuestionDto {
    return {
      id: question.id,
      createdAt: question.created_at,
      updatedAt: question.updated_at,
      deletedAt: question.deleted_at,
      type: question.type,
      prompt: question.prompt ?? null,
      mediaId: question.media_id ?? null,
      level: question.level,
      memorize: question.memorize
        ? this.memorizeToDto(question.memorize)
        : null,
      body: this.bodyToDto(question),
      user,
      media: media.map((m) => this.mediaToDto(m)),
    };
  }

  /** Every media id the question refers to, once each, for loading its `media`. */
  static mediaIds(question: AnyQuestionModel): UUID[] {
    const ids = [question.media_id, question.memorize?.media_id];

    switch (question.type) {
      case QUESTION_TYPES.ORDER:
        ids.push(...(question.body.items ?? []).map((i) => i.media_id));
        break;
      case QUESTION_TYPES.MATCH:
        for (const p of question.body.pairs ?? []) {
          ids.push(p.left?.media_id, p.right?.media_id);
        }
        break;
    }

    return [...new Set(ids.filter((id): id is UUID => !!id))];
  }

  private static mediaToDto(media: QuestionMediaModel): QuestionMediaDto {
    return {
      id: media.id,
      createdAt: media.created_at,
      updatedAt: media.updated_at,
      deletedAt: media.deleted_at,
      kind: media.kind,
      status: media.status,
      mimeType: media.mime_type,
      sizeBytes: media.size_bytes,
      name: media.name ?? null,
    };
  }

  private static memorizeToDto(
    memorize: QuestionMemorizeModel,
  ): QuestionMemorizeDto {
    return {
      text: memorize.text ?? null,
      mediaId: memorize.media_id ?? null,
      seconds: memorize.seconds,
      where: memorize.where,
    };
  }

  private static itemToDto(item: QuestionItemModel): QuestionItemDto {
    return { text: item.text ?? null, mediaId: item.media_id ?? null };
  }

  private static orderItemToDto(
    item: QuestionOrderItemModel,
  ): QuestionOrderItemDto {
    return {
      text: item.text ?? null,
      mediaId: item.media_id ?? null,
      value: item.value ?? null,
    };
  }

  /**
   * Switching on `question.type` narrows `question.body`, so no casts. The body
   * comes from a JSON column: fields added later may be missing in old rows.
   */
  private static bodyToDto(question: AnyQuestionModel): QuestionBodyDto {
    switch (question.type) {
      case QUESTION_TYPES.BUZZER: {
        const { answer, reveal } = question.body;
        return {
          answer,
          reveal: reveal
            ? {
                kind: reveal.kind,
                seconds: reveal.seconds,
                steps: reveal.steps ?? [],
              }
            : null,
        };
      }
      case QUESTION_TYPES.CHOICE: {
        const { options, correct } = question.body;
        return { options, correct };
      }
      case QUESTION_TYPES.ESTIMATE: {
        const { answer, unit } = question.body;
        return { answer, unit: unit ?? null };
      }
      case QUESTION_TYPES.TEXT:
        return { answer: question.body.answer ?? null };
      case QUESTION_TYPES.MAP: {
        const { answer, label, aspect } = question.body;
        return {
          answer: { x: answer.x, y: answer.y },
          label: label ?? null,
          aspect,
        };
      }
      case QUESTION_TYPES.ORDER:
        return {
          items: question.body.items.map((i) => this.orderItemToDto(i)),
        };
      case QUESTION_TYPES.MATCH:
        return {
          pairs: question.body.pairs.map((p) => ({
            left: this.itemToDto(p.left),
            right: this.itemToDto(p.right),
          })),
        };
      default: {
        const unknown: never = question;
        throw new Error(
          `Unknown question type: ${(unknown as AnyQuestionModel).type}`,
        );
      }
    }
  }

  static toListDto(
    questions: AnyQuestionModel[],
    user: UserDto,
    media: QuestionMediaModel[],
  ): QuestionDto[] {
    const mediaById = new Map(media.map((m) => [m.id, m]));
    return questions.map((question) =>
      this.toDto(
        question,
        user,
        this.mediaIds(question)
          .map((id) => mediaById.get(id))
          .filter((m): m is QuestionMediaModel => m !== undefined),
      ),
    );
  }

  static toCreateModel(
    dto: CreateQuestionDto,
    body: CreateQuestionBodyDto,
    userId: UUID,
  ): CreateQuestionModel {
    return {
      user_id: userId,
      type: dto.type,
      prompt: dto.prompt ?? null,
      level: dto.level,
      media_id: dto.mediaId ?? null,
      memorize: dto.memorize ? this.memorizeToModel(dto.memorize) : null,
      body: this.bodyToModel(dto.type, body),
    };
  }

  static toUpdateModel(
    dto: UpdateQuestionDto,
    body: CreateQuestionBodyDto,
  ): UpdateQuestionModel {
    return {
      type: dto.type,
      prompt: dto.prompt ?? null,
      level: dto.level,
      media_id: dto.mediaId ?? null,
      memorize: dto.memorize ? this.memorizeToModel(dto.memorize) : null,
      body: this.bodyToModel(dto.type, body),
    };
  }

  private static memorizeToModel(
    dto: CreateQuestionMemorizeDto,
  ): QuestionMemorizeModel {
    return {
      text: dto.text ?? null,
      media_id: dto.mediaId ?? null,
      seconds: dto.seconds,
      where: dto.where,
    };
  }

  private static itemToModel(dto: CreateQuestionItemDto): QuestionItemModel {
    return { text: dto.text ?? null, media_id: dto.mediaId ?? null };
  }

  private static orderItemToModel(
    dto: CreateQuestionOrderItemDto,
  ): QuestionOrderItemModel {
    return {
      text: dto.text ?? null,
      media_id: dto.mediaId ?? null,
      value: dto.value ?? null,
    };
  }

  /** Copies only known fields, so nothing unvalidated ends up in the JSON column. */
  private static bodyToModel(
    type: QuestionType,
    body: CreateQuestionBodyDto,
  ): QuestionBodyModelMap[QuestionType] {
    switch (type) {
      case QUESTION_TYPES.BUZZER: {
        const b = body as CreateBuzzerBodyDto;
        return {
          answer: b.answer,
          reveal: b.reveal
            ? {
                kind: b.reveal.kind,
                seconds: b.reveal.seconds,
                steps: b.reveal.steps ?? [],
              }
            : null,
        };
      }
      case QUESTION_TYPES.CHOICE: {
        const b = body as CreateChoiceBodyDto;
        return { options: b.options, correct: b.correct };
      }
      case QUESTION_TYPES.ESTIMATE: {
        const b = body as CreateEstimateBodyDto;
        return { answer: b.answer, unit: b.unit ?? null };
      }
      case QUESTION_TYPES.TEXT: {
        const b = body as CreateTextBodyDto;
        return { answer: b.answer ?? null };
      }
      case QUESTION_TYPES.MAP: {
        const b = body as CreateMapBodyDto;
        return {
          answer: { x: b.answer.x, y: b.answer.y },
          label: b.label ?? null,
          aspect: b.aspect,
        };
      }
      case QUESTION_TYPES.ORDER: {
        const b = body as CreateOrderBodyDto;
        return { items: b.items.map((i) => this.orderItemToModel(i)) };
      }
      case QUESTION_TYPES.MATCH: {
        const b = body as CreateMatchBodyDto;
        return {
          pairs: b.pairs.map((p) => ({
            left: this.itemToModel(p.left),
            right: this.itemToModel(p.right),
          })),
        };
      }
    }
  }
}
