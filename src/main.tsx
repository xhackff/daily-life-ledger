import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'sonner';
import App from '@/App';
import { AppProvider } from '@/store/AppContext';
import '@/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppProvider>
      <App />
      <Toaster position="top-center" richColors />
    </AppProvider>
  </React.StrictMode>,
);
