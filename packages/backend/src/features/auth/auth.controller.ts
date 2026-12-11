import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { type Request, type Response } from 'express';
import { AuthService } from '~/features/auth/auth.service.js';
import { Public } from '~/features/auth/decorator/public.decorator.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { SessionConstants } from '~/features/session/session.constants.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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
    const token: string | undefined =
      req.cookies?.[SessionConstants.cookieSessionName];
    if (token) await this.authService.signOut(token);
    res.clearCookie(
      SessionConstants.cookieSessionName,
      SessionConstants.cookieOptions,
    );
  }
}
