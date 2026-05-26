'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, LogOut, Search } from 'lucide-react';
import { SafeUser } from '@/lib/types';
import { ToastProvider } from '@/components/ui';
import { CommandPalette, useCommandPaletteShortcut } from '@/components/ui/CommandPalette';
import {
  AppLogo,
  AuditIcon,
  BarnIcon,
  CowIcon,
  DashboardIcon,
  MilkIcon,
  MoonIcon,
  ReportIcon,
  ReproductionIcon,
  SunIcon,
  SyringeIcon,
  UserGroupIcon,
} from '@/components/ui/Icons';

interface AppLayoutProps {
  user: SafeUser;
  children: React.ReactNode;
}

type NavigationItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

const primaryNavByRole: Record<string, NavigationItem[]> = {
  admin: [
    { label: 'Dashboard', href: '/dashboard', icon: DashboardIcon },
    { label: 'Animales', href: '/cattle', icon: CowIcon },
    { label: 'Bodegas', href: '/sheds', icon: BarnIcon },
    { label: 'Producción', href: '/milk', icon: MilkIcon },
    { label: 'Vacunación', href: '/vaccinations', icon: SyringeIcon },
    { label: 'Reproducción', href: '/reproduction', icon: ReproductionIcon },
    { label: 'Reportes', href: '/reports', icon: ReportIcon },
  ],
  veterinario: [
    { label: 'Dashboard', href: '/dashboard', icon: DashboardIcon },
    { label: 'Animales', href: '/cattle', icon: CowIcon },
    { label: 'Vacunación', href: '/vaccinations', icon: SyringeIcon },
    { label: 'Reproducción', href: '/reproduction', icon: ReproductionIcon },
    { label: 'Reportes', href: '/reports', icon: ReportIcon },
  ],
  operario: [
    { label: 'Dashboard', href: '/dashboard', icon: DashboardIcon },
    { label: 'Animales', href: '/cattle', icon: CowIcon },
    { label: 'Producción', href: '/milk', icon: MilkIcon },
    { label: 'Reportes', href: '/reports', icon: ReportIcon },
  ],
};

