'use client';

import React, { createContext, useContext } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Skeleton } from './Skeleton';

/* ============================================================
   Density context (Compact == Linear style, Normal == roomier)
   ============================================================ */

type Density = 'compact' | 'normal';

const DensityCtx = createContext<Density>('normal');

const padY: Record<Density, string> = {
  compact: 'py-1.5',
  normal: 'py-3',
};

/* ============================================================
   <Table>
   ============================================================ */

export interface TableProps {
  children?: React.ReactNode;
  className?: string;
  density?: Density;
  /** Show skeleton rows instead of children when true. */
  loading?: boolean;
  /** Number of skeleton rows / columns to render when `loading`. */
  loadingRows?: number;
  loadingCols?: number;
  /** Element rendered when there are no rows. Pass an EmptyState here. */
  emptyState?: React.ReactNode;
  /** Manual flag to render the emptyState. Defaults to `false`. */
  empty?: boolean;
}

export function Table({
  children,
  className = '',
  density = 'normal',
  loading = false,
  loadingRows = 5,
  loadingCols = 5,
  emptyState,
  empty = false,
}: TableProps) {
  return (
    <DensityCtx.Provider value={density}>
      <div
        className={
          'relative overflow-x-auto border border-[var(--border-default)] ' +
          `rounded-[var(--radius-lg)] bg-[var(--surface)] ${className}`
        }
      >
        {loading ? (
          <TableSkeleton rows={loadingRows} cols={loadingCols} density={density} />
        ) : empty && emptyState ? (
          <div className="p-6">{emptyState}</div>
        ) : (
          <table className="w-full border-collapse text-sm">
            {children}
          </table>
        )}
      </div>
    </DensityCtx.Provider>
  );
}

/* ============================================================
   Skeleton for loading state
   ============================================================ */

function TableSkeleton({
  rows,
  cols,
  density,
}: {
  rows: number;
  cols: number;
  density: Density;
}) {
  return (
    <div>
      {/* Mock header */}
      <div
        className={
          'flex border-b border-[var(--border-default)] bg-[var(--bg-subtle)] ' +
          `px-4 ${padY[density]}`
        }
      >
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="flex-1 px-2">
            <Skeleton variant="text" width="60%" />
          </div>
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className={
            'flex border-b border-[var(--border-default)] last:border-b-0 ' +
            `px-4 ${padY[density]}`
          }
        >
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="flex-1 px-2">
              <Skeleton variant="text" width={`${50 + ((r + c) * 17) % 40}%`} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ============================================================
   <TableHead> / <TableBody> / <TableRow>
   ============================================================ */

export interface TableHeadProps {
  children: React.ReactNode;
  className?: string;
  /** Sticky header (default true). */
  sticky?: boolean;
}

export function TableHead({
  children,
  className = '',
  sticky = true,
}: TableHeadProps) {
  return (
    <thead
      className={
        (sticky ? 'sticky top-0 z-10 ' : '') +
        'bg-[var(--bg-subtle)] ' +
        className
      }
    >
      {children}
    </thead>
  );
}

export function TableBody({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <tbody className={className}>{children}</tbody>;
}

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  children: React.ReactNode;
  /** Adds hover style and pointer cursor. */
  interactive?: boolean;
  selected?: boolean;
}

export function TableRow({
  children,
  className = '',
  interactive = false,
  selected = false,
  ...rest
}: TableRowProps) {
  const interactiveCls =
    interactive || rest.onClick
      ? 'cursor-pointer hover:bg-[var(--surface-hover)] '
      : 'hover:bg-[var(--surface-hover)] ';
  const selectedCls = selected ? 'bg-[var(--accent-subtle)] ' : '';
  return (
    <tr
      className={
        'border-b border-[var(--border-default)] last:border-b-0 transition-colors ' +
        `${interactiveCls}${selectedCls}${className}`
      }
      {...rest}
    >
      {children}
    </tr>
  );
}

/* ============================================================
   <TableHeaderCell>  (sortable)
   ============================================================ */

export type SortDirection = 'asc' | 'desc' | null;

export interface TableHeaderCellProps
  extends React.ThHTMLAttributes<HTMLTableCellElement> {
  children: React.ReactNode;
  /** Enables the sort indicator and click handler. */
  sortable?: boolean;
  /** Current sort direction for this column. */
  sortDirection?: SortDirection;
  /** Called when user clicks the header (only when sortable). */
  onSort?: () => void;
  /** Right-align numeric headers. */
  numeric?: boolean;
}

export function TableHeaderCell({
  children,
  sortable = false,
  sortDirection = null,
  onSort,
  numeric = false,
  className = '',
  ...rest
}: TableHeaderCellProps) {
  const density = useContext(DensityCtx);
  const align = numeric ? 'text-right' : 'text-left';
  const interactive = sortable && onSort ? 'cursor-pointer select-none hover:text-[var(--ink-primary)]' : '';
  const Icon =
    sortDirection === 'asc' ? ArrowUp : sortDirection === 'desc' ? ArrowDown : ArrowUpDown;
  return (
    <th
      scope="col"
      className={
        `px-4 ${padY[density]} ${align} ${interactive} ` +
        'text-xs font-medium uppercase tracking-wide ' +
        'text-[var(--ink-tertiary)] ' +
        className
      }
      onClick={sortable ? onSort : undefined}
      aria-sort={
        sortDirection === 'asc'
          ? 'ascending'
          : sortDirection === 'desc'
          ? 'descending'
          : sortable
          ? 'none'
          : undefined
      }
      {...rest}
    >
      <span
        className={`inline-flex items-center gap-1 ${numeric ? 'justify-end w-full' : ''}`}
      >
        {children}
        {sortable && (
          <Icon className="w-3 h-3 opacity-70" strokeWidth={1.5} />
        )}
      </span>
    </th>
  );
}

/* ============================================================
   <TableCell>
   ============================================================ */

export interface TableCellProps
  extends React.TdHTMLAttributes<HTMLTableCellElement> {
  children: React.ReactNode;
  /** Right-align + apply tabular-nums. */
  numeric?: boolean;
  /** Muted text color (for secondary data). */
  muted?: boolean;
}

export function TableCell({
  children,
  numeric = false,
  muted = false,
  className = '',
  ...rest
}: TableCellProps) {
  const density = useContext(DensityCtx);
  return (
    <td
      className={
        `px-4 ${padY[density]} ` +
        (numeric ? 'text-right tabular-nums ' : 'text-left ') +
        (muted ? 'text-[var(--ink-secondary)] ' : 'text-[var(--ink-primary)] ') +
        className
      }
      {...rest}
    >
      {children}
    </td>
  );
}

/* ============================================================
   Legacy named exports (backwards compatibility)
   ============================================================ */

export const Thead = TableHead;
export const Tbody = TableBody;
export const Tr = TableRow;
export const Th = TableHeaderCell;
export const Td = TableCell;

export default Table;
