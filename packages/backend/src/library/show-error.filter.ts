import { type ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { ShowError } from '../show/show-error.js';

/** Rule violations (invalid show, …) → 400 with the message. */
@Catch(ShowError)
export class ShowErrorFilter implements ExceptionFilter {
  catch(err: ShowError, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().status(400).json({ statusCode: 400, message: err.message });
  }
}
