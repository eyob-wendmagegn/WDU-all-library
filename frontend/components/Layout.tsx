// components/Layout.tsx
'use client';

import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
  role: string;
}

/**
 * The persistent dashboard shell (Sidebar, Header, Footer) now lives in ClientRoot.tsx
 * so switching sidebar tabs is instant without unmounting or re-fetching profile/notifications.
 * Layout remains as a pass-through wrapper so all existing role pages work unchanged.
 */
export default function Layout({ children }: LayoutProps) {
  return <>{children}</>;
}
