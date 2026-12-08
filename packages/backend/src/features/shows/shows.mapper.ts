import { ShowListItemDto } from '~/features/shows/dto/show-list-item.dto.js';
import { ShowListItemModel } from '~/features/shows/model/show-list-item.model.js';

export class ShowsMapper {
  static showListItemToDto(model: ShowListItemModel): ShowListItemDto {
    return {
      id: model.id,
      title: model.title,
      createdAt: model.created_at,
      updatedAt: model.updated_at,
    };
  }

  static showListItemToDtoList(models: ShowListItemModel[]): ShowListItemDto[] {
    return models.map((model) => this.showListItemToDto(model));
  }
}
