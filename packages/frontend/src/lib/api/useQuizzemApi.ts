import { useMutation, useQuery, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import { HttpService, type ExtendedRequestInit } from '~/lib/api/http';

export type UseQuizzemQuery<Res> = UseQueryResult<Res, Error>;

export type UseQuizzemMutation<Req, Res> = UseMutationResult<Res, Error, Req>;

export function useGetQuizzemData<Res>(target: string, requestInit?: ExtendedRequestInit<void>): UseQuizzemQuery<Res> {
  const splitTarget = target.split('?');

  return useQuery<Res>({
    queryKey: splitTarget,
    queryFn: async () => await HttpService.get(target, requestInit),
  });
}

export function usePostQuizzemData<Req, Res>(target: string): UseQuizzemMutation<Req, Res> {
  return useMutation<Res, Error, Req>({
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.post(target, { body }),
  });
}

export function usePutQuizzemData<Req, Res>(target: string): UseQuizzemMutation<Req, Res> {
  return useMutation<Res, Error, Req>({
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.put(target, { body }),
  });
}

export function usePatchQuizzemData<Req, Res>(target: string): UseQuizzemMutation<Req, Res> {
  return useMutation<Res, Error, Req>({
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.patch(target, { body }),
  });
}

export function useDeleteQuizzemData<Res>(target: string): UseQuizzemMutation<void, Res> {
  return useMutation<Res, Error>({
    mutationKey: [target],
    mutationFn: async () => await HttpService.delete(target),
  });
}
