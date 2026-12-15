import { createBrowserRouter } from 'react-router';
import { RootLayout } from '~/layouts/root.layout';
import { ROUTES } from '~/lib/router/routes';
import { AuthView } from '~/views/auth/auth.view';
import { HomeView } from '~/views/home/home.view';
import { UsersView } from '~/views/users/users.view';

export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    Component: RootLayout,
    children: [
      { index: true, Component: HomeView },
      { path: ROUTES.AUTH, Component: AuthView },
      { path: ROUTES.USERS, Component: UsersView },
    ],
  },
]);
