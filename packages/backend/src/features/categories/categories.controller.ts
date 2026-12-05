import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, UseGuards } from '@nestjs/common';
import { type CategoryDoc, type CategoryInput, categoryInputSchema } from '@quizzem/shared';
import { HostPinGuard } from '../../core/auth/host-pin.guard.js';
import { ZodPipe } from '../../core/http/zod.pipe.js';
import { CategoriesService } from './categories.service.js';

/** Category CRUD. Deleting hides a category; questions and boards that use it keep working. */
@Controller('api/categories')
@UseGuards(HostPinGuard)
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(): Promise<CategoryDoc[]> {
    return this.categories.list();
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<CategoryDoc> {
    return found(await this.categories.get(id));
  }

  @Post()
  create(@Body(new ZodPipe(categoryInputSchema)) input: CategoryInput): Promise<CategoryDoc> {
    return this.categories.create(input);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body(new ZodPipe(categoryInputSchema)) input: CategoryInput): Promise<CategoryDoc> {
    return found(await this.categories.update(id, input));
  }

  @Delete(':id')
  @HttpCode(204)
  async delete(@Param('id') id: string): Promise<void> {
    if (!(await this.categories.delete(id))) throw new NotFoundException('Category not found.');
  }
}

function found<T>(value: T | undefined): T {
  if (!value) throw new NotFoundException('Category not found.');
  return value;
}
