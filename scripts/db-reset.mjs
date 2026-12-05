// Deletes the development data (database, media, log): `pnpm db:reset`. Stop `pnpm dev` first.
// Only touches packages/backend/.data, never the packaged app's data in the user profile.
import { existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../packages/backend/.data', import.meta.url));
if (!existsSync(dir)) {
  console.log(`Nothing to delete: ${dir} does not exist.`);
} else {
  try {
    rmSync(dir, { recursive: true });
    console.log(`Deleted ${dir}. The next start creates a fresh database.`);
  } catch (err) {
    console.error(`Could not delete ${dir} (is the backend still running?): ${err.message}`);
    process.exit(1);
  }
}
