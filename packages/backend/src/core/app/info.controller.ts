import { Controller, Get } from '@nestjs/common';
import { lanIps } from './lan.js';

/** Public: the screen asks where phones can reach this PC (join URL / QR code). */
@Controller('api/info')
export class InfoController {
  @Get()
  info(): { lanIps: string[] } {
    return { lanIps: lanIps() };
  }
}
