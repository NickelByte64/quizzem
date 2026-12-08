import { createBrowserRouter } from 'react-router';
import { HostsView } from '~/views/hosts/hosts.view';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <div>Hello from Home View</div>,
  },
  {
    path: '/hosts',
    element: <HostsView />,
  },
]);
