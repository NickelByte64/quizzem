import { Injectable } from '@nestjs/common';
import { ShowsRepository } from '~/features/shows/shows.repository.js';

@Injectable()
export class ShowsService {
  constructor(private readonly showsRepository: ShowsRepository) {}
}
