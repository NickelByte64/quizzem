import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { QuestionOrderItemDto } from '~/features/questions/dto/question-bodies/question-item.dto.js';

export class OrderBodyDto {
  /** In the correct order. */
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => QuestionOrderItemDto)
  items: QuestionOrderItemDto[];
}
