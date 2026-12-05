import sea from 'node:sea';

/** Running as the one-file app (Node single executable, step 08)? */
export const isSea = (): boolean => sea.isSea();

/** Serve the built frontend, pick a free port, … – in the packaged app, with `--production` or NODE_ENV=production. */
export const isProduction = (): boolean =>
  isSea() || process.argv.includes('--production') || process.env.NODE_ENV === 'production';

/** A file embedded in the one-file app, or undefined when not packaged. */
export function seaAsset(name: string): Buffer | undefined {
  if (!isSea()) return undefined;
  try {
    return Buffer.from(sea.getAsset(name));
  } catch {
    return undefined;
  }
}
