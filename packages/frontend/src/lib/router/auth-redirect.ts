import { ApiError } from '~/lib/api/error';
import { queryClient } from '~/lib/api/queryclient';
import { AUTH_ME_ENDPOINT, meOptions } from '~/lib/auth/me.query';
import { buildAuthRedirect } from '~/lib/auth/redirect';
import { router } from '~/lib/router/router';

/** Sends the user to the sign-in page when a query fails with 401 (e.g. the session expired while a page was open). */
export function setupAuthRedirect(): () => void {
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'error') return;
    // auth/me is handled by the route loaders
    if (event.query.queryKey[0] === AUTH_ME_ENDPOINT) return;

    const { error } = event.action;
    if (!(error instanceof ApiError) || error.status !== 401) return;

    queryClient.removeQueries({ queryKey: meOptions.queryKey });
    void router.navigate(buildAuthRedirect(location.pathname + location.search));
  });
}
