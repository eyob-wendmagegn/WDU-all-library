// components/Sidebar.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  FaHome, FaUsers, FaComment, FaChartBar, FaFileAlt, FaBook, FaBookOpen,
  FaPlus, FaCog, FaBars, FaTimes, FaChevronDown, FaKey, FaUserEdit
} from 'react-icons/fa';
import { useTranslation } from '@/lib/i18n';

interface MenuItem {
  label: string;
  href: string;
  icon: React.ElementType;
  subItems?: { label: string; href: string; icon: React.ElementType }[];
}

interface SidebarProps {
  role: string;
}

export default function Sidebar({ role }: SidebarProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const pathname = usePathname();

  // Keep Settings submenu open when navigating inside setting sub-routes
  useEffect(() => {
    if (pathname.includes('/setting')) {
      setOpenSubmenu('setting');
    }
  }, [pathname]);

  // Prevent body scroll when sidebar is open on mobile
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const tx = (key: string, fallback: string) => {
    const val = t(key);
    return !val || val === key ? fallback : val;
  };

  const adminMenu: MenuItem[] = [
    { label: tx('dashboard', 'Dashboard'), href: '/admin', icon: FaHome },
    { label: tx('users', 'Users'), href: '/admin/users', icon: FaUsers },
    { label: tx('comment', 'Comment'), href: '/admin/comment', icon: FaComment },
    { label: tx('report', 'Report'), href: '/admin/report', icon: FaChartBar },
    { label: tx('post', 'Post'), href: '/admin/post', icon: FaFileAlt },
    {
      label: tx('setting', 'Setting'),
      href: '/admin/setting',
      icon: FaCog,
      subItems: [
        { label: tx('changePassword', 'Change Password'), href: '/admin/setting/change-password', icon: FaKey },
        { label: tx('changeUsername', 'Change Username'), href: '/admin/setting/change-username', icon: FaUserEdit },
      ],
    },
  ];

  const librarianMenu: MenuItem[] = [
    { label: tx('dashboard', 'Dashboard'), href: '/librarian', icon: FaHome },
    { label: tx('books', 'Books'), href: '/librarian/books', icon: FaBook },
    { label: tx('borrow', 'Borrow'), href: '/librarian/borrow', icon: FaBookOpen },
    { label: tx('comment', 'Comment'), href: '/librarian/comment', icon: FaComment },
    { label: tx('news', 'News'), href: '/librarian/news', icon: FaPlus },
    {
      label: tx('setting', 'Setting'),
      href: '/librarian/setting',
      icon: FaCog,
      subItems: [
        { label: tx('changePassword', 'Change Password'), href: '/librarian/setting/change-password', icon: FaKey },
        { label: tx('changeUsername', 'Change Username'), href: '/librarian/setting/change-username', icon: FaUserEdit },
      ],
    },
  ];

  const teacherMenu: MenuItem[] = [
    { label: tx('dashboard', 'Dashboard'), href: '/teacher', icon: FaHome },
    { label: tx('books', 'Books'), href: '/teacher/books', icon: FaBook },
    { label: tx('borrow', 'Borrow'), href: '/teacher/borrow', icon: FaBookOpen },
    { label: tx('comment', 'Comment'), href: '/teacher/comment', icon: FaComment },
    { label: tx('news', 'News'), href: '/teacher/news', icon: FaPlus },
    {
      label: tx('setting', 'Setting'),
      href: '/teacher/setting',
      icon: FaCog,
      subItems: [
        { label: tx('changePassword', 'Change Password'), href: '/teacher/setting/change-password', icon: FaKey },
        { label: tx('changeUsername', 'Change Username'), href: '/teacher/setting/change-username', icon: FaUserEdit },
      ],
    },
  ];

  const studentMenu: MenuItem[] = [
    { label: tx('dashboard', 'Dashboard'), href: '/student', icon: FaHome },
    { label: tx('books', 'Books'), href: '/student/books', icon: FaBook },
    { label: tx('comment', 'Comment'), href: '/student/comment', icon: FaComment },
    { label: tx('news', 'News'), href: '/student/news', icon: FaPlus },
    {
      label: tx('setting', 'Setting'),
      href: '/student/setting',
      icon: FaCog,
      subItems: [
        { label: tx('changePassword', 'Change Password'), href: '/student/setting/change-password', icon: FaKey },
        { label: tx('changeUsername', 'Change Username'), href: '/student/setting/change-username', icon: FaUserEdit },
      ],
    },
  ];

  const menuMap: Record<string, MenuItem[]> = {
    admin: adminMenu,
    librarian: librarianMenu,
    teacher: teacherMenu,
    student: studentMenu,
  };
  const menu = menuMap[role] ?? [];

  const toggleSubmenu = (key: string) => {
    setOpenSubmenu((prev) => (prev === key ? null : key));
  };

  if (!menu.length) return null;

  return (
    <>
      {/* Hamburger Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`lg:hidden fixed top-0 left-0 z-[70] h-16 w-16 flex items-center justify-center text-white hover:bg-white/10 transition-colors ${isOpen ? 'hidden' : 'block'}`}
        aria-label="Open menu"
      >
        <FaBars className="text-xl" />
      </button>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 shrink-0
        flex flex-col overflow-hidden
        transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:static lg:z-auto
        h-full
      `}>
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-r from-blue-500/10 to-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-3/4 right-1/3 w-80 h-80 bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-gradient-to-r from-indigo-500/10 to-blue-400/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute inset-0 backdrop-blur-sm bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        {/* Close Button (Mobile) */}
        <div className="absolute top-4 right-3 lg:hidden z-50">
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 bg-white/10 backdrop-blur-sm hover:bg-white/20 rounded-lg border border-white/10 transition-all duration-300"
            aria-label="Close menu"
          >
            <FaTimes className="text-xl text-white" />
          </button>
        </div>

        {/* Branding Section */}
        <div className="relative z-10 flex items-center gap-2.5 px-6 pt-6 pb-5 group cursor-default border-b border-white/10">
          <div className="relative w-11 h-11 overflow-hidden rounded-full shrink-0 ring-2 ring-cyan-400/30 transition-transform duration-300 group-hover:scale-105">
            <Image
              src="/wldu.jpg"
              alt="Woldia University"
              width={44}
              height={44}
              className="object-cover w-full h-full"
              priority
            />
          </div>
          <div className="flex flex-col min-w-0 justify-center">
            <h1 className="text-sm font-bold text-white leading-tight tracking-wide truncate">
              {tx('woldiaUniversity', 'Woldia University')}
            </h1>
            <span className="text-[11px] text-cyan-300/80 uppercase tracking-wider font-medium mt-0.5">
              {role}
            </span>
          </div>
        </div>

        {/* Scrollable Menu Area */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {menu.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.subItems?.some((s) => pathname === s.href) ?? false);
            const isSetting = Boolean(item.subItems);
            const isSubOpen = openSubmenu === 'setting' && isSetting;

            return (
              <div key={item.href}>
                <div
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all duration-200 font-medium text-sm group ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25'
                      : 'text-gray-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Link
                    href={item.href}
                    prefetch={true}
                    className="flex items-center gap-3 flex-1 min-w-0"
                    onClick={() => setIsOpen(false)}
                  >
                    <Icon
                      className={`text-base shrink-0 ${
                        isActive ? 'text-white' : 'text-gray-400 group-hover:text-cyan-300'
                      }`}
                    />
                    <span className="font-medium truncate">{item.label}</span>
                  </Link>
                  {item.subItems && (
                    <button
                      type="button"
                      onClick={() => toggleSubmenu('setting')}
                      className="p-1 ml-1 rounded-md hover:bg-white/10"
                      aria-label="Toggle submenu"
                    >
                      <FaChevronDown
                        className={`text-xs transition-transform duration-200 ${isSubOpen ? 'rotate-180' : ''} ${
                          isActive ? 'text-white' : 'text-gray-400 group-hover:text-cyan-300'
                        }`}
                      />
                    </button>
                  )}
                </div>

                {item.subItems && isSubOpen && (
                  <div className="ml-7 mt-1 space-y-1">
                    {item.subItems.map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive = pathname === sub.href;
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          prefetch={true}
                          onClick={() => setIsOpen(false)}
                          className={`flex items-center gap-3 px-3.5 py-2 rounded-lg text-sm transition-all duration-200 ${
                            subActive
                              ? 'bg-gradient-to-r from-blue-500/80 to-indigo-500/80 text-white shadow-md'
                              : 'text-gray-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <SubIcon
                            className={`text-xs shrink-0 ${subActive ? 'text-white' : 'text-gray-400'}`}
                          />
                          <span className="truncate">{sub.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="lg:hidden fixed inset-0 bg-slate-900/75 z-40 backdrop-blur-sm"
        />
      )}
    </>
  );
}
