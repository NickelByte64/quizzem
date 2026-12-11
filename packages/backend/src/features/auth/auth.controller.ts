import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { type Request, type Response } from 'express';
import { AuthService } from '~/features/auth/auth.service.js';
import { Public } from '~/features/auth/decorator/public.decorator.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { HostDto } from '~/features/hosts/dto/host.dto.js';
import { SessionConstants } from '~/features/session/session.constants.js';
import { SessionUtils } from '~/features/session/session.utils.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  me(): HostDto {
    return this.authService.me();
  }

  @Throttle({ default: { limit: 5, ttl: 60 * 1000 } })
  @Public()
  @Post('sign-in')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signIn(
    @Body() dto: SignInDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const prevToken = SessionUtils.readSessionToken(req);
    const token = await this.authService.signIn(dto, prevToken);
    res.cookie(
      SessionConstants.cookieSessionName,
      token,
      SessionConstants.cookieOptions,
    );
  }

  @Throttle({ default: { limit: 5, ttl: 60 * 1000 } })
  @Public()
  @Post('sign-up')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signUp(
    @Body() dto: SignUpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const prevToken = SessionUtils.readSessionToken(req);
    const token = await this.authService.signUp(dto, prevToken);
    res.cookie(
      SessionConstants.cookieSessionName,
      token,
      SessionConstants.cookieOptions,
    );
  }

  @Public()
  @Post('sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token = SessionUtils.readSessionToken(req);
    if (token) await this.authService.revokeByToken(token);
    res.clearCookie(
      SessionConstants.cookieSessionName,
      SessionConstants.cookieOptions,
    );
  }
}
