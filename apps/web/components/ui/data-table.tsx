import type {
  ReactNode,
  TableHTMLAttributes,
  ThHTMLAttributes,
  TdHTMLAttributes,
} from 'react';

type Align = 'left' | 'right' | 'center';

interface DataTableProps extends TableHTMLAttributes<HTMLTableElement> {
  children: ReactNode;
}

export function DataTable({
  children,
  className = '',
  ...rest
}: DataTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table
        className={['w-full border-collapse text-sm', className].join(' ')}
        {...rest}
      >
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-border bg-surface-2/50">{children}</thead>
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
        'border-b border-border/70 last:border-0 transition-colors hover:bg-surface-2/40',
        highlight ? 'bg-accent/[0.04]' : '',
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
        'whitespace-nowrap px-3 py-2.5 text-xs font-medium text-text-secondary',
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
        'whitespace-nowrap px-3 py-2.5 text-sm text-text-primary',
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
