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
    body: requestInit?.body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    throw new Error(`Request failed (${res.status}).`);
  }

  return await res.json();
}

export const HttpService = {
  get: <Res>(url: string, init?: ExtendedRequestInit<void>) => request<void, Res>('GET', url, init),
  post: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('POST', url, init),
  put: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('PUT', url, init),
  delete: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('DELETE', url, init),
  patch: <Req, Res>(url: string, init?: ExtendedRequestInit<Req>) => request<Req, Res>('PATCH', url, init),
};
