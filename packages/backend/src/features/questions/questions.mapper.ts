import { type UUID } from 'node:crypto';
import { type CreateQuestionBodyDto } from '~/features/questions/dto/create-question-body.dto.js';
import { type CreateQuestionMemorizeDto } from '~/features/questions/dto/create-question-memorize.dto.js';
import { type CreateQuestionDto } from '~/features/questions/dto/create-question.dto.js';
import { type BuzzerBodyDto } from '~/features/questions/dto/question-bodies/buzzer-body.dto.js';
import { type ChoiceBodyDto } from '~/features/questions/dto/question-bodies/choice-body.dto.js';
import { type EstimateBodyDto } from '~/features/questions/dto/question-bodies/estimate-body.dto.js';
import { type MapBodyDto } from '~/features/questions/dto/question-bodies/map-body.dto.js';
import { type MatchBodyDto } from '~/features/questions/dto/question-bodies/match-body.dto.js';
import { type OrderBodyDto } from '~/features/questions/dto/question-bodies/order-body.dto.js';
import {
  type QuestionItemDto,
  type QuestionOrderItemDto,
} from '~/features/questions/dto/question-bodies/question-item.dto.js';
import { TextBodyDto } from '~/features/questions/dto/question-bodies/text-body.dto.js';
import { type CreateQuestionModel } from '~/features/questions/model/create-question.model.js';
import {
  QUESTION_TYPES,
  type QuestionType,
} from '~/features/questions/model/enums/question-type.enum.js';
import { type QuestionBodyMap } from '~/features/questions/model/question-body.model.js';
import { type QuestionItemModel } from '~/features/questions/model/question-item.model.js';
import { type QuestionMemorizeModel } from '~/features/questions/model/question-memorize.model.js';
import { type QuestionOrderItemModel } from '~/features/questions/model/question-order-item.model.js';

export class QuestionsMapper {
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
      category_id: dto.categoryId ?? null,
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

  private static itemToModel(dto: QuestionItemDto): QuestionItemModel {
    return { text: dto.text ?? null, media_id: dto.mediaId ?? null };
  }

  private static orderItemToModel(
    dto: QuestionOrderItemDto,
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
  ): QuestionBodyMap[QuestionType] {
    switch (type) {
      case QUESTION_TYPES.BUZZER: {
        const b = body as BuzzerBodyDto;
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
        const b = body as ChoiceBodyDto;
        return { options: b.options, correct: b.correct };
      }
      case QUESTION_TYPES.ESTIMATE: {
        const b = body as EstimateBodyDto;
        return { answer: b.answer, unit: b.unit ?? null };
      }
      case QUESTION_TYPES.TEXT: {
        const b = body as TextBodyDto;
        return { answer: b.answer ?? null };
      }
      case QUESTION_TYPES.MAP: {
        const b = body as MapBodyDto;
        return {
          answer: { x: b.answer.x, y: b.answer.y },
          label: b.label ?? null,
          aspect: b.aspect,
        };
      }
      case QUESTION_TYPES.ORDER: {
        const b = body as OrderBodyDto;
        return { items: b.items.map((i) => this.orderItemToModel(i)) };
      }
      case QUESTION_TYPES.MATCH: {
        const b = body as MatchBodyDto;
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
