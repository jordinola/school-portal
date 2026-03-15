'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/axios';
import { getEnrollmentStatus, uploadFile, EnrollmentStatusResult } from '@/lib/students.api';

interface AcademicYear { academicYearId: number; yearName: string; isCurrent: boolean; }
interface GradeLevel { gradeLevelId: number; levelName: string; schoolLevel: { name: string }; }
interface Section { sectionId: number; sectionName: string; }

interface Props { studentId: number; }

export function EnrollAcademicYearTab({ studentId }: Props) {
  const { t } = useTranslation('students');

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  const [selectedYear, setSelectedYear] = useState('');
  const [selectedGradeLevel, setSelectedGradeLevel] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofUrl, setProofUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatusResult | null | 'loading'>('loading');

  // Fetch academic years on mount
  useEffect(() => {
    apiClient.get<{ data: AcademicYear[] }>('/api/academic-years')
      .then((r) => setYears(r.data.data))
      .catch(() => {});
  }, []);

  // Check enrollment status when year changes
  useEffect(() => {
    if (!selectedYear) { setEnrollmentStatus(null); return; }
    setEnrollmentStatus('loading');
    getEnrollmentStatus(studentId, parseInt(selectedYear, 10))
      .then((s) => setEnrollmentStatus(s))
      .catch(() => setEnrollmentStatus(null));
  }, [selectedYear, studentId]);

  // Fetch grade levels when year changes
  useEffect(() => {
    if (!selectedYear) { setGradeLevels([]); setSelectedGradeLevel(''); return; }
    apiClient.get<{ data: GradeLevel[] }>(`/api/grade-levels?academicYearId=${selectedYear}`)
      .then((r) => setGradeLevels(r.data.data))
      .catch(() => {});
    setSelectedGradeLevel('');
    setSections([]);
    setSelectedSection('');
  }, [selectedYear]);

  // Fetch sections when grade level changes
  useEffect(() => {
    if (!selectedGradeLevel || !selectedYear) { setSections([]); setSelectedSection(''); return; }
    apiClient.get<{ data: Section[] }>(`/api/sections?gradeLevelId=${selectedGradeLevel}&academicYearId=${selectedYear}`)
      .then((r) => setSections(r.data.data))
      .catch(() => {});
    setSelectedSection('');
  }, [selectedGradeLevel, selectedYear]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    setUploading(true);
    try {
      const result = await uploadFile(file);
      setProofUrl(result.url);
    } catch {
      setSubmitError('File upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedSection || !proofUrl) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await apiClient.post('/api/grade-history', {
        studentId,
        sectionId: parseInt(selectedSection, 10),
        academicYearId: parseInt(selectedYear, 10),
        paymentProofUrl: proofUrl,
      });
      setSubmitSuccess(true);
      // Refresh enrollment status
      const status = await getEnrollmentStatus(studentId, parseInt(selectedYear, 10));
      setEnrollmentStatus(status);
    } catch {
      setSubmitError('Enrollment failed. The student may already be enrolled for this year.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAlreadyEnrolled = enrollmentStatus !== 'loading' && enrollmentStatus !== null;

  return (
    <div className="max-w-lg space-y-5">
      <p className="text-sm text-text-muted">{t('enrollAcademicYear')}</p>

      {/* Academic Year */}
      <div>
        <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Academic Year</label>
        <select value={selectedYear} onChange={(e) => { setSelectedYear(e.target.value); setSubmitSuccess(false); }}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary">
          <option value="">— Select year —</option>
          {years.map((y) => (
            <option key={y.academicYearId} value={y.academicYearId}>
              {y.yearName}{y.isCurrent ? ' (Current)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Already enrolled — State B */}
      {selectedYear && enrollmentStatus === 'loading' && (
        <p className="text-sm text-text-muted">Checking enrollment status...</p>
      )}

      {selectedYear && isAlreadyEnrolled && enrollmentStatus && (
        <>
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 space-y-3">
            <p className="text-sm font-semibold text-blue-800">{t('alreadyEnrolled')}</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-text-muted uppercase">Grade Level</p>
                <p className="font-medium text-blue-900">{enrollmentStatus.gradeLevel}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted uppercase">Section</p>
                <p className="font-medium text-blue-900">{enrollmentStatus.section}</p>
              </div>
              <div>
                <p className="text-xs text-text-muted uppercase">Status</p>
                <span className="inline-block bg-green-100 text-green-800 text-xs font-semibold px-2 py-0.5 rounded-full">
                  {enrollmentStatus.status}
                </span>
              </div>
              {enrollmentStatus.paymentProofUrl && (
                <div>
                  <p className="text-xs text-text-muted uppercase">{t('paymentProof')}</p>
                  <a href={enrollmentStatus.paymentProofUrl} target="_blank" rel="noreferrer"
                    className="text-sm text-primary-text underline">{t('viewProof')}</a>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-yellow-50 border border-yellow-200 p-4 flex gap-3">
            <span className="text-lg mt-0.5">⚠️</span>
            <div>
              <p className="text-sm font-semibold text-yellow-800">{t('reassignNote')}</p>
              <p className="text-xs text-yellow-700 mt-1">{t('reassignDesc')}</p>
              <Link href="/grade-levels"
                className="inline-block mt-2 text-xs font-semibold text-primary-text bg-primary-subtle px-3 py-1.5 rounded-lg">
                → {t('goToGradeLevels')}
              </Link>
            </div>
          </div>
        </>
      )}

      {/* Not enrolled — State A */}
      {selectedYear && enrollmentStatus === null && !submitSuccess && (
        <>
          <div>
            <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Grade Level</label>
            <select value={selectedGradeLevel} onChange={(e) => setSelectedGradeLevel(e.target.value)}
              disabled={gradeLevels.length === 0}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50">
              <option value="">— Select grade level —</option>
              {gradeLevels.map((g) => (
                <option key={g.gradeLevelId} value={g.gradeLevelId}>
                  {g.levelName} — {g.schoolLevel.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Section</label>
            <select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}
              disabled={sections.length === 0}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50">
              <option value="">— Select section —</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>{s.sectionName}</option>
              ))}
            </select>
          </div>

          {/* Payment proof upload */}
          <div>
            <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">{t('paymentProof')}</label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-xl p-6 cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
              <span className="text-2xl mb-2">🖼️</span>
              <span className="text-sm text-text-primary font-medium">{t('uploadInstruction')}</span>
              <span className="text-xs text-text-muted mt-1">{t('uploadHint')}</span>
              <input type="file" className="hidden" accept=".jpg,.jpeg,.png,.pdf" onChange={handleFileChange} />
            </label>
            {proofFile && (
              <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-sm">
                <span>✅</span>
                <span className="flex-1 text-green-800 font-medium truncate">{proofFile.name}</span>
                {uploading && <span className="text-xs text-gray-500">Uploading...</span>}
                {!uploading && proofUrl && <span className="text-xs text-green-600">Uploaded</span>}
              </div>
            )}
          </div>

          {submitError && (
            <p className="text-sm text-red-600">{submitError}</p>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!selectedSection || !proofUrl || submitting || uploading}
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50 transition-colors">
            {submitting ? '...' : t('confirmEnrollment')}
          </button>
        </>
      )}

      {submitSuccess && (
        <div className="rounded-lg bg-green-50 border border-green-200 p-4">
          <p className="text-sm font-semibold text-green-800">Enrollment confirmed successfully.</p>
        </div>
      )}
    </div>
  );
}
