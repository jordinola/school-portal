'use client';

import { useTranslation } from 'react-i18next';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { EmptyState } from '@/components/common/EmptyState';

const ATTENDANCE_COLORS: Record<string, string> = {
  Present: '#22c55e',
  Absent: '#ef4444',
  Late: '#eab308',
};

interface Props {
  present: number;
  absent: number;
  late: number;
  attendanceRate: number;
}

interface CenterLabelProps {
  viewBox?: { cx?: number; cy?: number };
  rate: number;
}

function CenterLabel({ viewBox, rate }: CenterLabelProps) {
  const cx = viewBox?.cx ?? 0;
  const cy = viewBox?.cy ?? 0;
  return (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
      <tspan x={cx} dy="-0.4em" fontSize={22} fontWeight={700} fill="#111827">
        {rate.toFixed(1)}%
      </tspan>
      <tspan x={cx} dy="1.4em" fontSize={11} fill="#6b7280">
        attendance
      </tspan>
    </text>
  );
}

export function AttendanceChart({ present, absent, late, attendanceRate }: Props) {
  const { t } = useTranslation('dashboard');

  const isEmpty = present + absent + late === 0;

  const pieData = [
    { name: 'Present', value: present },
    { name: 'Absent', value: absent },
    { name: 'Late', value: late },
  ];

  return (
    <div className="bg-bg-surface rounded-xl shadow-sm p-6">
      <h3 className="text-base font-semibold text-text-secondary mb-3">
        {t('studentAttendanceChart')}
      </h3>
      {isEmpty ? (
        <EmptyState title={t('noAttendanceData')} />
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={pieData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={3}
              dataKey="value"
              labelLine={false}
              label={<CenterLabel rate={attendanceRate} />}
            >
              {pieData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={ATTENDANCE_COLORS[entry.name] ?? '#9ca3af'}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                fontSize: '12px',
              }}
            />
            <Legend
              iconType="circle"
              iconSize={10}
              wrapperStyle={{ fontSize: '12px' }}
            />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
