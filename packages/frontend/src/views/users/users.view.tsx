import { useQuery } from '@tanstack/react-query';
import { type JSX } from 'react';
import { meOptions } from '~/lib/auth/me.query';

export function UsersView(): JSX.Element {
  const { data } = useQuery(meOptions);

  console.log(data);

  return <>Hello from Usersview</>;
}
