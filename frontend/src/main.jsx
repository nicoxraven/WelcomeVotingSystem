import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import './index.css';
import router from './routes/Router.jsx';
import { EventProvider } from './context/EventContext.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <EventProvider>
      <RouterProvider router={router} />
    </EventProvider>
  </StrictMode>
);
