interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  color?: 'blue' | 'green' | 'purple' | 'orange' | 'red';
}

const borderColors: Record<NonNullable<StatCardProps['color']>, string> = {
  blue: 'border-l-blue-500',
  green: 'border-l-green-500',
  purple: 'border-l-purple-500',
  orange: 'border-l-orange-500',
  red: 'border-l-red-500',
};

const valueColors: Record<NonNullable<StatCardProps['color']>, string> = {
  blue: 'text-blue-600',
  green: 'text-green-600',
  purple: 'text-purple-600',
  orange: 'text-orange-600',
  red: 'text-red-600',
};

export function StatCard({ title, value, subtitle, color = 'blue' }: StatCardProps) {
  return (
    <div
      className={`bg-bg-surface rounded-xl shadow-sm border-l-4 ${borderColors[color]} p-5 flex flex-col gap-1`}
    >
      <p className="text-sm font-medium text-text-secondary">{title}</p>
      <p className={`text-3xl font-bold ${valueColors[color]}`}>{value}</p>
      {subtitle && <p className="text-xs text-text-muted mt-1">{subtitle}</p>}
    </div>
  );
}
