type AlertVariant = 'error' | 'success' | 'warning' | 'info';

const variantStyles: Record<AlertVariant, string> = {
  error: 'bg-red-50 border-red-200 text-red-800',
  success: 'bg-green-50 border-green-200 text-green-800',
  warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
  info: 'bg-blue-50 border-blue-200 text-blue-800',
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
