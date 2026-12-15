import type { UseMutationResult } from '@tanstack/react-query';
import type { ApiError } from '~/lib/api/error';
import { useNavigate } from 'react-router';
import { queryClient } from '~/lib/api/queryclient';
import { usePostQuizzemData } from '~/lib/api/useQuizzemApi';
import { meOptions } from '~/lib/auth/me.query';
import { ROUTES } from '~/lib/router/routes';

/** Signs out and clears the cached user, so the route guards stop treating the user as signed in. */
export function useSignOut(): UseMutationResult<void, ApiError, undefined> {
  const navigate = useNavigate();

  return usePostQuizzemData<undefined, void>('auth/sign-out', {
    options: {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: meOptions.queryKey });
        void navigate(`/${ROUTES.AUTH}`);
      },
    },
  });
}
