import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Lock,
  X,
  Activity,
  PlusCircle,
  PencilLine,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, Badge, Skeleton, useToast } from '../primitives';
import { Button } from '../primitives/Button';
import { useAppStore } from '../../stores/appStore';
import { useAuditLogs } from '../../hooks/useApi';
import type { AuditAction, AuditEntityType, AuditLog } from '../../types';

const ACTION_OPTIONS: Array<{ value: AuditAction; label: string }> = [
  { value: 'create', label: 'Created' },
  { value: 'update', label: 'Updated' },
  { value: 'status_change', label: 'Status Changed' },
  { value: 'verify', label: 'Verified' },
  { value: 'delete', label: 'Deleted' },
  { value: 'register', label: 'Registered' },
  { value: 'enroll', label: 'Enrolled' },
  { value: 'unenroll', label: 'Unenrolled' },
];

const ENTITY_OPTIONS: Array<{ value: AuditEntityType; label: string }> = [
  { value: 'resource', label: 'Resources' },
  { value: 'tutoring_session', label: 'Tutoring Sessions' },
  { value: 'session_log', label: 'Session Logs' },
  { value: 'school_share', label: 'Partnerships' },
  { value: 'masterclass', label: 'Masterclasses' },
  { value: 'masterclass_enrollment', label: 'Enrollments' },
  { value: 'school', label: 'School Profile' },
  { value: 'user', label: 'Members' },
];

const ACTION_BADGE_VARIANT: Record<
  AuditAction,
  'success' | 'info' | 'warning' | 'error' | 'secondary' | 'default'
> = {
  create: 'success',
  register: 'success',
  verify: 'secondary',
  enroll: 'success',
  update: 'info',
  status_change: 'warning',
  unenroll: 'default',
  delete: 'error',
};

const ACTION_LABELS = Object.fromEntries(ACTION_OPTIONS.map((o) => [o.value, o.label])) as Record<
  AuditAction,
  string
>;

const ENTITY_LABELS: Record<AuditEntityType, string> = {
  school: 'School',
  user: 'Member',
  resource: 'Resource',
  tutoring_session: 'Tutoring',
  session_log: 'Session Log',
  school_share: 'Partnership',
  masterclass: 'Masterclass',
  masterclass_enrollment: 'Enrollment',
};

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeTime(iso: string) {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function formatFieldLabel(key: string) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatChangeValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function isDiffPair(value: unknown): value is { before: unknown; after: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'before' in value &&
    'after' in value
  );
}

