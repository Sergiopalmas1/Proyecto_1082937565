'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  LayoutDashboard,
  Beef,
  Home,
  Droplet,
  Syringe,
  Activity,
  FileText,
  Users,
  ShieldCheck,
  Plus,
  ChevronRight,
} from 'lucide-react';
import type { SafeUser } from '@/lib/types';

type Role = SafeUser['role'];

interface NavCommand {
  id: string;
  type: 'nav';
  label: string;
  description?: string;
  href: string;
  group: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  roles?: Role[];
}

interface CattleSearchResult {
  id: string;
  code: string;
  name: string | null;
  sex: 'macho' | 'hembra';
}

const NAV_COMMANDS: NavCommand[] = [
  { id: 'nav-dashboard', type: 'nav', label: 'Ir al Dashboard', href: '/dashboard', group: 'Navegar', icon: LayoutDashboard },
  { id: 'nav-cattle', type: 'nav', label: 'Ver animales', href: '/cattle', group: 'Navegar', icon: Beef },
  { id: 'nav-sheds', type: 'nav', label: 'Ver bodegas', href: '/sheds', group: 'Navegar', icon: Home, roles: ['admin'] },
  { id: 'nav-milk', type: 'nav', label: 'Producción láctea', href: '/milk', group: 'Navegar', icon: Droplet },
  { id: 'nav-milk-history', type: 'nav', label: 'Histórico de producción', href: '/milk/history', group: 'Navegar', icon: Droplet },
  { id: 'nav-vac', type: 'nav', label: 'Vacunaciones', href: '/vaccinations', group: 'Navegar', icon: Syringe, roles: ['admin', 'veterinario'] },
  { id: 'nav-repro', type: 'nav', label: 'Reproducción', href: '/reproduction', group: 'Navegar', icon: Activity, roles: ['admin', 'veterinario'] },
  { id: 'nav-reports', type: 'nav', label: 'Reportes', href: '/reports', group: 'Navegar', icon: FileText, roles: ['admin', 'veterinario'] },
  { id: 'nav-users', type: 'nav', label: 'Usuarios', href: '/admin/users', group: 'Administración', icon: Users, roles: ['admin'] },
  { id: 'nav-audit', type: 'nav', label: 'Auditoría', href: '/admin/audit', group: 'Administración', icon: ShieldCheck, roles: ['admin'] },
  { id: 'nav-db-setup', type: 'nav', label: 'Configuración de BD', href: '/admin/db-setup', group: 'Administración', icon: ShieldCheck, roles: ['admin'] },
  { id: 'act-new-cattle', type: 'nav', label: 'Crear animal', description: 'Registrar un nuevo animal', href: '/cattle/new', group: 'Acciones', icon: Plus, roles: ['admin', 'veterinario'] },
  { id: 'act-new-shed', type: 'nav', label: 'Crear bodega', href: '/sheds/new', group: 'Acciones', icon: Plus, roles: ['admin'] },
  { id: 'act-new-vac', type: 'nav', label: 'Registrar vacunación', href: '/vaccinations/new', group: 'Acciones', icon: Plus, roles: ['admin', 'veterinario'] },
];

interface Props {
  open: boolean;
  onClose: () => void;
  user: SafeUser;
}

