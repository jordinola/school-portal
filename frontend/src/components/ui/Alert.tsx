type AlertVariant = 'error' | 'success' | 'warning' | 'info';

const variantStyles: Record<AlertVariant, string> = {
  error: 'bg-danger-bg border-danger-text/30 text-danger-text',
  success: 'bg-success-bg border-success-text/30 text-success-text',
  warning: 'bg-warning-bg border-warning-text/30 text-warning-text',
  info: 'bg-info-bg border-info-text/30 text-info-text',
};

interface AlertProps {
  variant?: AlertVariant;
  message: string;
}

export function Alert({ variant = 'error', message }: AlertProps) {
  return (
    <div
      className={`rounded-md border px-4 py-3 text-sm ${variantStyles[variant]}`}
      role="alert"
    >
      {message}
    </div>
  );
}
