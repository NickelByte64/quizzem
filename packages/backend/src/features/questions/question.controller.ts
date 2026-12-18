import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CreateQuestionResponseDto } from '~/features/questions/dto/create-question-response.dto.js';
import { CreateQuestionDto } from '~/features/questions/dto/create-question.dto.js';
import { QuestionsService } from '~/features/questions/question.service.js';

@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  /** Returns the new question's id, so the editor can keep working on it. */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() dto: CreateQuestionDto,
  ): Promise<CreateQuestionResponseDto> {
    return { id: await this.questionsService.create(dto) };
  }
}
