import { Injectable } from '@nestjs/common';
import { QuestionsRepository } from '~/features/questions/question.repository.js';

@Injectable()
export class QuestionsService {
  constructor(private readonly questionsRepository: QuestionsRepository) {}
}
