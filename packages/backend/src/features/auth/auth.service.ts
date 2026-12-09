import { Injectable } from '@nestjs/common';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Injectable()
export class AuthService {
  constructor(private readonly hostsService: HostsService) {}

  async signIn(dto: SignInDto): Promise<void> {
    return await this.hostsService.create(dto);
  }
}
