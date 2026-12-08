import type { JSX } from 'react';
import { useGetQuizzemData } from '~/lib/api/useQuizzemApi';

export function HostsView(): JSX.Element {
  const { data, isLoading, error } = useGetQuizzemData('/shows', {
    headers: {
      'x-host-name': 'Bob',
      'x-host-pin': '123456',
    },
  });

  return (
    <>
      Hello from Hosts View
      <pre>data: {JSON.stringify(data, null, 2)}</pre>
      <pre>isLoading: {JSON.stringify(isLoading, null, 2)}</pre>
      <pre>Error: {JSON.stringify(error, null, 2)}</pre>
    </>
  );
}