const adminSecondaryNav: NavigationItem[] = [
  { label: 'Usuarios', href: '/admin/users', icon: UserGroupIcon },
  { label: 'Auditoría', href: '/admin/audit', icon: AuditIcon },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function userInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function breadcrumbForPath(pathname: string): { label: string; href: string }[] {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return [];
  const labels: Record<string, string> = {
    dashboard: 'Dashboard',
    cattle: 'Animales',
    sheds: 'Bodegas',
    milk: 'Producción',
    vaccinations: 'Vacunación',
    reproduction: 'Reproducción',
    reports: 'Reportes',
    admin: 'Administración',
    users: 'Usuarios',
    audit: 'Auditoría',
    new: 'Nuevo',
    edit: 'Editar',
  };
  const crumbs: { label: string; href: string }[] = [];
  segments.forEach((seg, i) => {
    const href = '/' + segments.slice(0, i + 1).join('/');
    crumbs.push({ label: labels[seg] ?? seg, href });
  });
  return crumbs;
}

export function AppLayout({ user, children }: AppLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  useCommandPaletteShortcut(setCommandOpen);

  const primaryNav = user?.role ? primaryNavByRole[user.role] ?? [] : [];
  const showAdminNav = user?.role === 'admin';
  const breadcrumbs = breadcrumbForPath(pathname);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const initialDark =
      savedTheme === 'dark' ||
      (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
    setIsDarkMode(initialDark);
    document.documentElement.classList.toggle('dark', initialDark);
  }, []);

  // Close user menu on outside click
  useEffect(() => {
    if (!userMenuOpen) return;
    const handler = () => setUserMenuOpen(false);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [userMenuOpen]);

  const toggleTheme = () => {
    const nextTheme = !isDarkMode;
    setIsDarkMode(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme);
    localStorage.setItem('theme', nextTheme ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  // user=null/undefined o sin rol → estado de carga silencioso.
  // Las páginas que pasan `user!` durante su propio loading dependen de esto
  // para no parpadear el mensaje "Error: Usuario no válido".
  if (!user || !user.role) {
    return (
      <div className="min-h-screen flex bg-[var(--bg-base)]">
        <aside className="hidden md:block w-[240px] border-r border-[var(--border-default)] bg-[var(--bg-elevated)]" />
        <div className="flex-1 flex flex-col">
          <header className="h-14 border-b border-[var(--border-default)] bg-[var(--bg-elevated)]" />
          <main className="flex-1 px-4 md:px-6 py-4">{children}</main>
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} user={user} />
      <div className="min-h-screen flex bg-[var(--bg-base)] text-[var(--ink-primary)]">
        {/* ============ SIDEBAR (desktop) ============ */}
        <aside
          className={
            'hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 ' +
            'w-[240px] bg-[var(--bg-elevated)] ' +
            'border-r border-[var(--border-default)] z-30'
          }
        >
          {/* Logo */}
          <div className="h-14 flex items-center px-4 border-b border-[var(--border-default)]">
            <AppLogo />
          </div>

          {/* Nav primaria */}
          <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
            {primaryNav.map((item) => (
              <NavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}

            {showAdminNav && (
              <>
                <div className="my-3 mx-3 border-t border-[var(--border-default)]" />
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
                  Administración
                </p>
                {adminSecondaryNav.map((item) => (
                  <NavLink
                    key={item.href}
                    item={item}
                    active={isActive(pathname, item.href)}
                  />
                ))}
              </>
            )}
          </nav>

          {/* User block */}
          <div className="p-3 border-t border-[var(--border-default)] relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setUserMenuOpen((v) => !v);
              }}
              className={
                'w-full flex items-center gap-2.5 px-2.5 py-2 ' +
                'rounded-[var(--radius-md)] hover:bg-[var(--surface-hover)] transition-colors'
              }
            >
              <span
                className={
                  'w-7 h-7 rounded-full ' +
                  'bg-[var(--accent-default)] text-[var(--ink-on-accent)] ' +
                  'flex items-center justify-center text-xs font-semibold'
                }
              >
                {userInitials(user.name)}
              </span>
              <span className="flex-1 min-w-0 text-left">
                <span className="block text-sm font-medium text-[var(--ink-primary)] truncate">
                  {user.name}
                </span>
                <span className="block text-xs text-[var(--ink-tertiary)] capitalize">
                  {user.role}
                </span>
              </span>
            </button>

            {userMenuOpen && (
              <div
                className={
                  'absolute bottom-full left-3 right-3 mb-1 ' +
                  'bg-[var(--surface)] border border-[var(--border-default)] ' +
                  'rounded-[var(--radius-md)] shadow-[var(--shadow-md)] ' +
                  'p-1'
                }
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleLogout}
                  className={
                    'w-full flex items-center gap-2 px-2.5 py-2 text-sm ' +
                    'text-[var(--danger)] rounded-[var(--radius-sm)] ' +
                    'hover:bg-[var(--danger-subtle)] transition-colors'
                  }
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.5} />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ============ MAIN COLUMN ============ */}
        <div className="flex-1 flex flex-col md:pl-[240px] pb-16 md:pb-0">
          {/* Topbar */}
          <header
            className={
              'sticky top-0 z-20 h-14 ' +
              'bg-[var(--bg-elevated)] border-b border-[var(--border-default)] ' +
              'flex items-center justify-between gap-3 px-4 md:px-6'
            }
          >
            {/* Mobile logo / Desktop breadcrumb */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="md:hidden">
                <AppLogo />
              </div>
              <nav
                aria-label="Breadcrumb"
                className="hidden md:flex items-center gap-1 text-sm min-w-0"
              >
                {breadcrumbs.length === 0 ? (
                  <span className="text-[var(--ink-tertiary)]">SIGBOVINO</span>
                ) : (
                  breadcrumbs.map((c, i) => (
                    <React.Fragment key={c.href}>
                      {i > 0 && (
                        <ChevronRight
                          className="w-3.5 h-3.5 text-[var(--ink-tertiary)]"
                          strokeWidth={1.5}
                        />
                      )}
                      {i < breadcrumbs.length - 1 ? (
                        <Link
                          href={c.href}
                          className="text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)] transition-colors truncate"
                        >
                          {c.label}
                        </Link>
                      ) : (
                        <span className="text-[var(--ink-primary)] font-medium truncate">
                          {c.label}
                        </span>
                      )}
                    </React.Fragment>
                  ))
                )}
              </nav>
            </div>

            <div className="flex items-center gap-1.5">
              {/* ⌘K command palette trigger */}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className={
                  'hidden md:inline-flex items-center gap-2 h-8 px-2.5 ' +
                  'border border-[var(--border-default)] ' +
                  'bg-[var(--bg-subtle)] hover:bg-[var(--surface-hover)] ' +
                  'rounded-[var(--radius-md)] text-xs text-[var(--ink-tertiary)] ' +
                  'transition-colors'
                }
                aria-label="Buscar (Cmd+K)"
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Buscar</span>
                <kbd
                  className={
                    'ml-1 px-1.5 py-0.5 text-[10px] font-mono ' +
                    'bg-[var(--surface)] border border-[var(--border-default)] ' +
                    'rounded text-[var(--ink-tertiary)]'
                  }
                >
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className={
                  'inline-flex items-center justify-center w-8 h-8 ' +
                  'rounded-[var(--radius-md)] text-[var(--ink-secondary)] ' +
                  'hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] ' +
                  'transition-colors'
                }
                aria-label={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                title={isDarkMode ? 'Modo claro' : 'Modo oscuro'}
              >
                {isDarkMode ? (
                  <SunIcon className="w-4 h-4" />
                ) : (
                  <MoonIcon className="w-4 h-4" />
                )}
              </button>

              {/* Mobile avatar (logout via tap) */}
              <button
                type="button"
                onClick={handleLogout}
                className="md:hidden w-7 h-7 rounded-full bg-[var(--accent-default)] text-[var(--ink-on-accent)] text-xs font-semibold flex items-center justify-center"
                aria-label="Cerrar sesión"
              >
                {userInitials(user.name)}
              </button>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 px-4 md:px-6 py-4 bg-[var(--bg-base)]">
            {children}
          </main>
        </div>

        {/* ============ BOTTOM NAV (mobile) ============ */}
        <nav
          className={
            'md:hidden fixed bottom-0 left-0 right-0 z-20 h-14 ' +
            'bg-[var(--bg-elevated)] border-t border-[var(--border-default)] ' +
            'flex items-stretch'
          }
        >
          {primaryNav.slice(0, 5).map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  'flex-1 flex flex-col items-center justify-center gap-0.5 ' +
                  (active
                    ? 'text-[var(--accent-default)]'
                    : 'text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]')
                }
              >
                <item.icon className="w-4.5 h-4.5" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </ToastProvider>
  );
}

/* ============================================================
   NavLink — sidebar nav item
   ============================================================ */

function NavLink({
  item,
  active,
}: {
  item: NavigationItem;
  active: boolean;
}) {
  return (
    <Link
      href={item.href}
      className={
        'group flex items-center gap-2.5 px-3 h-8 ' +
        'rounded-[var(--radius-sm)] text-sm font-medium ' +
        'transition-colors ' +
        (active
          ? 'bg-[var(--surface-active)] text-[var(--ink-primary)]'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]')
      }
    >
      <item.icon
        className={
          'w-4 h-4 ' +
          (active
            ? 'text-[var(--accent-default)]'
            : 'text-[var(--ink-tertiary)] group-hover:text-[var(--ink-secondary)]')
        }
      />
      <span>{item.label}</span>
    </Link>
  );
}
