import { Injectable, NotFoundException } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { CheckHostPinDto } from '~/features/hosts/dto/check-host-pin.dto.js';
import { CreateHostDto } from '~/features/hosts/dto/create-host.dto.js';
import { HostsRepository } from '~/features/hosts/hosts.repository.js';

@Injectable()
export class HostsService {
  constructor(
    private readonly hostsRepository: HostsRepository,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(dto: CreateHostDto): Promise<void> {
    const encryptedPin = await this.cryptoService.encrypt(dto.pin);
    await this.hostsRepository.create({ name: dto.name, pin: encryptedPin });
  }

  async checkPin(dto: CheckHostPinDto): Promise<boolean> {
    const host = await this.hostsRepository.findByName(dto.name);
    if (!host) throw new NotFoundException(`Host not found by id: ${dto.name}`);
    return await this.cryptoService.compare(dto.pin, host.pin);
  }
}
