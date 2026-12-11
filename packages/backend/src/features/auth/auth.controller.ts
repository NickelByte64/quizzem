import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { type Response } from 'express';
import { AuthService } from '~/features/auth/auth.service.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';
import { SessionConstants } from '~/features/session/session.constants.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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
}
