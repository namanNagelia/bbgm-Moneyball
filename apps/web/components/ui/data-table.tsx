import type { ReactNode, TableHTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react';

type Align = 'left' | 'right' | 'center';

interface DataTableProps extends TableHTMLAttributes<HTMLTableElement> {
  children: ReactNode;
}

export function DataTable({ children, className = '', ...rest }: DataTableProps) {
  return (
    <div className="overflow-x-auto border border-border/60">
      <table
        className={[
          'w-full border-collapse text-sm',
          className,
        ].join(' ')}
        {...rest}
      >
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-border bg-surface-2/60">{children}</thead>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

interface RowProps {
  children: ReactNode;
  highlight?: boolean;
  className?: string;
}

export function TR({ children, highlight = false, className = '' }: RowProps) {
  return (
    <tr
      className={[
        'border-b border-border/40 transition-colors hover:bg-surface-2/40',
        highlight ? 'bg-cyan/[0.04]' : '',
        className,
      ].join(' ')}
    >
      {children}
    </tr>
  );
}

interface ThProps extends ThHTMLAttributes<HTMLTableCellElement> {
  align?: Align;
}

const ALIGN: Record<Align, string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

export function TH({
  children,
  align = 'left',
  className = '',
  ...rest
}: ThProps) {
  return (
    <th
      className={[
        'sticky top-0 z-[1] whitespace-nowrap px-3 py-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-text-secondary',
        ALIGN[align],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </th>
  );
}

interface TdProps extends TdHTMLAttributes<HTMLTableCellElement> {
  align?: Align;
  mono?: boolean;
}

export function TD({
  children,
  align = 'left',
  mono = false,
  className = '',
  ...rest
}: TdProps) {
  return (
    <td
      className={[
        'whitespace-nowrap px-3 py-2.5 text-text-primary',
        ALIGN[align],
        mono ? 'font-mono tabular-nums' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </td>
  );
}
