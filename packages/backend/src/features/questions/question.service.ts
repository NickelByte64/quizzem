import { Transactional } from '@nestjs-cls/transactional';
import { Injectable } from '@nestjs/common';
import { type ClassConstructor, plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { type UUID } from 'node:crypto';
import { ErrorsService } from '~/core/errors/errors.service.js';
import { AuthContextService } from '~/features/auth-context/auth-context.service.js';
import {
  CREATE_QUESTION_BODY_DTOS,
  type CreateQuestionBodyDto,
} from '~/features/questions/dto/create-question/create-question-body.dto.js';
import { type CreateQuestionDto } from '~/features/questions/dto/create-question/create-question.dto.js';
import { type CreateBuzzerBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-buzzer-body.dto.js';
import { type CreateChoiceBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-choice-body.dto.js';
import { type CreateMatchBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-match-body.dto.js';
import { type CreateOrderBodyDto } from '~/features/questions/dto/create-question/question-bodies/create-order-body.dto.js';
import { QuestionDto } from '~/features/questions/dto/question/question.dto.js';
import { QUESTION_TYPES } from '~/features/questions/model/enums/question-type.enum.js';
import { QuestionsRepository } from '~/features/questions/question.repository.js';
import { QuestionsMapper } from '~/features/questions/questions.mapper.js';
import { type MediaRef } from '~/features/questions/types/media-ref.type.js';
import { UsersService } from '~/features/users/users.service.js';

@Injectable()
export class QuestionsService {
  constructor(
    private readonly questionsRepository: QuestionsRepository,
    private readonly authContext: AuthContextService,
    private readonly errorsService: ErrorsService,
    private readonly usersService: UsersService,
  ) {}

  async list(): Promise<QuestionDto[]> {
    const user = this.authContext.user;
    if (!user) throw this.errorsService.notFound('User not found.');

    const questions = await this.questionsRepository.list(user.id);
    if (questions.length === 0) return [];

    const mediaIds = [
      ...new Set(questions.flatMap((q) => QuestionsMapper.mediaIds(q))),
    ];
    const media = await this.questionsRepository.findMediaByIds(mediaIds);

    return QuestionsMapper.toListDto(questions, user, media);
  }

  async get(id: UUID): Promise<QuestionDto> {
    const user = this.authContext.user;
    if (!user) throw this.errorsService.notFound('User not found.');

    const question = await this.questionsRepository.findById(id);
    if (!question) throw this.errorsService.notFound('Question not found.');

    const media = await this.questionsRepository.findMediaByIds(
      QuestionsMapper.mediaIds(question),
    );

    return QuestionsMapper.toDto(question, user, media);
  }

  @Transactional()
  async create(dto: CreateQuestionDto): Promise<UUID> {
    const userId = this.authContext.userId;
    const body = await this.validateBody(dto);

    this.checkBodyRules(dto, body);
    await this.checkMedia(userId, this.collectMediaRefs(dto, body));

    if (
      dto.categoryId &&
      // TODO: must be refactored to a CategoryService
      !(await this.questionsRepository.categoryExists(dto.categoryId))
    ) {
      throw this.errorsService.invalid('Category not found.', 'categoryId');
    }

    return await this.questionsRepository.create(
      QuestionsMapper.toCreateModel(dto, body, userId),
    );
  }

  /**
   * Validates `body` against the DTO class for the question's `type`.
   */
  private async validateBody(
    dto: CreateQuestionDto,
  ): Promise<CreateQuestionBodyDto> {
    const bodyClass: ClassConstructor<CreateQuestionBodyDto> =
      CREATE_QUESTION_BODY_DTOS[dto.type];
    const body = plainToInstance(bodyClass, dto.body);
    const errors = await validate(body, { whitelist: true });

    if (errors.length > 0) {
      const { path, message } = this.firstError(errors, 'body');
      throw this.errorsService.invalid(message, path);
    }

    return body;
  }

  /**
   * Rules that span several fields, which the decorators cannot express.
   */
  private checkBodyRules(
    dto: CreateQuestionDto,
    body: CreateQuestionBodyDto,
  ): void {
    if (dto.type === QUESTION_TYPES.CHOICE) {
      const b = body as CreateChoiceBodyDto;
      if (b.correct >= b.options.length) {
        throw this.errorsService.invalid(
          'correct must be an index into options.',
          'body.correct',
        );
      }
    }
    if (dto.type === QUESTION_TYPES.BUZZER) {
      const b = body as CreateBuzzerBodyDto;
      if (b.reveal && !dto.mediaId) {
        throw this.errorsService.invalid(
          'A reveal needs the question to have media.',
          'body.reveal',
        );
      }
    }
  }

  private collectMediaRefs(
    dto: CreateQuestionDto,
    body: CreateQuestionBodyDto,
  ): MediaRef[] {
    const refs: MediaRef[] = [];
    const add = (id: UUID | null | undefined, field: string) => {
      if (id) refs.push({ id, field });
    };

    add(dto.mediaId, 'mediaId');
    add(dto.memorize?.mediaId, 'memorize.mediaId');
    if (dto.type === QUESTION_TYPES.ORDER) {
      (body as CreateOrderBodyDto).items.forEach((item, i) =>
        add(item.mediaId, `body.items.${i}.mediaId`),
      );
    }
    if (dto.type === QUESTION_TYPES.MATCH) {
      (body as CreateMatchBodyDto).pairs.forEach((pair, i) => {
        add(pair.left.mediaId, `body.pairs.${i}.left.mediaId`);
        add(pair.right.mediaId, `body.pairs.${i}.right.mediaId`);
      });
    }
    return refs;
  }

  /**
   * Every referenced media must be the user's own and fully uploaded.
   */
  private async checkMedia(userId: UUID, refs: MediaRef[]): Promise<void> {
    const ids = [...new Set(refs.map((ref) => ref.id))];
    const usable = new Set(
      await this.questionsRepository.findUsableMediaIds(userId, ids),
    );
    const bad = refs.find((ref) => !usable.has(ref.id));
    if (bad) {
      throw this.errorsService.invalid(
        'Media not found or not uploaded yet.',
        bad.field,
      );
    }
  }

  private firstError(
    errors: ValidationError[],
    prefix: string,
  ): { path: string; message: string } {
    const error = errors[0];
    const path = `${prefix}.${error.property}`;

    if (error.children?.length) return this.firstError(error.children, path);

    const message = Object.values(error.constraints ?? {})[0] ?? 'is invalid';
    return { path, message };
  }
}
