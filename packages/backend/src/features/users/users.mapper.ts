import { UserDto } from '~/features/users/dto/user.dto.js';
import { UserModel } from '~/features/users/model/user.model.js';

export class UsersMapper {
  static toDto(model: UserModel): UserDto {
    return {
      id: model.id,
      name: model.name,
      createdAt: model.created_at,
      updatedAt: model.updated_at,
    };
  }
}
