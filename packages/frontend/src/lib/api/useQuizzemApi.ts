import { useMutation, useQuery, type UseMutationOptions, type UseMutationResult, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import type { FetchOptions } from 'ofetch';
import type { ApiError } from '~/lib/api/error';
import { HttpService } from '~/lib/api/http';

type RequestOptions = Omit<FetchOptions<'json'>, 'body' | 'method'>;
type RequestBody = FetchOptions<'json'>['body'];
type MutationMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type UseQuizzemQuery<Res> = UseQueryResult<Res, ApiError>;
type UseQuizzemQueryParams<Res> = {
  options?: Omit<UseQueryOptions<Res, ApiError, Res>, 'queryKey' | 'queryFn'>;
  requestInit?: RequestOptions;
};

export function useGetQuizzemData<Res>(target: string, params?: UseQuizzemQueryParams<Res>): UseQuizzemQuery<Res> {
  const { options, requestInit } = params ?? {};

  return useQuery<Res>({
    ...options,
    queryKey: target.split('?'),
    queryFn: async ({ signal }) => await HttpService<Res>(target, { ...requestInit, method: 'GET', signal }),
  });
}

type UseQuizzemMutation<Req, Res> = UseMutationResult<Res, ApiError, Req>;
type UseQuizzemMutationParams<Req, Res> = {
  options?: Omit<UseMutationOptions<Res, ApiError, Req>, 'mutationKey' | 'mutationFn'>;
  requestInit?: RequestOptions;
};

function useQuizzemMutation<Req extends RequestBody, Res>(
  method: MutationMethod,
  target: string,
  params?: UseQuizzemMutationParams<Req, Res>,
): UseQuizzemMutation<Req, Res> {
  const { options, requestInit } = params ?? {};

  return useMutation<Res, ApiError, Req>({
    ...options,
    mutationKey: [method, target],
    mutationFn: (body) => HttpService<Res>(target, { ...requestInit, method, body }),
  });
}
export function usePostQuizzemData<Req extends RequestBody, Res>(target: string, params?: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  return useQuizzemMutation('POST', target, params);
}

export function usePutQuizzemData<Req extends RequestBody, Res>(target: string, params?: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  return useQuizzemMutation('PUT', target, params);
}

export function usePatchQuizzemData<Req extends RequestBody, Res>(target: string, params?: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  return useQuizzemMutation('PATCH', target, params);
}

export function useDeleteQuizzemData<Req extends RequestBody, Res>(target: string, params?: UseQuizzemMutationParams<Req, Res>): UseQuizzemMutation<Req, Res> {
  return useQuizzemMutation('DELETE', target, params);
}
