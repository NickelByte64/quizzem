import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller.js';
import { CategoryRepository, KnexCategoryRepository } from './categories.repository.js';
import { CategoriesService } from './categories.service.js';

/** Question categories. Other features use CategoriesService only. */
@Module({
  controllers: [CategoriesController],
  providers: [{ provide: CategoryRepository, useClass: KnexCategoryRepository }, CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
