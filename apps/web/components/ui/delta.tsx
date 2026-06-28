interface DeltaProps {
  value: number | null | undefined;
  digits?: number;
  noSign?: boolean;
  className?: string;
}

export function Delta({
  value,
  digits = 1,
  noSign = false,
  className = '',
}: DeltaProps) {
  if (value == null || Number.isNaN(value)) {
    return <span className="font-mono text-text-tertiary">—</span>;
  }
  const positive = value > 0;
  const negative = value < 0;
  const display = noSign
    ? Math.abs(value).toFixed(digits)
    : `${positive ? '+' : ''}${value.toFixed(digits)}`;
  const tone = positive
    ? 'text-positive'
    : negative
    ? 'text-negative'
    : 'text-text-secondary';

  return (
    <span
      className={[
        'font-mono font-medium tabular-nums',
        tone,
        className,
      ].join(' ')}
    >
      {display}
    </span>
  );
}
