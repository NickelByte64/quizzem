import { SessionDto } from '~/features/session/dto/session.dto.js';
import { SessionHostModel } from '~/features/session/model/session-host.model.js';

export class SessionMapper {
  static sessionHostModelToSessionDto(model: SessionHostModel): SessionDto {
    return {
      id: model.session_id,
      createdAt: model.session_created_at,
      expiresAt: model.session_expires_at,
      host: {
        id: model.host_id,
        name: model.host_name,
        createdAt: model.host_created_at,
        updatedAt: model.host_updated_at,
      },
    };
  }
}
