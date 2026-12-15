import type { JSX } from 'react';
import { Outlet } from 'react-router';

export function RootLayout(): JSX.Element {
  return (
    <main>
      <Outlet />
    </main>
  );
}
