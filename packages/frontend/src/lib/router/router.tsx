import { createBrowserRouter } from 'react-router';
import { RootLayout } from '~/layouts/root.layout';
import { AuthView } from '~/views/auth/auth.view';
import { HomeView } from '~/views/home/home.view';
import { HostsView } from '~/views/hosts/hosts.view';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: RootLayout,
    children: [
      { index: true, Component: HomeView },
      { path: 'auth', Component: AuthView },
      { path: 'hosts', Component: HostsView },
    ],
  },
]);
