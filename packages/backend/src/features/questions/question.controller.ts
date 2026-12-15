import { Controller } from '@nestjs/common';
import { QuestionsService } from '~/features/questions/question.service.js';

@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}
}
