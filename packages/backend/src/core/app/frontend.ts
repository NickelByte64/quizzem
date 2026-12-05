import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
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

/** Worth compressing (fonts and pictures already are). */
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);

/**
 * The best encoding the browser accepts. Phones on the Wi-Fi load ~150 KB instead of ~500 KB of JavaScript.
 * Content-hashed assets are compressed once and kept (brotli at full strength); index.html is small and done each time.
 */
const compressed = new Map<string, Buffer>();
function encode(req: Request, file: File): { data: Buffer; encoding?: 'br' | 'gzip' } {
  const data = file.data();
  if (!COMPRESSIBLE.has(extname(file.path)) || data.length < 1024) return { data };
  const accepts = req.header('accept-encoding') ?? '';
  const offered = accepts.split(',').map((e) => e.split(';')[0].trim());
  const encoding = offered.includes('br') ? 'br' : offered.includes('gzip') ? 'gzip' : undefined;
  if (!encoding) return { data };
  const immutable = file.path.startsWith('/assets/');
  const key = `${encoding}:${file.path}`;
  let out = immutable ? compressed.get(key) : undefined;
  if (!out) {
    out =
      encoding === 'br'
        ? brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: immutable ? 11 : 5, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } })
        : gzipSync(data, { level: 9 });
    if (immutable) compressed.set(key, out);
  }
  return { data: out, encoding };
}

/**
 * For the app's pages: scripts and styles only from here, the live show's WebSocket, media and blob URLs (the
 * wake-lock video), inline styles (React `style`), and no framing by other sites.
 */
const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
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
    res.set(SECURITY_HEADERS);
    // Vite puts a content hash in asset names: cache them forever, index.html never.
    res.setHeader('Cache-Control', file.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    const { data, encoding } = encode(req, file);
    res.setHeader('Vary', 'Accept-Encoding');
    if (encoding) res.setHeader('Content-Encoding', encoding);
    res.send(data);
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
