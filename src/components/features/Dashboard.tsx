import { useMemo } from 'react';
import {
  BookOpen,
  Users,
  GraduationCap,
  TrendingUp,
  Clock,
  ArrowRight,
  Calendar,
  BellRing,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardContent, Badge, SkeletonStatGrid } from '../primitives';
import { Button } from '../primitives/Button';
import { useAppStore } from '../../stores/appStore';
import { useDashboardSummary, useSessions } from '../../hooks/useApi';

const REMINDERS_STORAGE_KEY = 'kganya_session_reminders';

function loadSavedReminderIds(): Set<string> {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function isSafeHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatRelativeTime(iso: string) {
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function Dashboard() {
  const { user, school } = useAppStore();
  const { data: summary, isLoading: loadingSummary } = useDashboardSummary();
  const { data: sessions } = useSessions();

  const savedReminderIds = useMemo(() => loadSavedReminderIds(), []);

  const upcomingSessions = useMemo(() => {
    return (sessions ?? [])
      .filter((s) => s.status !== 'completed' && s.status !== 'cancelled')
      .sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at))
      .slice(0, 3);
  }, [sessions]);

  const stats = [
    {
      label: 'Resources Shared',
      value: String(summary?.stats.resourcesShared ?? 0),
      icon: BookOpen,
      bg: 'bg-secondary/10',
      text: 'text-secondary',
    },
    {
      label: 'Sessions Completed',
      value: String(summary?.stats.sessionsCompleted ?? 0),
      icon: Users,
      bg: 'bg-green-100',
      text: 'text-green-800',
    },
    {
      label: 'Community Hours',
      value: String(summary?.stats.communityHours ?? 0),
      icon: Clock,
      bg: 'bg-tertiary-container',
      text: 'text-on-tertiary-container',
    },
    {
      label: 'Schools Connected',
      value: String(summary?.stats.schoolsConnected ?? 0),
      icon: GraduationCap,
      bg: 'bg-amber-100',
      text: 'text-amber-800',
    },
  ];

  const recentActivity = summary?.recentActivity ?? [];

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-serif font-bold text-primary">
            Welcome back, {user?.first_name || 'User'}
          </h1>
          <p className="text-on-surface-variant text-sm sm:text-base">
            {school?.name || 'Complete school registration to share resources and build partnerships.'}
          </p>
        </div>
        {school ? (
          <Badge variant="secondary">{school.type.replace('_', ' ')}</Badge>
        ) : (
          <Link to="/register" className="self-start sm:self-auto">
            <Button size="sm">Register School</Button>
          </Link>
        )}
      </div>

      {/* Stats Grid */}
      {loadingSummary ? (
        <SkeletonStatGrid count={4} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} padding="md" elevated>
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.bg}`}>
                    <Icon className={`w-5 h-5 ${stat.text}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold text-primary tabular-nums">{stat.value}</p>
                    <p className="text-xs sm:text-sm text-on-surface-variant truncate">{stat.label}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upcoming Tutoring Sessions Preview */}
      {upcomingSessions.length > 0 && (
        <Card padding="lg" elevated>
          <div className="flex items-center justify-between gap-4 mb-5">
            <CardHeader>Upcoming Tutoring</CardHeader>
            <Link to="/tutoring">
              <Button variant="ghost" size="sm">
                View All <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
          <div className="divide-y divide-outline-variant">
            {upcomingSessions.map((session) => {
              const dt = new Date(session.scheduled_at);
              const hasReminder = savedReminderIds.has(session.id);
              return (
                <div
                  key={session.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-primary truncate">{session.subject}</p>
                      {hasReminder && (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-medium text-secondary"
                          title="In-app reminder active"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          Reminder on
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-on-surface-variant flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {dt.toLocaleDateString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{session.duration_minutes}m</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSafeHttpUrl(session.meeting_link) && (
                      <a href={session.meeting_link} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">
                          <Video className="w-4 h-4 mr-1.5" /> Join
                        </Button>
                      </a>
                    )}
                    <Link to="/tutoring">
                      <Button variant="ghost" size="sm">Manage</Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <Card padding="lg" elevated>
          <div className="flex items-center justify-between gap-4 mb-5">
            <CardHeader>Recent Activity</CardHeader>
            <Link to="/resources">
              <Button variant="ghost" size="sm">
                View Library <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="py-6 text-sm text-on-surface-variant">
                No activity recorded yet. Share a resource or schedule a tutoring session to begin.
              </p>
            ) : (
              <div className="divide-y divide-outline-variant">
                {recentActivity.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-primary truncate">{item.title}</p>
                      <p className="text-xs text-on-surface-variant mt-0.5 capitalize">
                        {item.type}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRelativeTime(item.time)}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card padding="lg" elevated>
          <div className="mb-5">
            <CardHeader>Quick Actions</CardHeader>
          </div>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Link
                to="/resources"
                className="group p-4 sm:p-5 text-left rounded-xl bg-surface hover:bg-secondary/[0.06] border border-primary/[0.06] hover:border-secondary/25 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <BookOpen className="w-5 h-5" />
                </div>
                <p className="font-semibold text-primary text-sm sm:text-base">Share Resource</p>
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">Upload teaching material</p>
              </Link>
              <Link
                to="/tutoring"
                className="group p-4 sm:p-5 text-left rounded-xl bg-surface hover:bg-green-50 border border-primary/[0.06] hover:border-green-300 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-green-100 text-green-800 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <Users className="w-5 h-5" />
                </div>
                <p className="font-semibold text-primary text-sm sm:text-base">Book Session</p>
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">Schedule tutoring</p>
              </Link>
              <Link
                to="/reports"
                className="group p-4 sm:p-5 text-left rounded-xl bg-surface hover:bg-tertiary-container/60 border border-primary/[0.06] hover:border-purple-200 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-tertiary-container text-on-tertiary-container flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <p className="font-semibold text-primary text-sm sm:text-base">View Reports</p>
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">Impact metrics</p>
              </Link>
              <Link
                to="/profile"
                className="group p-4 sm:p-5 text-left rounded-xl bg-surface hover:bg-amber-50 border border-primary/[0.06] hover:border-amber-200 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <p className="font-semibold text-primary text-sm sm:text-base">My Profile</p>
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">Manage account</p>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}