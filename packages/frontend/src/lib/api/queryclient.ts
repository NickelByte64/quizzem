import { QueryClient } from '@tanstack/react-query';
import type { ApiError } from '~/lib/api/error';

export const queryClient = new QueryClient();

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
  }
}
