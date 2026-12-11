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
import { ConfigUtils } from '~/core/config/config.utils.js';
import { AuthService } from '~/features/auth/auth.service.js';
import { Public } from '~/features/auth/decorator/public.decorator.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { HostDto } from '~/features/hosts/dto/host.dto.js';
import { SessionConstants } from '~/features/session/session.constants.js';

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
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token = await this.authService.signIn(dto);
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
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token = await this.authService.signUp(dto);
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
    const token: string | undefined = !ConfigUtils.isDevEnv()
      ? req.cookies?.[SessionConstants.cookieSessionName]
      : req.signedCookies?.[SessionConstants.cookieSessionName];
    if (token) await this.authService.signOut(token);
    res.clearCookie(
      SessionConstants.cookieSessionName,
      SessionConstants.cookieOptions,
    );
  }
}
