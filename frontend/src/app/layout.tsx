'use client';

import '@/styles/globals.css';
import { Toaster } from 'react-hot-toast';
import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const init = useAuthStore((s) => s.init);

  useEffect(() => {
    init();
  }, [init]);

  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Xaxino - Virtual Casino</title>
        <meta name="description" content="Premium virtual casino experience" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-casino-bg text-white antialiased">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1a1a2e',
              color: '#fff',
              border: '1px solid #2a2a3e',
              borderRadius: '12px',
            },
            success: {
              iconTheme: { primary: '#00d4aa', secondary: '#fff' },
            },
            error: {
              iconTheme: { primary: '#ff4757', secondary: '#fff' },
            },
          }}
        />
      </body>
    </html>
  );
}
