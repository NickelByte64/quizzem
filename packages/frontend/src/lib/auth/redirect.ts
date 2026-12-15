import { ROUTES } from '~/lib/router/routes';

/** Builds the sign-in URL that sends the user back to `target` afterwards. */
export function buildAuthRedirect(target: string): string {
  return `/${ROUTES.AUTH}?redirectTo=${encodeURIComponent(target)}`;
}

/** Only allows same-origin paths, so `redirectTo` cannot send users to another site. */
export function safeRedirect(target: string | null, fallback: string): string {
  if (!target?.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return fallback;
  return target;
}
