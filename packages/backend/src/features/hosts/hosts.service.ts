import { Injectable, NotFoundException } from '@nestjs/common';
import { CryptoService } from '~/core/crypto/crypto.service.js';
import { CheckHostPinDto } from '~/features/hosts/dto/check-host-pin.dto.js';
import { CreateHostDto } from '~/features/hosts/dto/create-host.dto.js';
import { HostDto } from '~/features/hosts/dto/host.dto.js';
import { HostsMapper } from '~/features/hosts/hosts.mapper.js';
import { HostsRepository } from '~/features/hosts/hosts.repository.js';

@Injectable()
export class HostsService {
  constructor(
    private readonly hostsRepository: HostsRepository,
    private readonly cryptoService: CryptoService,
  ) {}

  async create(dto: CreateHostDto): Promise<HostDto | null> {
    const host = await this.hostsRepository.create(dto);
    return host ? HostsMapper.toDto(host) : null;
  }

  async findByName(name: string): Promise<HostDto | null> {
    const host = await this.hostsRepository.findByName(name);
    if (!host) return null;
    return HostsMapper.toDto(host);
  }

  async checkPin(dto: CheckHostPinDto): Promise<boolean> {
    const host = await this.hostsRepository.findByName(dto.name);
    if (!host) throw new NotFoundException(`Host not found by id: ${dto.name}`);
    return await this.cryptoService.compare(dto.pin, host.password);
  }

  async verifyCredentials(
    name: string,
    password: string,
  ): Promise<HostDto | null> {
    const host = await this.hostsRepository.findByName(name);
    if (!host) return null;

    const matches = await this.cryptoService.compare(password, host.password);
    return matches ? HostsMapper.toDto(host) : null;
  }
}
