import { HostDto } from '~/features/hosts/dto/host.dto.js';
import { HostModel } from '~/features/hosts/model/host.model.js';

export class HostsMapper {
  static toDto(model: HostModel): HostDto {
    return {
      id: model.id,
      name: model.name,
      password: model.password,
      createdAt: model.created_at,
      updatedAt: model.updated_at,
    };
  }
}
