import { useMutation, useQuery, type UseMutationOptions, type UseMutationResult, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import { HttpService, type ExtendedRequestInit } from '~/lib/api/http';

type UseQuizzemQuery<Res> = UseQueryResult<Res, Error>;
type UseQuizzemQueryParams<Res> = {
  options?: Omit<UseQueryOptions<Res, Error, Res>, 'queryKey' | 'queryFn'>;
  requestInit?: ExtendedRequestInit<void>;
};

export function useGetQuizzemData<Res>(target: string, params: UseQuizzemQueryParams<Res>): UseQuizzemQuery<Res> {
  const splitTarget = target.split('?');

  const { options, requestInit } = params;

  return useQuery<Res>({
    ...options,
    queryKey: [...splitTarget],
    queryFn: async () => await HttpService.get(target, requestInit),
  });
}

type UseQuizzemMutation<Req, Res> = UseMutationResult<Res, Error, Req>;
type UseQuizzemMutationParams<Req, Res> = {
  options?: Omit<UseMutationOptions<Res, Error, Req>, 'queryKey' | 'queryFn'>;
  requestInit?: ExtendedRequestInit<void>;
};

export function usePostQuizzemData<Req, Res>(target: string, params?: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  const { options, requestInit } = params ?? {};

  return useMutation<Res, Error, Req>({
    ...options,
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.post(target, { ...requestInit, body }),
  });
}

export function usePutQuizzemData<Req, Res>(target: string, params: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  const { options, requestInit } = params;

  return useMutation<Res, Error, Req>({
    ...options,
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.put(target, { ...requestInit, body }),
  });
}

export function usePatchQuizzemData<Req, Res>(target: string, params: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  const { options, requestInit } = params;

  return useMutation<Res, Error, Req>({
    ...options,
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.patch(target, { ...requestInit, body }),
  });
}

export function useDeleteQuizzemData<Req, Res>(target: string, params: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  const { options, requestInit } = params;

  return useMutation<Res, Error, Req>({
    ...options,
    mutationKey: [target],
    mutationFn: async (body) => await HttpService.delete(target, { ...requestInit, body }),
  });
}
