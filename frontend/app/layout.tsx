// app/layout.tsx
import React from 'react';
import './globals.css';
import { Inter } from 'next/font/google';
import ClientRoot from './ClientRoot';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'Woldia University Library Management System',
  description: 'Next.js + Tailwind + Neon PostgreSQL Library Management System',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="overflow-x-hidden">
      <body className={`${inter.className} overflow-x-hidden antialiased`}>
        <ClientRoot>{children}</ClientRoot>
      </body>
    </html>
  );
}
