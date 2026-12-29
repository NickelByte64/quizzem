import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { type UUID } from 'node:crypto';
import { UuidParam } from '~/core/decorator/uuid-param.decorator.js';
import { CreateQuestionResponseDto } from '~/features/questions/dto/create-question/create-question-response.dto.js';
import { CreateQuestionDto } from '~/features/questions/dto/create-question/create-question.dto.js';
import { QuestionDto } from '~/features/questions/dto/question/question.dto.js';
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
}
