import { Injectable } from '@nestjs/common';
import { CreateShowInputDto } from '~/features/shows/dto/create-show-input.dto.js';
import { ShowListItemDto } from '~/features/shows/dto/show-list-item.dto.js';
import { ShowsMapper } from '~/features/shows/shows.mapper.js';
import { ShowsRepository } from '~/features/shows/shows.repository.js';

@Injectable()
export class ShowsService {
  constructor(private readonly showsRepository: ShowsRepository) {}

  async list(): Promise<ShowListItemDto[]> {
    const showsModel = await this.showsRepository.list();
    return ShowsMapper.showListItemToDtoList(showsModel);
  }

  async create(dto: CreateShowInputDto): Promise<void> {
    return await this.showsRepository.create(dto);
  }
}