export function CommandPalette({ open, onClose, user }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [cattleResults, setCattleResults] = useState<CattleSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset state when closing
  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      setCattleResults([]);
    } else {
      // Focus on open
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // ESC para cerrar
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  // Debounced search a animales
  useEffect(() => {
    if (!query || query.length < 2) {
      setCattleResults([]);
      return;
    }
    const t = setTimeout(() => {
      setSearching(true);
      fetch(`/api/cattle`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => {
          const list: CattleSearchResult[] = Array.isArray(data) ? data : (data?.cattle ?? []);
          const q = query.toLowerCase();
          const filtered = list
            .filter((c) => c.code.toLowerCase().includes(q) || (c.name ?? '').toLowerCase().includes(q))
            .slice(0, 8);
          setCattleResults(filtered);
        })
        .catch(() => setCattleResults([]))
        .finally(() => setSearching(false));
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  // Comandos de navegación filtrados por rol y query
  const navCommands = useMemo(() => {
    const filtered = NAV_COMMANDS.filter((c) => {
      if (c.roles && !c.roles.includes(user.role)) return false;
      if (!query) return true;
      const q = query.toLowerCase();
      return c.label.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q);
    });
    return filtered;
  }, [query, user.role]);

  // Lista unificada para navegación con teclado
  type FlatItem =
    | { kind: 'nav'; cmd: NavCommand }
    | { kind: 'cattle'; cattle: CattleSearchResult };

  const flatItems: FlatItem[] = useMemo(
    () => [
      ...navCommands.map<FlatItem>((cmd) => ({ kind: 'nav', cmd })),
      ...cattleResults.map<FlatItem>((cattle) => ({ kind: 'cattle', cattle })),
    ],
    [navCommands, cattleResults]
  );

  // Reset active index when items change
  useEffect(() => {
    setActiveIndex(0);
  }, [flatItems.length]);

  const executeItem = useCallback(
    (item: FlatItem) => {
      onClose();
      if (item.kind === 'nav') {
        router.push(item.cmd.href);
      } else {
        router.push(`/cattle/${item.cattle.id}`);
      }
    },
    [onClose, router]
  );

  // Keyboard navigation
  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(flatItems.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = flatItems[activeIndex];
      if (item) executeItem(item);
    }
  };

  // Agrupar nav commands
  const navGroups = useMemo(() => {
    const groups = new Map<string, NavCommand[]>();
    for (const c of navCommands) {
      const g = groups.get(c.group) ?? [];
      g.push(c);
      groups.set(c.group, g);
    }
    return [...groups.entries()];
  }, [navCommands]);

  let runningIdx = 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
        >
          <div className="absolute inset-0 bg-[var(--bg-overlay)] backdrop-blur-sm" aria-hidden />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.15 }}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            className={
              'relative w-full max-w-xl rounded-[var(--radius-lg)] ' +
              'bg-[var(--surface)] border border-[var(--border-default)] ' +
              'shadow-[var(--shadow-lg)] overflow-hidden'
            }
          >
            {/* Search */}
            <div className="flex items-center gap-2 px-4 h-12 border-b border-[var(--border-default)]">
              <Search className="w-4 h-4 text-[var(--ink-tertiary)]" strokeWidth={1.5} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKeyDown}
                placeholder="Buscar animal, página o acción..."
                className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none"
              />
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[var(--ink-tertiary)]">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[60vh] overflow-y-auto py-2">
              {navGroups.map(([groupName, cmds]) => (
                <div key={groupName} className="mb-2">
                  <div className="px-4 py-1 text-[10px] uppercase tracking-wider text-[var(--ink-tertiary)] font-semibold">
                    {groupName}
                  </div>
                  {cmds.map((cmd) => {
                    const idx = runningIdx++;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem({ kind: 'nav', cmd })}
                        className={
                          'w-full flex items-center gap-2.5 px-4 h-9 text-sm text-left ' +
                          (isActive
                            ? 'bg-[var(--surface-active)] text-[var(--ink-primary)]'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)]')
                        }
                      >
                        <cmd.icon
                          className={
                            'w-4 h-4 ' +
                            (isActive ? 'text-[var(--accent-default)]' : 'text-[var(--ink-tertiary)]')
                          }
                          strokeWidth={1.5}
                        />
                        <span className="flex-1 truncate">{cmd.label}</span>
                        {cmd.description && (
                          <span className="text-xs text-[var(--ink-tertiary)] truncate">{cmd.description}</span>
                        )}
                        {isActive && <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-tertiary)]" strokeWidth={1.5} />}
                      </button>
                    );
                  })}
                </div>
              ))}

              {(cattleResults.length > 0 || searching) && (
                <div className="mb-2">
                  <div className="px-4 py-1 text-[10px] uppercase tracking-wider text-[var(--ink-tertiary)] font-semibold flex items-center justify-between">
                    <span>Animales</span>
                    {searching && <span className="font-normal text-[var(--ink-tertiary)] normal-case">buscando…</span>}
                  </div>
                  {cattleResults.map((c) => {
                    const idx = runningIdx++;
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => executeItem({ kind: 'cattle', cattle: c })}
                        className={
                          'w-full flex items-center gap-2.5 px-4 h-9 text-sm text-left ' +
                          (isActive
                            ? 'bg-[var(--surface-active)] text-[var(--ink-primary)]'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)]')
                        }
                      >
                        <Beef className="w-4 h-4 text-[var(--ink-tertiary)]" strokeWidth={1.5} />
                        <span className="font-mono text-xs text-[var(--ink-tertiary)] w-16 shrink-0">{c.code}</span>
                        <span className="flex-1 truncate text-[var(--ink-primary)]">{c.name ?? '—'}</span>
                        <span className="text-xs text-[var(--ink-tertiary)]">{c.sex === 'hembra' ? '♀' : '♂'}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {flatItems.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-[var(--ink-tertiary)]">
                  Sin resultados para &quot;{query}&quot;
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 h-9 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] text-[10px] text-[var(--ink-tertiary)]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="font-mono px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)]">↑↓</kbd>
                  navegar
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="font-mono px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)]">↵</kbd>
                  abrir
                </span>
              </div>
              <span>SIGBOVINO</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function useCommandPaletteShortcut(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setOpen]);
}
