import { Controller } from '@nestjs/common';
import { UsersService } from '~/features/users/users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
}
