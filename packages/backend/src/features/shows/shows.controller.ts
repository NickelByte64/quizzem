import { Controller } from '@nestjs/common';
import { ShowsService } from '~/features/shows/shows.service.js';

@Controller('shows')
export class ShowsController {
  constructor(private readonly showsService: ShowsService) {}
}
