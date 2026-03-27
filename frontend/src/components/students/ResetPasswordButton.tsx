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

  const closeModal = () => setStage('idle');

  return (
    <>
      {/* Trigger button — always rendered so layout doesn't shift */}
      <button type="button" onClick={() => setStage('confirm')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors">
        🔑 {labelReset}
      </button>

      {/* Modal */}
      {(stage === 'confirm' || stage === 'loading' || stage === 'done') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white shadow-xl p-6 space-y-4">

            {(stage === 'confirm' || stage === 'loading') && (
              <>
                <h2 className="text-base font-semibold text-gray-900">Reset Password</h2>
                <p className="text-sm text-gray-600">{labelConfirmMessage}</p>
                {error && <p className="text-sm text-red-500">{error}</p>}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={closeModal} disabled={stage === 'loading'}
                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                    Cancel
                  </button>
                  <button type="button" onClick={handleConfirm} disabled={stage === 'loading'}
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">
                    {stage === 'loading' ? 'Resetting…' : 'Confirm'}
                  </button>
                </div>
              </>
            )}

            {stage === 'done' && (
              <>
                <h2 className="text-base font-semibold text-gray-900">Password Reset</h2>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-amber-800">New temporary password — copy before closing:</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 font-mono text-sm bg-white border border-amber-200 rounded px-2 py-1 text-amber-900 break-all">{tempPassword}</code>
                    <button type="button" onClick={handleCopy}
                      className="shrink-0 rounded bg-amber-600 px-2 py-1 text-xs text-white hover:bg-amber-700">
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button type="button" onClick={closeModal}
                    className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700">
                    Done
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      )}
    </>
  );
}
