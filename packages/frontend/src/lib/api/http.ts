import { ofetch } from 'ofetch';
import { ApiError, ErrorCode, type ApiErrorBody } from '~/lib/api/error';

export const HttpService = ofetch.create({
  baseURL: '/api',
  onResponseError: ({ response }) => {
    const data: Partial<ApiErrorBody> = response._data ?? {};
    const message = Array.isArray(data.message) ? data.message.join(' ') : data.message;
    throw new ApiError(response.status, message ?? `Request failed (${response.status}).`, data.code ?? ErrorCode.INTERNAL_ERROR, data.field);
  },
});
