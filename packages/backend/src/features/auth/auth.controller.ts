import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from '~/features/auth/auth.service.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';
import { SignUpDto } from '~/features/auth/dto/sign-up.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sign-in')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signIn(@Body() dto: SignInDto): Promise<void> {
    return await this.authService.signIn(dto);
  }

  @Post('sign-up')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signUp(@Body() dto: SignUpDto): Promise<void> {
    return await this.authService.signUp(dto);
  }
}
