import { useRef } from 'react';
import {
  BookOpen,
  Clock,
  GraduationCap,
  Handshake,
  Award,
  Users,
  Printer,
  Download,
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import { Card, CardHeader, CardContent, Skeleton, SkeletonStatGrid, useToast } from '../primitives';
import { Button } from '../primitives/Button';
import { useReportsSummary } from '../../hooks/useApi';

function BarList({
  items,
  emptyText,
}: {
  items: Array<{ label: string; value: number }>;
  emptyText: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-on-surface-variant py-4">{emptyText}</p>;
  }
  const total = items.reduce((sum, i) => sum + i.value, 0) || 1;
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const widthPct = Math.max(4, Math.round((item.value / max) * 100));
        const sharePct = Math.round((item.value / total) * 100);
        const label = item.label.replace(/_/g, ' ');
        return (
          <div
            key={item.label}
            title={`${label}: ${item.value} (${sharePct}%)`}
            className="group space-y-1.5 rounded-lg p-1.5 -mx-1.5 hover:bg-surface transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-primary font-medium capitalize truncate">{label}</span>
              <span className="text-xs text-on-surface-variant tabular-nums shrink-0">
                <strong className="text-primary font-semibold">{item.value}</strong>
                <span className="ml-1.5">({sharePct}%)</span>
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-secondary group-hover:bg-primary transition-all duration-300"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function escapeCsvCell(value: string | number) {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function Reports() {
  const { data, isLoading, error } = useReportsSummary();
  const { showToast } = useToast();
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Kganya-Edu-Bridge Impact Report',
  });

  const totals = data?.totals;

  const kpis = [
    { label: 'Schools Registered', value: totals?.schools ?? 0, icon: GraduationCap, tone: 'bg-amber-100 text-amber-900' },
    { label: 'Shared Resources', value: totals?.resources ?? 0, icon: BookOpen, tone: 'bg-secondary/10 text-secondary' },
    { label: 'Completed Sessions', value: totals?.completedSessions ?? 0, icon: Users, tone: 'bg-green-100 text-green-900' },
    { label: 'Verified Hours', value: (totals?.verifiedHours ?? 0).toFixed(1), icon: Clock, tone: 'bg-tertiary-container text-on-tertiary-container' },
    { label: 'Active Partnerships', value: totals?.activePartnerships ?? 0, icon: Handshake, tone: 'bg-blue-100 text-blue-900' },
    { label: 'My SACE CPD Points', value: totals?.sacePointsEarned ?? 0, icon: Award, tone: 'bg-secondary/10 text-secondary' },
  ];

  const handleExportCsv = () => {
    if (!data) return;
    const rows: Array<Array<string | number>> = [
      ['Section', 'Category', 'Value'],
      ['Totals', 'Schools Registered', totals?.schools ?? 0],
      ['Totals', 'Shared Resources', totals?.resources ?? 0],
      ['Totals', 'Completed Sessions', totals?.completedSessions ?? 0],
      ['Totals', 'Verified Hours', (totals?.verifiedHours ?? 0).toFixed(1)],
      ['Totals', 'Active Partnerships', totals?.activePartnerships ?? 0],
      ['Totals', 'My SACE CPD Points', totals?.sacePointsEarned ?? 0],
      ...(data.resourcesBySubject ?? []).map((r) => ['Resources by Subject', r.subject, r.count]),
      ...(data.resourcesByType ?? []).map((r) => ['Resources by Format', r.type, r.count]),
      ...(data.sessionsByStatus ?? []).map((r) => ['Sessions by Status', r.status, r.count]),
      ...(data.schoolsByProvince ?? []).map((r) => ['Schools by Province', r.province, r.count]),
    ];

    const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kganya-impact-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Report exported as CSV.', 'success');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Impact Reports</h1>
          <p className="text-on-surface-variant text-sm sm:text-base">
            Collaboration metrics across South African partner schools
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!data}>
            <Download className="w-4 h-4 mr-1.5" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handlePrint()} disabled={!data}>
            <Printer className="w-4 h-4 mr-1.5" />
            Print / PDF
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {error instanceof Error ? error.message : 'Unable to load reports.'}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-6">
          <SkeletonStatGrid count={6} />
          <div className="grid md:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-6 shadow-ambient border border-primary/[0.06] space-y-4">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div ref={printRef} className="space-y-8">
          <div className="hidden print:block pb-4 border-b border-primary/20">
            <h1 className="text-2xl font-serif font-bold text-primary">
              Kganya-Edu-Bridge — Impact Report
            </h1>
            <p className="text-xs text-on-surface-variant">
              Generated {new Date().toLocaleDateString()}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label} padding="md" elevated>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-2xl font-bold text-primary tabular-nums">{kpi.value}</p>
                      <p className="text-xs sm:text-sm text-on-surface-variant truncate">{kpi.label}</p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <Card padding="lg" elevated>
              <div className="flex items-baseline justify-between mb-4">
                <CardHeader>Resources by Subject</CardHeader>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {(data?.resourcesBySubject ?? []).reduce((s, r) => s + r.count, 0)} total
                </span>
              </div>
              <CardContent>
                <BarList
                  items={(data?.resourcesBySubject ?? []).map((r) => ({
                    label: r.subject,
                    value: r.count,
                  }))}
                  emptyText="No shared resources yet."
                />
              </CardContent>
            </Card>

            <Card padding="lg" elevated>
              <div className="flex items-baseline justify-between mb-4">
                <CardHeader>Resources by Format</CardHeader>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {(data?.resourcesByType ?? []).reduce((s, r) => s + r.count, 0)} total
                </span>
              </div>
              <CardContent>
                <BarList
                  items={(data?.resourcesByType ?? []).map((r) => ({
                    label: r.type,
                    value: r.count,
                  }))}
                  emptyText="No resources categorized yet."
                />
              </CardContent>
            </Card>

            <Card padding="lg" elevated>
              <div className="flex items-baseline justify-between mb-4">
                <CardHeader>Tutoring Session Breakdown</CardHeader>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {(data?.sessionsByStatus ?? []).reduce((s, r) => s + r.count, 0)} total
                </span>
              </div>
              <CardContent>
                <BarList
                  items={(data?.sessionsByStatus ?? []).map((r) => ({
                    label: r.status,
                    value: r.count,
                  }))}
                  emptyText="No tutoring sessions recorded yet."
                />
              </CardContent>
            </Card>

            <Card padding="lg" elevated>
              <div className="flex items-baseline justify-between mb-4">
                <CardHeader>Schools by Province</CardHeader>
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {(data?.schoolsByProvince ?? []).reduce((s, r) => s + r.count, 0)} total
                </span>
              </div>
              <CardContent>
                <BarList
                  items={(data?.schoolsByProvince ?? []).map((r) => ({
                    label: r.province,
                    value: r.count,
                  }))}
                  emptyText="No schools registered yet."
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
