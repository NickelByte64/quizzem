import { Controller } from '@nestjs/common';
import { HostsService } from '~/features/hosts/hosts.service.js';

@Controller('hosts')
export class HostsController {
  constructor(private readonly hostsService: HostsService) {}
}
