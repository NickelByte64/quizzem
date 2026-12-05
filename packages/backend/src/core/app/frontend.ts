import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { isSea, seaAsset } from './runtime.js';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

/** Paths the backend answers itself. */
const BACKEND = /^\/(api|media|ws)(\/|$)/;

/**
 * Serves the built frontend: from the embedded assets in the one-file app, else from
 * `QUIZZEM_WEB_DIR` / `../frontend/dist`. Unknown GET paths get index.html (client-side routes).
 */
export function serveFrontend(app: NestExpressApplication): string | undefined {
  const files = isSea() ? seaFiles() : diskFiles();
  if (!files) return undefined;
  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || BACKEND.test(req.path)) return next();
    const file = files.get(req.path) ?? (extname(req.path) ? undefined : files.get('/index.html'));
    if (!file) return next();
    res.type(TYPES[extname(file.path)] ?? 'application/octet-stream');
    // Vite puts a content hash in asset names: cache them forever, index.html never.
    res.setHeader('Cache-Control', file.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.send(file.data());
  });
  return isSea() ? 'embedded' : (process.env.QUIZZEM_WEB_DIR ?? 'frontend/dist');
}

interface File {
  path: string;
  data: () => Buffer;
}
type Files = { get(path: string): File | undefined };

/** `web-manifest.json` lists the embedded `web/…` assets (see scripts/build-app.mjs). */
function seaFiles(): Files | undefined {
  const manifest = seaAsset('web-manifest.json');
  if (!manifest) return undefined;
  const files = new Map<string, File>();
  for (const path of JSON.parse(manifest.toString('utf8')) as string[]) {
    const data = seaAsset(`web${path}`)!;
    files.set(path, { path, data: () => data });
  }
  return files;
}

/** Read on demand, so a rebuilt frontend shows up without a restart. */
function diskFiles(): Files | undefined {
  const dir = resolve(process.env.QUIZZEM_WEB_DIR ?? '../frontend/dist');
  if (!existsSync(join(dir, 'index.html'))) return undefined;
  return {
    get(path) {
      const full = join(dir, path);
      if (!full.startsWith(dir + sep) || !extname(full) || !existsSync(full)) return undefined;
      return { path, data: () => readFileSync(full) };
    },
  };
}
