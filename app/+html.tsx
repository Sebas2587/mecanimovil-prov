import React from 'react';
import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="es" style={{ backgroundColor: '#0A0A0B' }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#0A0A0B" />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                background-color: #0A0A0B !important;
                min-height: 100dvh;
                margin: 0;
                padding: 0;
                overscroll-behavior-y: none;
              }
            `,
          }}
        />
      </head>
      <body style={{ backgroundColor: '#0A0A0B' }}>{children}</body>
    </html>
  );
}
