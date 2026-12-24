// app/ClientRoot.tsx
'use client';

import { I18nProvider } from '@/lib/i18n';
import Header from '@/components/Header';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';
import { ReactNode, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { setAuthToken } from '@/lib/api';

export default function ClientRoot({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Keep auth header restored on page reloads
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) setAuthToken(token);
  }, []);

  // Determine role from URL (or fallback to "guest")
  const role = pathname.startsWith('/admin')
    ? 'admin'
    : pathname.startsWith('/librarian')
    ? 'librarian'
    : pathname.startsWith('/teacher')
    ? 'teacher'
    : pathname.startsWith('/student')
    ? 'student'
    : 'guest';

  const isDashboard = role !== 'guest';

  return (
    <I18nProvider>
      {isDashboard ? (
        // Single persistent dashboard shell: Sidebar + Header never unmount on route switches!
        <div className="fixed inset-0 flex h-[100dvh] w-full bg-gray-50 overflow-hidden">
          <Sidebar role={role} />
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden relative">
            <Header role={role} />
            <main className="flex-1 overflow-y-auto overflow-x-hidden bg-gray-50 overscroll-contain">
              <div className="min-h-full flex flex-col">
                <div className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
                  {children}
                </div>
                <Footer />
              </div>
            </main>
          </div>
        </div>
      ) : (
        <div className="min-h-screen w-full overflow-x-hidden flex flex-col">
          <Header role="guest" />
          <div className="flex-1 pt-16 w-full overflow-x-hidden">
            {children}
          </div>
        </div>
      )}
    </I18nProvider>
  );
}
