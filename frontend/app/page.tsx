// app/page.tsx
'use client';

import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from '@/lib/i18n';
import {
  FaSearch,
  FaBookReader,
  FaUndo,
  FaPlus,
  FaTelegram,
  FaArrowRight,
  FaPhone,
  FaEnvelope,
  FaUserGraduate,
  FaChalkboardTeacher,
  FaBookOpen,
  FaShieldAlt,
  FaClock,
  FaGlobe,
  FaCheckCircle,
  FaLayerGroup,
} from 'react-icons/fa';

export default function Home() {
  const { t } = useTranslation();

  const tx = (key: string, fallback: string) => {
    const val = t(key);
    return !val || val === key ? fallback : val;
  };

  const rotatingWords = useMemo(
    () => [tx('anytime', 'anytime'), tx('anywhere', 'anywhere')],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t]
  );

  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % rotatingWords.length);
    }, 2600);
    return () => clearInterval(id);
  }, [rotatingWords.length]);

  // Fixed particles (deterministic for SSR/CSR parity)
  const particlePositions = useMemo(
    () => [
      { left: '12%', top: '20%' },
      { left: '28%', top: '64%' },
      { left: '46%', top: '34%' },
      { left: '68%', top: '18%' },
      { left: '84%', top: '42%' },
      { left: '18%', top: '82%' },
      { left: '56%', top: '76%' },
      { left: '92%', top: '26%' },
      { left: '38%', top: '12%' },
      { left: '74%', top: '68%' },
      { left: '8%', top: '52%' },
      { left: '62%', top: '48%' },
    ],
    []
  );

  const telegramUrl = `${
    (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')
  }/telegram`;

  const highlights = [
    { icon: FaBookOpen, value: '10K+', label: 'Books & Resources' },
    { icon: FaLayerGroup, value: '4', label: 'Role-Based Portals' },
    { icon: FaClock, value: '24/7', label: 'Catalog Access' },
    { icon: FaGlobe, value: '2', label: 'Languages (EN / አማ)' },
  ];

  const services = [
    {
      icon: FaSearch,
      title: tx('searchBooksTitle', 'Search Books'),
      desc: tx(
        'searchBooksDesc',
        'Instantly locate physical and digital resources across our university collection.'
      ),
      accent: 'from-cyan-500/25 to-blue-500/25 text-cyan-300 border-cyan-400/25',
    },
    {
      icon: FaBookReader,
      title: tx('borrowBooksTitle', 'Borrow Books'),
      desc: tx(
        'borrowBooksDesc',
        'Seamless request, approval, and borrowing workflow with real-time availability.'
      ),
      accent: 'from-blue-500/25 to-indigo-500/25 text-blue-300 border-blue-400/25',
    },
    {
      icon: FaUndo,
      title: tx('returnBooksTitle', 'Return & Track'),
      desc: tx(
        'returnBooksDesc',
        'Automated due-date tracking, grace period rules, and transparent fine calculation.'
      ),
      accent: 'from-indigo-500/25 to-purple-500/25 text-indigo-300 border-indigo-400/25',
    },
    {
      icon: FaPlus,
      title: tx('requestBooksTitle', 'News & Feedback'),
      desc: tx(
        'requestBooksDesc',
        'Stay updated with library announcements and share direct feedback with admins.'
      ),
      accent: 'from-purple-500/25 to-pink-500/25 text-purple-300 border-purple-400/25',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Activate Account',
      desc: 'Use your university ID, username, and email to activate your profile and set a secure password.',
    },
    {
      num: '02',
      title: 'Explore & Request',
      desc: 'Search the library catalog by title, category, or ID and submit a borrow request in seconds.',
    },
    {
      num: '03',
      title: 'Borrow & Manage',
      desc: 'Confirm approved requests, track due dates from your dashboard, and return books smoothly.',
    },
  ];

  const portals = [
    {
      icon: FaUserGraduate,
      role: tx('student', 'Student'),
      desc: 'Browse books, submit borrow requests, track reading progress, and view history.',
      color: 'text-cyan-300',
    },
    {
      icon: FaChalkboardTeacher,
      role: tx('teacher', 'Teacher'),
      desc: 'Add reference books, request materials, and benefit from a 2-day grace period.',
      color: 'text-blue-300',
    },
    {
      icon: FaBookOpen,
      role: tx('librarian', 'Librarian'),
      desc: 'Manage book inventory, approve/reject requests, issue direct borrows, and returns.',
      color: 'text-indigo-300',
    },
    {
      icon: FaShieldAlt,
      role: tx('admin', 'Admin'),
      desc: 'Oversee users, bulk CSV imports, announcements, feedback, and weekly reports.',
      color: 'text-purple-300',
    },
  ];

  return (
    <div className="relative flex flex-col w-full overflow-x-hidden">
      {/* FIXED ANIMATED BACKGROUND */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-r from-blue-500/20 to-cyan-400/15 rounded-full blur-3xl" />
        <div className="absolute top-2/3 right-1/4 w-80 h-80 bg-gradient-to-r from-indigo-500/20 to-purple-500/15 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/3 w-72 h-72 bg-gradient-to-r from-cyan-500/15 to-blue-400/15 rounded-full blur-3xl" />

        {particlePositions.map((pos, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-white/25 rounded-full animate-pulse"
            style={{
              left: pos.left,
              top: pos.top,
              animationDelay: `${(i * 0.35).toFixed(2)}s`,
              animationDuration: `${3 + (i % 4)}s`,
            }}
          />
        ))}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      {/* 1. HERO SECTION — Tight, balanced spacing right below Header */}
      <section
        id="home"
        className="relative z-10 w-full px-5 sm:px-6 pt-8 pb-10 lg:pt-12 lg:pb-12 scroll-mt-16"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* LEFT: TEXT CONTENT */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="lg:col-span-7 space-y-4 text-left"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-xs font-medium backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <span>Digital Library Portal</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.1] tracking-tight">
              {tx('woldiaUniversity', 'Woldia University')}
            </h1>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-400 bg-clip-text text-transparent">
              {tx('library', 'Library Management System')}
            </h2>

            <p className="text-base sm:text-lg text-gray-300 leading-relaxed max-w-xl">
              {tx('connectsReaders', 'Library connects readers with knowledge')}{' '}
              <span className="inline-flex items-center align-baseline min-w-[92px] h-7 overflow-hidden relative">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={wordIndex}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                    className="font-bold text-cyan-400 whitespace-nowrap"
                  >
                    {rotatingWords[wordIndex]}
                  </motion.span>
                </AnimatePresence>
              </span>
              !
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm sm:text-base rounded-xl shadow-lg shadow-blue-600/25 transition-all duration-200 hover:-translate-y-0.5"
              >
                <span>{tx('login', 'Login')}</span>
                <FaArrowRight className="text-xs" />
              </Link>

              <Link
                href="/login-normal"
                className="inline-flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/15 text-white font-medium text-sm sm:text-base rounded-xl border border-white/20 backdrop-blur-sm transition-all duration-200"
              >
                <span>{tx('signIn', 'Sign In')}</span>
              </Link>

              <a
                href="#services"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-cyan-300 hover:text-cyan-200 text-sm font-medium transition-colors"
              >
                <span>{tx('exploreServices', 'Explore Services')}</span>
              </a>
            </div>
          </motion.div>

          {/* RIGHT: SHOWCASE CARDS */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 max-w-lg mx-auto lg:max-w-full">
              <div className="group relative overflow-hidden rounded-2xl h-44 backdrop-blur-lg bg-white/10 border border-white/15 shadow-2xl">
                <img
                  src="/group_reading.jpg"
                  alt={tx('explore', 'Explore Our Collection')}
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end p-4">
                  <div>
                    <p className="text-white font-semibold text-base">
                      {tx('explore', 'Explore Our Collection')}
                    </p>
                    <p className="text-gray-300 text-xs">
                      {tx('discover', 'Discover thousands of books and resources')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="group relative overflow-hidden rounded-2xl h-44 backdrop-blur-lg bg-white/10 border border-white/15 shadow-2xl">
                <img
                  src="/w1.jpg"
                  alt={tx('learn', 'Learn Without Limits')}
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end p-4">
                  <div>
                    <p className="text-white font-semibold text-base">
                      {tx('learn', 'Learn Without Limits')}
                    </p>
                    <p className="text-gray-300 text-xs">
                      {tx('anywhere', 'anywhere')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Compact Highlights Bar */}
        <div className="max-w-6xl mx-auto mt-8 lg:mt-10 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-white/[0.06] border border-white/10 backdrop-blur-md"
              >
                <div className="w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-400/20 flex items-center justify-center text-cyan-300 shrink-0">
                  <Icon className="text-base" />
                </div>
                <div className="min-w-0">
                  <p className="text-lg sm:text-xl font-bold text-white leading-tight">
                    {item.value}
                  </p>
                  <p className="text-xs text-gray-400 truncate">{item.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. SERVICES SECTION — Tight vertical gap */}
      <section
        id="services"
        className="relative z-20 py-10 lg:py-12 px-5 sm:px-6 scroll-mt-16"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8 lg:mb-10">
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-2.5">
              {tx('exploreServices', 'Explore Our Services')}
            </h2>
            <p className="text-gray-300/90 text-sm sm:text-base max-w-2xl mx-auto">
              {tx(
                'servicesDesc',
                'We provide comprehensive library management solutions tailored for students, faculty, and researchers.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {services.map((service, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: idx * 0.06, duration: 0.4 }}
                className="bg-white/[0.06] backdrop-blur-lg p-6 rounded-2xl hover:bg-white/[0.11] transition-all duration-200 group border border-white/10 hover:border-cyan-400/30 shadow-lg hover:-translate-y-1"
              >
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br border flex items-center justify-center mb-4 group-hover:scale-105 transition-transform ${service.accent}`}
                >
                  <service.icon className="text-xl" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2 group-hover:text-cyan-300 transition-colors">
                  {service.title}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed">{service.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS + ROLE PORTALS */}
      <section
        id="how-it-works"
        className="relative z-20 py-10 lg:py-12 px-5 sm:px-6 scroll-mt-16"
      >
        <div className="max-w-6xl mx-auto space-y-10">
          {/* 3-Step Flow */}
          <div>
            <div className="text-center mb-7">
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                How It Works
              </h2>
              <p className="text-gray-400 text-sm max-w-xl mx-auto">
                Get started with the Woldia University Library System in three simple steps.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className="relative p-6 rounded-2xl bg-gradient-to-br from-white/[0.07] to-white/[0.03] border border-white/10 backdrop-blur-md"
                >
                  <span className="text-3xl font-extrabold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                    {step.num}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-2 mb-1.5 flex items-center gap-2">
                    <FaCheckCircle className="text-cyan-400 text-sm shrink-0" />
                    <span>{step.title}</span>
                  </h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Role Portals Preview */}
          <div>
            <div className="text-center mb-7">
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                Built for Every Member of Campus
              </h2>
              <p className="text-gray-400 text-sm max-w-xl mx-auto">
                Dedicated dashboards designed for each role across the university library.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {portals.map((p) => {
                const Icon = p.icon;
                return (
                  <div
                    key={p.role}
                    className="p-5 rounded-xl bg-white/[0.05] border border-white/10 hover:border-white/25 transition-colors"
                  >
                    <Icon className={`text-2xl mb-3 ${p.color}`} />
                    <h3 className="text-base font-bold text-white mb-1">{p.role}</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">{p.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compact CTA Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-blue-600/30 via-indigo-600/30 to-cyan-600/25 border border-white/15 backdrop-blur-md p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5">
            <div>
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                Ready to access the library?
              </h3>
              <p className="text-sm text-gray-300 mt-1">
                Activate your account for the first time or sign in to continue borrowing and reading.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/login"
                className="px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-cyan-50 font-semibold text-sm shadow-md transition-colors whitespace-nowrap"
              >
                {tx('activateAccount', 'Activate Account')}
              </Link>
              <Link
                href="/login-normal"
                className="px-5 py-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900/80 text-white border border-white/20 font-semibold text-sm transition-colors whitespace-nowrap"
              >
                {tx('signIn', 'Sign In')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FOOTER / CONTACT SECTION */}
      <footer
        id="contact"
        className="relative z-20 bg-slate-950/80 border-t border-white/10 text-white py-10 px-5 sm:px-6 mt-6 scroll-mt-16"
      >
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            <div>
              <h3 className="text-xl font-bold mb-3 flex items-center gap-2">
                <span className="text-cyan-400">Woldia</span> University
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed mb-4">
                {tx(
                  'footerBrandDesc',
                  'The Woldia University Library System provides modern digital and physical resources to foster learning and innovation.'
                )}
              </p>
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-white/10 border border-white/15 flex items-center justify-center hover:bg-blue-600 transition-colors text-gray-200 hover:text-white"
                aria-label="Telegram Group"
              >
                <FaTelegram />
              </a>
            </div>

            <div>
              <h4 className="text-base font-bold mb-3">{tx('quickLinks', 'Quick Links')}</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                {[
                  { id: 'home', text: tx('navHome', 'Home') },
                  { id: 'services', text: tx('navServices', 'Services') },
                  { id: 'how-it-works', text: 'How It Works' },
                  { id: 'contact', text: tx('navContact', 'Contact') },
                ].map((link) => (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      className="hover:text-cyan-400 transition-colors flex items-center gap-2 w-fit"
                    >
                      <span className="w-1.5 h-1.5 bg-cyan-500 rounded-full" />
                      {link.text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-base font-bold mb-3">{tx('contactUs', 'Contact Us')}</h4>
              <ul className="space-y-3 text-sm text-gray-400">
                <li className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-cyan-400 shrink-0">
                    <FaPhone size={13} />
                  </div>
                  <a href="tel:+251983610499" className="hover:text-white transition-colors">
                    +251 983 610 499
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-cyan-400 shrink-0">
                    <FaEnvelope size={13} />
                  </div>
                  <a
                    href="mailto:eyobwende18@gmail.com"
                    className="hover:text-white transition-colors break-all"
                  >
                    eyobwende18@gmail.com
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 pt-5 text-center text-xs text-gray-500">
            <p>
              {tx('copyright', 'Woldia University Library System © 2025')}{' '}
              {tx('allRightsReserved', 'All Rights Reserved')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
