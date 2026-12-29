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
import { SessionsCookiesService } from '~/features/sessions/sessions-cookies.service.js';
import { UserDto } from '~/features/users/dto/user.dto.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionsCookiesService: SessionsCookiesService,
  ) {}

  @Get('me')
  me(): UserDto {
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
    const prevToken = this.sessionsCookiesService.read(req);
    const token = await this.authService.signIn(dto, prevToken);
    this.sessionsCookiesService.set(res, token);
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
    const prevToken = this.sessionsCookiesService.read(req);
    const token = await this.authService.signUp(dto, prevToken);
    this.sessionsCookiesService.set(res, token);
  }

  @Public()
  @Post('sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token = this.sessionsCookiesService.read(req);
    if (token) await this.authService.revokeByToken(token);
    this.sessionsCookiesService.clear(res);
  }
}
