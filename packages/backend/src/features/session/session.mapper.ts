import { SessionDto } from '~/features/session/dto/session.dto.js';
import { SessionUserModel } from '~/features/session/model/session-user.model.js';

export class SessionMapper {
  static sessionUserModelToSessionDto(model: SessionUserModel): SessionDto {
    return {
      id: model.session_id,
      createdAt: model.session_created_at,
      expiresAt: model.session_expires_at,
      user: {
        id: model.user_id,
        name: model.user_name,
        createdAt: model.user_created_at,
        updatedAt: model.user_updated_at,
      },
    };
  }
}
