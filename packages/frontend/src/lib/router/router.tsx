import { createBrowserRouter } from 'react-router';
import { RootLayout } from '~/layouts/root.layout';
import { HomeView } from '~/views/home/home.view';
import { HostsView } from '~/views/hosts/hosts.view';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: RootLayout,
    children: [
      { index: true, Component: HomeView },
      { path: 'hosts', Component: HostsView },
    ],
  },
]);
