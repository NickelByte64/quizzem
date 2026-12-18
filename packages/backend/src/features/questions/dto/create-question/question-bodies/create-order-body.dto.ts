import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { CreateQuestionOrderItemDto } from '~/features/questions/dto/create-question/question-bodies/create-question-order-item.dto.js';

export class CreateOrderBodyDto {
  /** In the correct order. */
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionOrderItemDto)
  items: CreateQuestionOrderItemDto[];
}
