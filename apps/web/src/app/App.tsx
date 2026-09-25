// One import path for React Router: mixing in 'react-router/dom' can load a second copy
// of its context in some tools, which breaks every router hook.
import { RouterProvider, createBrowserRouter } from 'react-router';
import { AppProviders, createQueryClient } from './AppProviders';
import { appRoutes } from './routes';

const router = createBrowserRouter(appRoutes);
const queryClient = createQueryClient();

export function App() {
  return (
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
