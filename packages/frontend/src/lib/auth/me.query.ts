import { queryOptions } from '@tanstack/react-query';
import { HttpService } from '~/lib/api/http';
import type { UserDto } from '~/views/users/api/user.dto';

export const AUTH_ME_ENDPOINT = 'auth/me';

export const meOptions = queryOptions({
  queryKey: [AUTH_ME_ENDPOINT],
  queryFn: ({ signal }) => HttpService<UserDto>(AUTH_ME_ENDPOINT, { signal }),
  retry: false,
  staleTime: 60_000,
});
