import { redirect, type LoaderFunctionArgs } from 'react-router';
import { ApiError } from '~/lib/api/error';
import { queryClient } from '~/lib/api/queryclient';
import { meOptions } from '~/lib/auth/me.query';
import { buildAuthRedirect } from '~/lib/auth/redirect';
import type { UserDto } from '~/views/users/api/user.dto';

async function requireAuthLoader({ request }: LoaderFunctionArgs): Promise<UserDto> {
  try {
    return await queryClient.query({ ...meOptions, staleTime: 'static' });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      const { pathname, search } = new URL(request.url);
      throw redirect(buildAuthRedirect(pathname + search));
    }
    throw err;
  }
}

async function alreadySignedInLoader(): Promise<null> {
  const me = await queryClient.query(meOptions).catch(() => null);
  if (me) throw redirect('/'); // already signed in, so skip the auth page
  return null;
}

export const AuthLoader = {
  requireAuthLoader,
  alreadySignedInLoader,
};
