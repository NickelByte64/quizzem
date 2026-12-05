import { Controller, Get } from '@nestjs/common';
import { lanIps } from './lan.js';

/** Public: the screen asks where phones can reach this PC (join URL / QR code). `app` tells a second start that Quizzem runs here. */
@Controller('api/info')
export class InfoController {
  @Get()
  info(): { app: 'quizzem'; lanIps: string[] } {
    return { app: 'quizzem', lanIps: lanIps() };
  }
}
