import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from '~/features/auth/auth.service.js';
import { SignInDto } from '~/features/auth/dto/sign-in.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sign-in')
  @HttpCode(HttpStatus.CREATED)
  async signIn(@Body() dto: SignInDto): Promise<void> {
    return await this.authService.signIn(dto);
  }
}
