'use client';
import { ReportCard } from '@/types/student';
import { ReportCardTable } from '../ReportCardTable';

export function ReportCardTab({ reportCards }: { reportCards: ReportCard[] }) {
  return <ReportCardTable reportCards={reportCards} />;
}
