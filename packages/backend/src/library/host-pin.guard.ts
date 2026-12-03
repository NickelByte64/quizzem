import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { hostPin } from '../show/host-pin.js';

/** REST calls of the host send the PIN in `x-host-pin`. */
@Injectable()
export class HostPinGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (req.header('x-host-pin') !== hostPin()) throw new UnauthorizedException('Wrong PIN.');
    return true;
  }
}
