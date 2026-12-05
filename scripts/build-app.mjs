// Builds the one-file app for the current OS: build/quizzem(.exe). Run with `pnpm app`.
//
// 1. Build frontend and backend (tsc keeps the decorator metadata Nest's DI needs).
// 2. Bundle the compiled backend into one CommonJS file (esbuild).
// 3. Embed it plus the frontend and the starter show into a copy of `node`
//    (Node single executable application, https://nodejs.org/api/single-executable-applications.html).
import { execFileSync, execSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build } from 'esbuild';
import { inject } from 'postject';

const root = resolve(import.meta.dirname, '..');
const out = join(root, 'build');
const work = join(out, 'tmp');
const exe = join(out, process.platform === 'win32' ? 'quizzem.exe' : 'quizzem');
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

const step = (text) => console.log(`\n▸ ${text}`);

rmSync(out, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

step('Building frontend and backend');
execSync('pnpm build', { cwd: root, stdio: 'inherit', shell: true });

step('Bundling the backend');
await build({
  entryPoints: [join(root, 'packages/backend/dist/main.js')],
  outfile: join(work, 'quizzem.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  keepNames: true,
  logLevel: 'warning',
  // Optional Nest integrations we don't use; Nest loads them inside try/catch.
  external: [
    '@nestjs/microservices',
    '@nestjs/microservices/*',
    '@nestjs/platform-socket.io',
    '@fastify/*',
    'class-transformer/storage',
    // Knex loads a driver only for the client in use: SQLite runs on node:sqlite, Postgres on pg.
    'better-sqlite3',
    'sqlite3',
    'mysql',
    'mysql2',
    'oracledb',
    'tedious',
    'pg-native',
    'pg-query-stream',
    'mariadb',
    'mariadb/*',
  ],
});

step('Collecting assets');
const webDir = join(root, 'packages/frontend/dist');
const webFiles = walk(webDir).map((file) => `/${relative(webDir, file).replaceAll('\\', '/')}`);
const assets = Object.fromEntries(webFiles.map((path) => [`web${path}`, join(webDir, path)]));
writeFileSync(join(work, 'web-manifest.json'), JSON.stringify(webFiles));
assets['web-manifest.json'] = join(work, 'web-manifest.json');
assets['show.json'] = join(root, 'packages/backend/data/show.json');
console.log(`  ${webFiles.length} frontend files + starter show`);

step('Creating the executable');
writeFileSync(
  join(work, 'sea-config.json'),
  JSON.stringify({
    main: join(work, 'quizzem.cjs'),
    output: join(work, 'sea-prep.blob'),
    disableExperimentalSEAWarning: true,
    useSnapshot: false,
    useCodeCache: false,
    assets,
  }),
);
execFileSync(process.execPath, ['--experimental-sea-config', join(work, 'sea-config.json')], { stdio: 'inherit' });
copyFileSync(process.execPath, exe);
if (process.platform === 'darwin') execFileSync('codesign', ['--remove-signature', exe]);
await inject(exe, 'NODE_SEA_BLOB', readFileSync(join(work, 'sea-prep.blob')), {
  sentinelFuse: FUSE,
  machoSegmentName: process.platform === 'darwin' ? 'NODE_SEA' : undefined,
});
if (process.platform === 'darwin') execFileSync('codesign', ['--sign', '-', exe]);

rmSync(work, { recursive: true, force: true });
console.log(`\n✓ ${relative(root, exe)}`);

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}
