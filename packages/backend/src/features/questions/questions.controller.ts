import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
} from '@nestjs/common';
import { type UUID } from 'node:crypto';
import { UuidParam } from '~/core/decorator/uuid-param.decorator.js';
import { CreateQuestionResponseDto } from '~/features/questions/dto/create-question/create-question-response.dto.js';
import { CreateQuestionDto } from '~/features/questions/dto/create-question/create-question.dto.js';
import { QuestionDto } from '~/features/questions/dto/question/question.dto.js';
import { UpdateQuestionDto } from '~/features/questions/dto/update-question/update-question.dto.js';
import { QuestionsService } from '~/features/questions/questions.service.js';

@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Get()
  async list(): Promise<QuestionDto[]> {
    return await this.questionsService.list();
  }

  @Get(':id')
  async get(@UuidParam('id') id: UUID): Promise<QuestionDto> {
    return await this.questionsService.get(id);
  }

  /** Returns the new question's id, so the editor can keep working on it. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateQuestionDto,
  ): Promise<CreateQuestionResponseDto> {
    return { id: await this.questionsService.create(dto) };
  }

  /** Replaces the whole question with `dto`. */
  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @UuidParam('id') id: UUID,
    @Body() dto: UpdateQuestionDto,
  ): Promise<void> {
    await this.questionsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@UuidParam('id') id: UUID): Promise<void> {
    await this.questionsService.delete(id);
  }
}
