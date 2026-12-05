import { type CanActivate, type ExecutionContext, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { checkHostPin } from './pin-attempts.js';

/** REST calls of the host send the PIN in `x-host-pin`. */
@Injectable()
export class HostPinGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const check = checkHostPin(req.socket.remoteAddress, req.header('x-host-pin'));
    if (check.ok) return true;
    // 429 while locked out: the host pages show the message with the PIN form.
    throw check.locked ? new HttpException(check.message, HttpStatus.TOO_MANY_REQUESTS) : new UnauthorizedException(check.message);
  }
}
