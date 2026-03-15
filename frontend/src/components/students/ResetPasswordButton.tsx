'use client';
import { useState } from 'react';
import { resetStudentPassword, resetTeacherPassword } from '@/lib/students.api';

interface Props {
  resourceType: 'student' | 'teacher';
  resourceId: number;
  labelReset: string;
  labelConfirmMessage: string;
}

export function ResetPasswordButton({ resourceType, resourceId, labelReset, labelConfirmMessage }: Props) {
  const [stage, setStage] = useState<'idle' | 'confirm' | 'loading' | 'done'>('idle');
  const [tempPassword, setTempPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setStage('loading');
    setError('');
    try {
      const fn = resourceType === 'student' ? resetStudentPassword : resetTeacherPassword;
      const result = await fn(resourceId);
      setTempPassword(result.tempPassword);
      setStage('done');
    } catch {
      setError('Failed to reset password. Please try again.');
      setStage('idle');
    }
  };

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(tempPassword); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* noop */ }
  };

  if (stage === 'idle') {
    return (
      <button type="button" onClick={() => setStage('confirm')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors">
        🔑 {labelReset}
      </button>
    );
  }

  if (stage === 'confirm') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-text-secondary">{labelConfirmMessage}</span>
        <button type="button" onClick={() => setStage('idle')}
          className="rounded-lg border border-border-subtle px-3 py-1.5 text-sm text-text-primary hover:bg-bg-subtle">
          Cancel
        </button>
        <button type="button" onClick={handleConfirm}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700">
          Confirm
        </button>
      </div>
    );
  }

  if (stage === 'loading') {
    return <span className="text-sm text-text-muted">Resetting...</span>;
  }

  // done
  return (
    <div className="flex flex-col gap-2 max-w-sm">
      {error && <p className="text-sm text-red-500">{error}</p>}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
        <p className="text-xs font-semibold text-amber-800">New temporary password — copy before closing:</p>
        <div className="flex items-center gap-2">
          <code className="flex-1 font-mono text-sm bg-white border border-amber-200 rounded px-2 py-1 text-amber-900">{tempPassword}</code>
          <button type="button" onClick={handleCopy}
            className="shrink-0 rounded bg-amber-600 px-2 py-1 text-xs text-white hover:bg-amber-700">
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <button type="button" onClick={() => setStage('idle')}
          className="text-xs text-amber-700 hover:underline">Dismiss</button>
      </div>
    </div>
  );
}
