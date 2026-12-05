import { json } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { hostPin } from '../auth/host-pin.js';
import { samePin } from '../auth/pin-attempts.js';

/** Enough for any question, task or category. */
const SMALL = json({ limit: '100kb' });
/** A whole show with many questions; only parsed for the host (right PIN), so nobody else makes the server parse 5 MB. */
const SHOW = json({ limit: '5mb' });
const SHOW_SAVE = /^\/api\/shows\/[^/]+$/;

/** JSON bodies: small everywhere, big only for saving a show with the host PIN (checked again by the guard). */
export function jsonBodies(req: Request, res: Response, next: NextFunction): void {
  const big = req.method === 'PUT' && SHOW_SAVE.test(req.path) && samePin(req.header('x-host-pin') ?? '', hostPin());
  (big ? SHOW : SMALL)(req, res, next);
}
