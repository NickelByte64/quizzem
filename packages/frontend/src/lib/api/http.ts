import { ApiError } from '~/lib/api/error';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export type ExtendedRequestInit<Req> = Omit<RequestInit, 'body'> & {
  body?: Req;
  contentType?: string;
};

async function request<Req, Res>(method: HttpMethod, target: string, requestInit?: ExtendedRequestInit<Req>): Promise<Res> {
  const { body, contentType } = requestInit ?? {};

  const res = await fetch(`http://localhost:3000/api${target}`, {
    method,
    headers: {
      ...requestInit?.headers,
      'content-type': contentType ?? 'application/json',
    },
    body: requestInit?.body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
    throw new ApiError(res.status, message ?? `Request failed (${res.status}).`, body.code, body.field);
  }

  if ((res.status >= 200 && res.status < 300) || res.headers.get('content-length')) {
    return undefined as Res;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as Res;
}

export const HttpService = {
  get: <Res>(url: string, init?: ExtendedRequestInit<void>) => request<void, Res>('GET', url, init),
  post: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('POST', url, init),
  put: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('PUT', url, init),
  delete: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('DELETE', url, init),
  patch: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('PATCH', url, init),
};
