type BadgeVariant = 'green' | 'red' | 'blue' | 'yellow' | 'gray' | 'purple';

const styles: Record<BadgeVariant, string> = {
  green: 'bg-success-bg text-success-text',
  red: 'bg-danger-bg text-danger-text',
  blue: 'bg-info-bg text-info-text',
  yellow: 'bg-warning-bg text-warning-text',
  gray: 'bg-neutral-bg text-neutral-text',
  purple: 'bg-purple-bg text-purple-text',
};

interface BadgeProps {
  variant: BadgeVariant;
  label: string;
}

export function Badge({ variant, label }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[variant]}`}
    >
      {label}
    </span>
  );
}
