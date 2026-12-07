// The site's addresses (React Router): the six pages, the visitor's mailbox, and anything else.
import { createBrowserRouter } from 'react-router-dom';
import App from './App.jsx';

const page = load => async () => ({ Component: (await load()).default });
export const router = createBrowserRouter([
  {
    path: '/', element: <App />,
    children: [
      { index: true, lazy: page(() => import('./pages/Home.jsx')) },
      { path: 'intro', lazy: page(() => import('./pages/Intro.jsx')) },
      { path: 'game', lazy: page(() => import('./pages/Game.jsx')) },
      { path: 'wish', lazy: page(() => import('./pages/Wish.jsx')) },
      { path: 'vending', lazy: page(() => import('./pages/Vending.jsx')) },
      { path: 'santa', lazy: page(() => import('./pages/Santa.jsx')) },
      { path: 'mailbox', lazy: page(() => import('./pages/Mailbox.jsx')) },
      { path: 'admin', lazy: page(() => import('./pages/Admin.jsx')) },
      { path: '*', lazy: page(() => import('./pages/NotFound.jsx')) },
    ],
  },
]);
