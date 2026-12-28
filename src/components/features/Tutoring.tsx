import { useState, useEffect } from 'react';
import {
  Users,
  Calendar,
  Clock,
  BookOpen,
  Video,
  Plus,
  Check,
  X,
  ShieldCheck,
  MessageCircle,
  Mail,
  Bell,
  BellRing,
  Copy,
  CalendarPlus,
} from 'lucide-react';
import { Button } from '../primitives/Button';
import { Card, Badge, ConfirmDialog, SkeletonList, useToast } from '../primitives';
import { Modal } from '../primitives/Modal';
import { Input } from '../primitives/Input';
import {
  useSessions,
  useCreateSession,
  useUpdateSession,
  useSessionLogs,
  useCreateSessionLog,
  useVerifySessionLog,
  useWhatsAppStatus,
} from '../../hooks/useApi';
import { useAppStore } from '../../stores/appStore';
import { useWhatsApp } from '../../lib/whatsapp';
import { DEFAULT_SUBJECTS } from '../../lib/constants';
import type { TutoringSession } from '../../types';

const subjects = DEFAULT_SUBJECTS;

const timeSlots = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
];

function isSafeHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const REMINDERS_STORAGE_KEY = 'kganya_session_reminders';

function loadSavedReminders(): string[] {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function formatReminderMessage(session: TutoringSession): string {
  const dt = new Date(session.scheduled_at);
  const dateText = dt.toLocaleDateString();
  const timeText = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const lines = [
    `Reminder: ${session.subject} tutoring session`,
    `Date: ${dateText}`,
    `Time: ${timeText} (${session.duration_minutes} minutes)`,
  ];
  if (isSafeHttpUrl(session.meeting_link)) {
    lines.push(`Meeting link: ${session.meeting_link}`);
  }
  if (session.notes) {
    lines.push(`Notes: ${session.notes}`);
  }
  return lines.join('\n');
}

function buildMailtoHref(session: TutoringSession, recipientEmail?: string | null): string {
  const subject = `Tutoring Session Reminder: ${session.subject}`;
  const body = formatReminderMessage(session);
  const recipient = recipientEmail ? encodeURIComponent(recipientEmail.trim()) : '';
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function downloadSessionIcs(session: TutoringSession) {
  const start = new Date(session.scheduled_at);
  const end = new Date(start.getTime() + (session.duration_minutes || 60) * 60 * 1000);
  const descriptionParts = [`Tutoring session (${session.duration_minutes}m)`];
  if (session.notes) descriptionParts.push(session.notes);
  if (isSafeHttpUrl(session.meeting_link)) descriptionParts.push(`Join: ${session.meeting_link}`);

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kganya-Edu-Bridge//Tutoring//EN',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(session.id)}@kganya-edu-bridge`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeIcsText(`Tutoring: ${session.subject}`)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    ...(isSafeHttpUrl(session.meeting_link) ? [`URL:${session.meeting_link}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Upcoming tutoring session: ${session.subject}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${session.subject.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-session.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function Tutoring() {
  const user = useAppStore((s) => s.user);
  const whatsapp = useWhatsApp();
  const { showToast } = useToast();
  const { data: whatsappConfigured = false } = useWhatsAppStatus();

  const [showBookModal, setShowBookModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [reminderSession, setReminderSession] = useState<TutoringSession | null>(null);
  const [cancelTarget, setCancelTarget] = useState<TutoringSession | null>(null);
  const [savedReminderIds, setSavedReminderIds] = useState<string[]>(() => loadSavedReminders());

  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [meetingLink, setMeetingLink] = useState('');
  const [notes, setNotes] = useState('');

  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logHours, setLogHours] = useState('1');

  const { data: sessions, isLoading } = useSessions();
  const { data: logs } = useSessionLogs();
  const createSession = useCreateSession();
  const updateSession = useUpdateSession();
  const createLog = useCreateSessionLog();
  const verifyLog = useVerifySessionLog();

  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(savedReminderIds));
    } catch {
      // Ignore storage quota or privacy-mode failures
    }
  }, [savedReminderIds]);

  const toggleInAppReminder = (session: TutoringSession) => {
    const exists = savedReminderIds.includes(session.id);
    setSavedReminderIds((prev) =>
      exists ? prev.filter((id) => id !== session.id) : [...prev, session.id],
    );
    showToast(
      exists
        ? `Removed in-app reminder for ${session.subject}.`
        : `In-app reminder turned on for ${session.subject}.`,
      exists ? 'info' : 'success',
    );
  };

  const handleCopyReminder = async (session: TutoringSession) => {
    try {
      await navigator.clipboard.writeText(formatReminderMessage(session));
      showToast('Reminder message copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy reminder text in this browser.', 'error');
    }
  };

  const handleBookSession = async () => {
    if (!selectedSubject || !selectedDate || !selectedTime) return;

    if (meetingLink.trim() && !isSafeHttpUrl(meetingLink.trim())) {
      showToast('Meeting link must start with https:// or http://', 'error');
      return;
    }

    const scheduledAt = new Date(`${selectedDate}T${selectedTime}:00`).toISOString();

    try {
      await createSession.mutateAsync({
        subject: selectedSubject,
        scheduled_at: scheduledAt,
        duration_minutes: durationMinutes,
        meeting_link: meetingLink.trim() || null,
        notes: notes.trim() || null,
      });
      setShowBookModal(false);
      setSelectedSubject('');
      setSelectedDate('');
      setSelectedTime('');
      setDurationMinutes(60);
      setMeetingLink('');
      setNotes('');
      showToast('Tutoring session booked.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to book session.', 'error');
    }
  };

  const handleManualLog = async () => {
    const hrs = Number(logHours);
    if (!logDate || Number.isNaN(hrs) || hrs <= 0) {
      showToast('Enter a valid date and hours.', 'error');
      return;
    }
    try {
      await createLog.mutateAsync({ date: logDate, hours: hrs });
      setShowLogModal(false);
      setLogHours('1');
      showToast('Community service hours logged.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to log hours.', 'error');
    }
  };

  const handleStatusChange = async (id: string, status: 'completed' | 'cancelled') => {
    try {
      await updateSession.mutateAsync({ id, status });
      if (status === 'completed') {
        showToast('Session completed and community service hours logged.', 'success');
      } else {
        setCancelTarget(null);
        showToast('Session cancelled.', 'info');
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not update session.', 'error');
    }
  };

  const handleSendReminder = async (subject: string, scheduledAt: string) => {
    if (!user?.phone) {
      showToast('Add your WhatsApp phone number in My Profile first.', 'error');
      return;
    }
    try {
      const dt = new Date(scheduledAt);
      await whatsapp.sendReminder(
        user.phone,
        subject,
        dt.toLocaleDateString(),
        dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      );
      showToast('WhatsApp reminder sent.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'WhatsApp reminder unavailable.', 'error');
    }
  };

  const allSessions = sessions ?? [];
  const upcomingSessions = allSessions.filter(
    (s) => s.status !== 'completed' && s.status !== 'cancelled',
  );
  const pastSessions = allSessions.filter(
    (s) => s.status === 'completed' || s.status === 'cancelled',
  );
  const activeReminders = upcomingSessions.filter((s) => savedReminderIds.includes(s.id));

  const totalHours = (logs ?? []).reduce((sum, l) => sum + Number(l.hours || 0), 0);
  const verifiedHours = (logs ?? [])
    .filter((l) => l.verified)
    .reduce((sum, l) => sum + Number(l.hours || 0), 0);

  const statusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
      scheduled: 'info',
      in_progress: 'warning',
      completed: 'success',
      cancelled: 'error',
    };
    return <Badge variant={variants[status] || 'default'}>{status.replace('_', ' ')}</Badge>;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Peer Tutoring</h1>
          <p className="text-on-surface-variant text-sm sm:text-base">
            Schedule mentoring sessions and track verified community service hours
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button variant="outline" onClick={() => setShowLogModal(true)}>
            <Clock className="w-4 h-4 mr-2" />
            Log Hours
          </Button>
          <Button onClick={() => setShowBookModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Book Session
          </Button>
        </div>
      </div>

      {activeReminders.length > 0 && (
        <Card padding="md" className="bg-tertiary-container/45 border-purple-200/70">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-tertiary-container flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-on-tertiary-container" />
            </div>
            <div className="flex-1 space-y-2">
              <h2 className="font-serif font-semibold text-primary">Upcoming Session Reminders</h2>
              <div className="space-y-2">
                {activeReminders.map((session) => {
                  const dt = new Date(session.scheduled_at);
                  return (
                    <div
                      key={session.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white rounded-lg px-3.5 py-2.5 border border-primary/[0.06]"
                    >
                      <div className="text-sm tabular-nums">
                        <span className="font-semibold text-primary">{session.subject}</span>
                        <span className="text-on-surface-variant">
                          {' '}· {dt.toLocaleDateString()} at{' '}
                          {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a href={buildMailtoHref(session, user?.email)}>
                          <Button variant="ghost" size="sm" title="Email reminder">
                            <Mail className="w-4 h-4 mr-1" />
                            Email
                          </Button>
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleInAppReminder(session)}
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Metrics */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card padding="md" elevated>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-secondary/10 rounded-xl flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-secondary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-primary tabular-nums">{upcomingSessions.length}</p>
              <p className="text-sm text-on-surface-variant">Upcoming</p>
            </div>
          </div>
        </Card>
        <Card padding="md" elevated>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center shrink-0">
              <Check className="w-5 h-5 text-green-800" />
            </div>
            <div>
              <p className="text-2xl font-bold text-primary tabular-nums">
                {allSessions.filter((s) => s.status === 'completed').length}
              </p>
              <p className="text-sm text-on-surface-variant">Completed</p>
            </div>
          </div>
        </Card>
        <Card padding="md" elevated>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-tertiary-container rounded-xl flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-on-tertiary-container" />
            </div>
            <div>
              <p className="text-2xl font-bold text-primary tabular-nums">{totalHours.toFixed(1)}</p>
              <p className="text-sm text-on-surface-variant tabular-nums">
                Hours Logged ({verifiedHours.toFixed(1)} verified)
              </p>
            </div>
          </div>
        </Card>
      </div>

      {isLoading ? (
        <SkeletonList count={4} />
      ) : (
        <div className="space-y-8">
          {upcomingSessions.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-semibold text-primary mb-4">Upcoming Sessions</h2>
              <div className="space-y-3">
                {upcomingSessions.map((session) => (
                  <Card key={session.id} padding="md" elevated>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-11 h-11 bg-secondary/10 rounded-xl flex items-center justify-center shrink-0">
                          <BookOpen className="w-5 h-5 text-secondary" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-serif font-semibold text-lg text-primary truncate">
                            {session.subject}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-on-surface-variant mt-0.5 tabular-nums">
                            <span>{new Date(session.scheduled_at).toLocaleDateString()}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {new Date(session.scheduled_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{session.duration_minutes}m</span>
                          </div>
                          {session.notes && (
                            <p className="text-xs text-on-surface-variant mt-1">{session.notes}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {statusBadge(session.status)}
                        {isSafeHttpUrl(session.meeting_link) && (
                          <a
                            href={session.meeting_link}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button variant="outline" size="sm">
                              <Video className="w-4 h-4 mr-1" />
                              Join
                            </Button>
                          </a>
                        )}
                        {whatsappConfigured ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Send WhatsApp reminder"
                            aria-label="Send WhatsApp reminder"
                            onClick={() => handleSendReminder(session.subject, session.scheduled_at)}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </Button>
                        ) : (
                          <a
                            href={buildMailtoHref(session, user?.email)}
                            title="Send email reminder"
                          >
                            <Button variant="ghost" size="sm" aria-label="Email reminder">
                              <Mail className="w-4 h-4" />
                            </Button>
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          title={
                            savedReminderIds.includes(session.id)
                              ? 'Manage in-app reminder (on)'
                              : 'Set in-app or calendar reminder'
                          }
                          aria-label="Session reminder options"
                          onClick={() => setReminderSession(session)}
                        >
                          {savedReminderIds.includes(session.id) ? (
                            <BellRing className="w-4 h-4 text-secondary" />
                          ) : (
                            <Bell className="w-4 h-4" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleStatusChange(session.id, 'completed')}
                        >
                          <Check className="w-4 h-4 mr-1" /> Complete
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Cancel session"
                          aria-label="Cancel session"
                          className="hover:text-red-700 hover:bg-red-50"
                          onClick={() => setCancelTarget(session)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {pastSessions.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-semibold text-primary mb-4">Past Sessions</h2>
              <div className="space-y-2.5">
                {pastSessions.slice(0, 10).map((session) => (
                  <Card key={session.id} padding="md" elevated className="opacity-90">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-9 h-9 bg-surface-container rounded-lg flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4 text-on-surface-variant" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-medium text-primary truncate">{session.subject}</h3>
                          <p className="text-xs text-on-surface-variant tabular-nums">
                            {new Date(session.scheduled_at).toLocaleDateString()} · {session.duration_minutes}m
                          </p>
                        </div>
                      </div>
                      {statusBadge(session.status)}
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {allSessions.length === 0 && (
            <Card padding="lg" elevated className="text-center">
              <Users className="w-12 h-12 text-outline mx-auto mb-4" />
              <h3 className="text-xl font-serif font-semibold text-primary">No sessions yet</h3>
              <p className="text-on-surface-variant text-sm mt-1 mb-6">
                Book your first tutoring session to start logging community service hours.
              </p>
              <Button onClick={() => setShowBookModal(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Book Session
              </Button>
            </Card>
          )}

          {/* Community Service Hours & Admin Verification */}
          {(logs ?? []).length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-semibold text-primary mb-4">
                Community Service Logs
              </h2>
              <Card padding="none" elevated className="divide-y divide-outline-variant overflow-hidden">
                {(logs ?? []).map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div>
                      <p className="font-medium text-primary text-sm sm:text-base tabular-nums">
                        {log.subject || 'Tutoring Service'} — {Number(log.hours).toFixed(2)} hrs
                      </p>
                      <p className="text-xs text-on-surface-variant tabular-nums">
                        {log.date}
                        {log.tutor_name ? ` · ${log.tutor_name}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={log.verified ? 'success' : 'warning'} size="sm">
                        {log.verified ? 'Verified' : 'Pending'}
                      </Badge>
                      {user?.role === 'admin' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            verifyLog.mutate({ logId: log.id, verified: !log.verified })
                          }
                        >
                          <ShieldCheck className="w-4 h-4 mr-1" />
                          {log.verified ? 'Unverify' : 'Verify'}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Book Session Modal */}
      <Modal
        isOpen={showBookModal}
        onClose={() => setShowBookModal(false)}
        title="Book Tutoring Session"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-primary mb-2 label-md">Subject</label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-4 py-2.5 bg-white border border-primary/15 text-primary rounded-lg focus-ghost"
            >
              <option value="">Select Subject</option>
              {subjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              type="date"
              label="Date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            <div>
              <label className="block text-sm font-medium text-primary mb-2 label-md">Time</label>
              <select
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-primary/15 text-primary rounded-lg focus-ghost"
              >
                <option value="">Select Time</option>
                {timeSlots.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-primary mb-2 label-md">Duration</label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-4 py-2.5 bg-white border border-primary/15 text-primary rounded-lg focus-ghost"
            >
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
              <option value={120}>120 minutes</option>
            </select>
          </div>

          <Input
            type="url"
            label="Meeting Link (optional)"
            placeholder="https://meet.google.com/..."
            value={meetingLink}
            onChange={(e) => setMeetingLink(e.target.value)}
          />

          <Input
            type="text"
            label="Topic Notes (optional)"
            placeholder="e.g. Grade 11 Trigonometry revision"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex gap-3 pt-4">
            <Button variant="outline" onClick={() => setShowBookModal(false)} className="flex-1">
              Cancel
            </Button>
            <Button
              onClick={handleBookSession}
              isLoading={createSession.isPending}
              disabled={!selectedSubject || !selectedDate || !selectedTime}
              className="flex-1"
            >
              Book Session
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual Hour Log Modal */}
      <Modal
        isOpen={showLogModal}
        onClose={() => setShowLogModal(false)}
        title="Log Community Service Hours"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            type="date"
            label="Date"
            value={logDate}
            onChange={(e) => setLogDate(e.target.value)}
          />
          <Input
            type="number"
            step="0.25"
            min="0.25"
            max="12"
            label="Hours"
            value={logHours}
            onChange={(e) => setLogHours(e.target.value)}
          />
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setShowLogModal(false)} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleManualLog} isLoading={createLog.isPending} className="flex-1">
              Save Log
            </Button>
          </div>
        </div>
      </Modal>

      {/* Session Reminder Modal */}
      <Modal
        isOpen={Boolean(reminderSession)}
        onClose={() => setReminderSession(null)}
        title="Session Reminder"
        size="sm"
      >
        {reminderSession && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-surface border border-primary/[0.06] text-sm space-y-1">
              <p className="font-serif font-semibold text-primary text-base">
                {reminderSession.subject}
              </p>
              <p className="text-on-surface-variant tabular-nums">
                {new Date(reminderSession.scheduled_at).toLocaleDateString()} at{' '}
                {new Date(reminderSession.scheduled_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                ({reminderSession.duration_minutes}m)
              </p>
              {reminderSession.notes && (
                <p className="text-xs text-on-surface-variant">{reminderSession.notes}</p>
              )}
            </div>

            <div className="space-y-2.5">
              <Button
                variant={savedReminderIds.includes(reminderSession.id) ? 'secondary' : 'primary'}
                className="w-full justify-start"
                onClick={() => toggleInAppReminder(reminderSession)}
              >
                {savedReminderIds.includes(reminderSession.id) ? (
                  <>
                    <BellRing className="w-4 h-4 mr-2" />
                    Turn Off In-App Reminder
                  </>
                ) : (
                  <>
                    <Bell className="w-4 h-4 mr-2" />
                    Turn On In-App Reminder
                  </>
                )}
              </Button>

              <a href={buildMailtoHref(reminderSession, user?.email)} className="block">
                <Button variant="outline" className="w-full justify-start">
                  <Mail className="w-4 h-4 mr-2" />
                  Open Email Reminder
                </Button>
              </a>

              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => {
                  downloadSessionIcs(reminderSession);
                  showToast('Calendar invite downloaded.', 'info');
                }}
              >
                <CalendarPlus className="w-4 h-4 mr-2" />
                Download Calendar Invite (.ics)
              </Button>

              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={() => handleCopyReminder(reminderSession)}
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy Reminder Message
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Cancel Session Dialog */}
      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && handleStatusChange(cancelTarget.id, 'cancelled')}
        title="Cancel Session?"
        description={`Cancel the ${cancelTarget?.subject ?? ''} tutoring session scheduled for ${
          cancelTarget ? new Date(cancelTarget.scheduled_at).toLocaleDateString() : ''
        }?`}
        confirmLabel="Cancel Session"
        cancelLabel="Keep Session"
        destructive
        isLoading={updateSession.isPending}
      />
    </div>
  );
}