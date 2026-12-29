import { createBrowserRouter } from 'react-router';
import { RootLayout } from '~/layouts/root.layout';
import { AuthLoader } from '~/lib/auth/auth-loader';
import { ROUTES } from '~/lib/router/routes';
import { AuthView } from '~/views/auth/auth.view';
import { HomeView } from '~/views/home/home.view';
import { QuestionsView } from '~/views/questions/questions.view';
import { UsersView } from '~/views/users/users.view';

export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    Component: RootLayout,
    children: [
      // public routes
      { index: true, Component: HomeView },
      { path: ROUTES.AUTH, Component: AuthView, loader: AuthLoader.alreadySignedInLoader },
      // secured routes
      {
        loader: AuthLoader.requireAuthLoader,
        children: [
          { path: ROUTES.USERS, Component: UsersView },
          { path: ROUTES.QUESTIONS, Component: QuestionsView },
        ],
      },
    ],
  },
]);
