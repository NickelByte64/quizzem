import {
  Injectable,
  Logger,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import { CheckHostPinDto } from '~/features/hosts/dto/check-host-pin.dto.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Injectable()
export class HostsGuard implements CanActivate {
  constructor(
    private readonly hostService: HostsService,
    private readonly logger: Logger,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request>();

    const credentials = plainToInstance(CheckHostPinDto, {
      name: req.headers['x-host-name'],
      pin: req.headers['x-host-pin'],
    });

    const errors = await validate(credentials);

    if (errors.length > 0) {
      const messages = errors.flatMap((error) =>
        Object.values(error.constraints ?? {}),
      );
      throw new UnauthorizedException(messages);
    }

    return await this.hostService.checkPin(credentials);
  }
}
