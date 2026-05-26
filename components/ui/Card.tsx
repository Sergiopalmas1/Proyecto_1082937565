'use client';

import React from 'react';

/**
 * Card — single Tech-agro / Linear minimal variant.
 *
 * Backwards-compat: `variant` prop accepts the legacy `default | elevated | outlined`
 * but they all render the same baseline (border + surface + radius-lg).
 * Existing pages keep compiling.
 */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  /** Legacy prop — ignored visually, kept for API compat. */
  variant?: 'default' | 'elevated' | 'outlined';
  /** If `true`, removes the default padding so Card.Header/Body/Footer drive spacing. */
  noPadding?: boolean;
}

function CardRoot({
  children,
  className = '',
  noPadding = false,
  variant: _variant, // intentionally unused — single visual style
  ...rest
}: CardProps) {
  // mark legacy variant prop as used to satisfy noUnusedLocals
  void _variant;
  return (
    <div
      className={
        'bg-[var(--surface)] border border-[var(--border-default)] ' +
        'rounded-[var(--radius-lg)] shadow-[var(--shadow-sm)] ' +
        (noPadding ? '' : 'p-5 ') +
        className
      }
      {...rest}
    >
      {children}
    </div>
  );
}

function CardHeader({
  children,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={
        'px-5 py-4 border-b border-[var(--border-default)] ' +
        'flex items-center justify-between gap-3 ' +
        className
      }
      {...rest}
    >
      {children}
    </div>
  );
}

function CardBody({
  children,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`px-5 py-4 ${className}`} {...rest}>
      {children}
    </div>
  );
}

function CardFooter({
  children,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={
        'px-5 py-3 border-t border-[var(--border-default)] ' +
        'flex items-center justify-end gap-2 ' +
        className
      }
      {...rest}
    >
      {children}
    </div>
  );
}

type CardComponent = typeof CardRoot & {
  Header: typeof CardHeader;
  Body: typeof CardBody;
  Footer: typeof CardFooter;
};

const CardWithSubcomponents = CardRoot as CardComponent;
CardWithSubcomponents.Header = CardHeader;
CardWithSubcomponents.Body = CardBody;
CardWithSubcomponents.Footer = CardFooter;

export const Card = CardWithSubcomponents;
export default Card;
