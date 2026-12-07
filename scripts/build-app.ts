import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT_FOLDER = resolve(__dirname, '..');
const OUT_FOLDER = join(ROOT_FOLDER, 'build');
const TEMP_FOLDER = join(OUT_FOLDER, 'tmp');
const EXE_FILE = join(OUT_FOLDER, process.platform === 'win32' ? 'quizzem.exe' : 'quizzem');

function logStep(text: string): void {
  console.log(`\n▸ ${text}`);
}

function main(): void {
  rmSync(OUT_FOLDER, { recursive: true, force: true });
  mkdirSync(TEMP_FOLDER, { recursive: true });

  logStep('Building backend');
  // this just calls the build script in the backend's package.json
  // the building config is under packages/backend/esbuild.config.ts
  execSync('pnpm build', { cwd: ROOT_FOLDER, stdio: 'inherit' });

  logStep('Creating the executable');
  const seaConfig = {
    main: join(ROOT_FOLDER, 'packages/backend/dist/main.cjs'),
    mainFormat: 'commonjs',
    output: EXE_FILE,
    disableExperimentalSEAWarning: true,
    useSnapshot: false,
    useCodeCache: false,
  };

  const seaConfigPath = join(TEMP_FOLDER, 'sea-config.json');

  // Building the actual executable
  writeFileSync(seaConfigPath, JSON.stringify(seaConfig));
  execFileSync(process.execPath, ['--build-sea', seaConfigPath], { cwd: ROOT_FOLDER, stdio: 'inherit' });

  logStep('Build completed');
  console.log(`Executable: ${EXE_FILE}`);
}

try {
  main();
} catch (err) {
  console.error('\n', 'Build failed:', err);
  process.exitCode = 1;
}
