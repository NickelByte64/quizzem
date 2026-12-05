import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  LEVELS,
  QUESTION_TYPES,
  type QuestionDoc,
  type QuestionInput,
  type QuestionListItem,
  type QuestionType,
  questionInputSchema,
} from '@quizzem/shared';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { ZodPipe } from '../../core/http/zod.pipe.js';
import { QuestionsService } from './questions.service.js';

/** Question bank CRUD. Deleting hides a question from the bank; shows that use it keep it. */
@Controller('api/questions')
@UseGuards(HostPinGuard)
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  /** `?q=` searches text and answers; `?type=`, `?category=` (an id or `none`) and `?level=` filter. */
  @Get()
  list(
    @Query('q') q?: unknown,
    @Query('type') type?: unknown,
    @Query('category') category?: unknown,
    @Query('level') level?: unknown,
  ): Promise<QuestionListItem[]> {
    const lvl = Number(level);
    return this.questions.list({
      q: typeof q === 'string' ? q : undefined,
      type: QUESTION_TYPES.includes(type as QuestionType) ? (type as QuestionType) : undefined,
      category: typeof category === 'string' && category ? category.slice(0, 64) : undefined,
      level: (LEVELS as readonly number[]).includes(lvl) ? lvl : undefined,
    });
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<QuestionDoc> {
    return found(await this.questions.get(id));
  }

  @Post()
  create(@Body(new ZodPipe(questionInputSchema)) input: QuestionInput): Promise<QuestionDoc> {
    return this.questions.create(input);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body(new ZodPipe(questionInputSchema)) input: QuestionInput): Promise<QuestionDoc> {
    return found(await this.questions.update(id, input));
  }

  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string): Promise<QuestionDoc> {
    return found(await this.questions.duplicate(id));
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    if (!(await this.questions.delete(id))) throw new NotFoundException('Question not found.');
  }
}

function found<T>(value: T | undefined): T {
  if (!value) throw new NotFoundException('Question not found.');
  return value;
}