/** Prevent CSV formula injection in spreadsheet apps by prefixing dangerous leading chars. */
function escapeCsvCell(value: string | number | null | undefined) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function ChangesPanel({ log }: { log: AuditLog }) {
  const entries = log.changes ? Object.entries(log.changes) : [];
  if (entries.length === 0) {
    return (
      <p className="text-xs text-on-surface-variant italic">
        No additional field changes recorded for this event.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
        Event Details
      </p>
      <div className="grid sm:grid-cols-2 gap-2.5">
        {entries.map(([key, value]) => (
          <div
            key={key}
            className="rounded-lg bg-surface border border-primary/[0.06] px-3 py-2 text-xs"
          >
            <div className="font-semibold text-primary mb-1">{formatFieldLabel(key)}</div>
            {isDiffPair(value) ? (
              <div className="flex flex-wrap items-center gap-1.5 text-on-surface-variant">
                <span className="line-through opacity-75 break-all">
                  {formatChangeValue(value.before)}
                </span>
                <span aria-hidden="true" className="text-secondary font-semibold">
                  →
                </span>
                <span className="text-primary font-medium break-all">
                  {formatChangeValue(value.after)}
                </span>
              </div>
            ) : (
              <div className="text-primary font-medium break-all">
                {formatChangeValue(value)}
              </div>
            )}
          </div>
        ))}
      </div>
      {log.entity_id && (
        <p className="text-[11px] text-on-surface-variant pt-1">
          Record ID: <span className="font-mono text-primary/80">{log.entity_id}</span>
        </p>
      )}
    </div>
  );
}

export function AuditLogs() {
  const user = useAppStore((s) => s.user);
  const school = useAppStore((s) => s.school);
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [limit, setLimit] = useState(50);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filters = useMemo(
    () => ({
      action: action || undefined,
      entity_type: entityType || undefined,
      search: search.trim() || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      limit,
      offset: 0,
    }),
    [action, entityType, search, fromDate, toDate, limit],
  );

  const { data, isLoading, isFetching, error, refetch } = useAuditLogs(filters);

  const logs = data?.logs ?? [];
  const total = data?.total ?? 0;
  const hasFilters = Boolean(search || action || entityType || fromDate || toDate);

  const stats = useMemo(() => {
    let created = 0;
    let updated = 0;
    let critical = 0;
    for (const log of logs) {
      if (log.action === 'create' || log.action === 'register' || log.action === 'enroll') {
        created++;
      } else if (log.action === 'update' || log.action === 'status_change') {
        updated++;
      } else if (log.action === 'delete' || log.action === 'verify') {
        critical++;
      }
    }
    return { created, updated, critical };
  }, [logs]);

  const clearFilters = () => {
    setSearch('');
    setAction('');
    setEntityType('');
    setFromDate('');
    setToDate('');
    setLimit(50);
  };

  const handleExportCsv = () => {
    if (logs.length === 0) return;
    const rows: Array<Array<string | number | null | undefined>> = [
      ['Timestamp', 'Actor Name', 'Actor Email', 'Action', 'Entity', 'Summary', 'Record ID', 'Changes'],
      ...logs.map((log) => [
        log.created_at,
        log.actor_name,
        log.actor_email,
        ACTION_LABELS[log.action] ?? log.action,
        ENTITY_LABELS[log.entity_type] ?? log.entity_type,
        log.summary,
        log.entity_id,
        log.changes ? JSON.stringify(log.changes) : '',
      ]),
    ];

    const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kganya-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Audit logs exported as CSV.', 'success');
  };

  if (user?.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto py-16">
        <Card padding="lg" elevated className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-primary mb-2">
            School Administrator Access Required
          </h1>
          <p className="text-sm text-on-surface-variant mb-6">
            Audit logs contain sensitive school activity records and can only be viewed by your
            school&apos;s administrator.
          </p>
          <Link to="/">
            <Button variant="secondary" className="btn-primary-editorial">
              Back to Dashboard
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <ShieldCheck className="w-6 h-6 text-secondary shrink-0" />
            <h1 className="text-3xl font-serif font-bold text-primary">Audit Logs</h1>
          </div>
          <p className="text-on-surface-variant text-sm sm:text-base">
            Read-only record of key actions across{' '}
            <span className="font-medium text-primary">{school?.name || 'your school'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            className="btn-primary-editorial gap-1.5"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Events',
            value: total,
            icon: Activity,
            tone: 'bg-secondary/10 text-secondary',
          },
          {
            label: 'Created / Added',
            value: stats.created,
            icon: PlusCircle,
            tone: 'bg-green-100 text-green-900',
          },
          {
            label: 'Updates & Status',
            value: stats.updated,
            icon: PencilLine,
            tone: 'bg-blue-100 text-blue-900',
          },
          {
            label: 'Verified / Deleted',
            value: stats.critical,
            icon: Trash2,
            tone: 'bg-amber-100 text-amber-900',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="md" elevated className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-2xl font-serif font-bold text-primary tabular-nums leading-tight">
                  {item.value}
                </div>
                <div className="text-xs text-on-surface-variant truncate">{item.label}</div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card padding="md" elevated>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event descriptions..."
              aria-label="Search audit log descriptions"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
            />
          </div>

          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            aria-label="Filter by area"
            className="px-3 py-2 text-sm rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
          >
            <option value="">All Areas</option>
            {ENTITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            aria-label="Filter by action"
            className="px-3 py-2 text-sm rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
          >
            <option value="">All Actions</option>
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              title="From date"
              className="w-full px-2 py-2 text-xs rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              title="To date"
              className="w-full px-2 py-2 text-xs rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="mt-3 pt-3 border-t border-outline-variant flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">
              Showing {logs.length} of {total} matching event{total === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-secondary font-semibold hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </Card>

      {/* Logs List / Table */}
      <Card padding="none" elevated className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-2">
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-3/4 max-w-md" />
                  <Skeleton className="h-3 w-48" />
                </div>
                <Skeleton className="h-6 w-20 rounded-md" />
              </div>
            ))}
          </div>
        ) : error ? (
          <CardContent className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-red-800">
              Could not load audit logs.
            </p>
            <p className="text-xs text-on-surface-variant max-w-md mx-auto">
              {error instanceof Error
                ? error.message
                : 'Make sure you have run the latest supabase/schema.sql script in your Supabase SQL Editor.'}
            </p>
          </CardContent>
        ) : logs.length === 0 ? (
          <CardContent className="p-12 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-secondary/40 mx-auto mb-2" />
            <h2 className="text-lg font-serif font-semibold text-primary">
              {hasFilters ? 'No matching events' : 'No audit events recorded yet'}
            </h2>
            <p className="text-sm text-on-surface-variant max-w-md mx-auto">
              {hasFilters
                ? 'Try clearing or widening your filters to see more activity.'
                : 'Changes to resources, tutoring sessions, session logs, partnerships, masterclasses, and member roles will appear here automatically.'}
            </p>
            {hasFilters && (
              <div className="pt-3">
                <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            )}
          </CardContent>
        ) : (
          <div className="divide-y divide-outline-variant">
            {/* Desktop header row */}
            <div className="hidden md:grid grid-cols-[170px_180px_120px_110px_1fr_32px] gap-4 px-5 py-3 bg-surface text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              <span>When</span>
              <span>Actor</span>
              <span>Action</span>
              <span>Area</span>
              <span>Summary</span>
              <span />
            </div>

            {logs.map((log) => {
              const isExpanded = expandedId === log.id;
              return (
                <div key={log.id} className="transition-colors hover:bg-surface/60">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left px-5 py-4 cursor-pointer"
                  >
                    {/* Desktop row */}
                    <div className="hidden md:grid grid-cols-[170px_180px_120px_110px_1fr_32px] gap-4 items-center">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-primary tabular-nums">
                          {formatDateTime(log.created_at)}
                        </div>
                        <div className="text-[11px] text-on-surface-variant">
                          {formatRelativeTime(log.created_at)}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-medium text-primary truncate">
                          {log.actor_name || 'System'}
                        </div>
                        {log.actor_email && (
                          <div className="text-xs text-on-surface-variant truncate">
                            {log.actor_email}
                          </div>
                        )}
                      </div>

                      <div>
                        <Badge variant={ACTION_BADGE_VARIANT[log.action] ?? 'default'} size="sm">
                          {ACTION_LABELS[log.action] ?? log.action}
                        </Badge>
                      </div>

                      <div className="text-xs font-medium text-on-surface-variant truncate">
                        {ENTITY_LABELS[log.entity_type] ?? log.entity_type}
                      </div>

                      <div className="text-sm text-primary truncate" title={log.summary}>
                        {log.summary}
                      </div>

                      <div className="flex justify-end text-on-surface-variant">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-secondary" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </div>
                    </div>

                    {/* Mobile card row */}
                    <div className="md:hidden space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={ACTION_BADGE_VARIANT[log.action] ?? 'default'} size="sm">
                            {ACTION_LABELS[log.action] ?? log.action}
                          </Badge>
                          <span className="text-xs font-medium text-on-surface-variant">
                            {ENTITY_LABELS[log.entity_type] ?? log.entity_type}
                          </span>
                        </div>
                        <span className="text-[11px] text-on-surface-variant shrink-0">
                          {formatRelativeTime(log.created_at)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-primary">{log.summary}</p>
                      <div className="flex items-center justify-between text-xs text-on-surface-variant">
                        <span className="truncate">{log.actor_name || log.actor_email || 'System'}</span>
                        <span className="inline-flex items-center gap-0.5 text-secondary font-medium shrink-0">
                          {isExpanded ? 'Hide' : 'Details'}
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 pt-1 bg-surface/40 border-t border-outline-variant/60">
                      <ChangesPanel log={log} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {logs.length > 0 && logs.length < total && (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => setLimit((prev) => prev + 50)}
            isLoading={isFetching}
          >
            Load more ({total - logs.length} remaining)
          </Button>
        </div>
      )}
    </div>
  );
}
