import { useState } from 'react';
import {
  Award,
  Check,
  Handshake,
  Plus,
  Video,
  X,
} from 'lucide-react';
import { Card, CardHeader, CardContent, Badge, SkeletonCardGrid, useToast } from '../primitives';
import { Button } from '../primitives/Button';
import { Modal } from '../primitives/Modal';
import { Input } from '../primitives/Input';
import {
  useCreateMasterclass,
  useCreateSchoolShare,
  useEnrollMasterclass,
  useMasterclasses,
  useSchools,
  useSchoolShares,
  useUpdateSchoolShare,
} from '../../hooks/useApi';
import { useAppStore } from '../../stores/appStore';
import { MASTERCLASS_SUBJECTS } from '../../lib/constants';

const subjects = MASTERCLASS_SUBJECTS;

function isSafeHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function Partnerships() {
  const user = useAppStore((s) => s.user);
  const school = useAppStore((s) => s.school);
  const { showToast } = useToast();

  const { data: schools } = useSchools();
  const { data: shares } = useSchoolShares();
  const { data: masterclasses, isLoading: loadingMc } = useMasterclasses();

  const createShare = useCreateSchoolShare();
  const updateShare = useUpdateSchoolShare();
  const createMasterclass = useCreateMasterclass();
  const enrollMasterclass = useEnrollMasterclass();

  const [partnerSchoolId, setPartnerSchoolId] = useState('');
  const [showMcModal, setShowMcModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [sacePoints, setSacePoints] = useState(5);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('14:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [meetingLink, setMeetingLink] = useState('');

  const partnerCandidates = (schools ?? []).filter((s) => s.id !== school?.id);
  const canHost = user?.role === 'teacher' || user?.role === 'admin';

  const handleRequestPartnership = async () => {
    if (!partnerSchoolId) return;
    try {
      await createShare.mutateAsync(partnerSchoolId);
      setPartnerSchoolId('');
      showToast('Partnership request sent.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send request.', 'error');
    }
  };

  const handleCreateMasterclass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !date || !time) {
      showToast('Complete all required fields.', 'error');
      return;
    }
    if (meetingLink.trim() && !isSafeHttpUrl(meetingLink.trim())) {
      showToast('Meeting link must start with https:// or http://', 'error');
      return;
    }
    try {
      await createMasterclass.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        subject,
        sace_points: sacePoints,
        scheduled_at: new Date(`${date}T${time}:00`).toISOString(),
        duration_minutes: durationMinutes,
        meeting_link: meetingLink.trim() || null,
      });
      setShowMcModal(false);
      setTitle('');
      setDescription('');
      setMeetingLink('');
      setDate('');
      showToast('Masterclass published.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create masterclass.', 'error');
    }
  };

  const handleEnroll = async (id: string) => {
    try {
      await enrollMasterclass.mutateAsync(id);
      showToast('You are enrolled in this masterclass.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not enroll right now.', 'error');
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">
            Exchange & Masterclasses
          </h1>
          <p className="text-on-surface-variant text-sm sm:text-base">
            Build school-to-school partnerships and earn SACE CPD points through teacher masterclasses
          </p>
        </div>
        {canHost && (
          <Button onClick={() => setShowMcModal(true)} className="self-start sm:self-auto">
            <Plus className="w-4 h-4 mr-2" />
            Host Masterclass
          </Button>
        )}
      </div>

      {/* Teacher Exchange / SACE CPD Masterclasses */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-secondary" />
          <h2 className="text-2xl font-serif font-bold text-primary">SACE CPD Masterclasses</h2>
        </div>

        {loadingMc ? (
          <SkeletonCardGrid count={4} columns={2} />
        ) : (masterclasses ?? []).length === 0 ? (
          <Card padding="lg" elevated className="text-center">
            <Award className="w-10 h-10 text-outline mx-auto mb-3" />
            <p className="font-serif text-lg font-semibold text-primary">No masterclasses scheduled yet</p>
            <p className="text-sm text-on-surface-variant mt-1">
              Teachers and admins can host sessions to share pedagogy across partner schools.
            </p>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {(masterclasses ?? []).map((mc) => (
              <Card key={mc.id} padding="lg" elevated className="flex flex-col h-full">
                <p className="text-xs font-medium text-secondary mb-2 tabular-nums">
                  {mc.sace_points} SACE CPD pts
                  <span className="text-on-surface-variant mx-1.5" aria-hidden="true">·</span>
                  <span className="text-on-surface-variant">{mc.subject}</span>
                </p>
                <h3 className="font-serif font-bold text-xl text-primary mb-2 leading-snug">
                  {mc.title}
                </h3>
                <p className="text-sm text-on-surface-variant mb-4 flex-1">{mc.description}</p>
                <p className="text-xs text-on-surface-variant mb-4 tabular-nums">
                  {new Date(mc.scheduled_at).toLocaleDateString()}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {mc.duration_minutes} min
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {mc.enrolled_count ?? 0} enrolled
                </p>
                <div className="flex items-center justify-between pt-4 border-t border-outline-variant gap-3">
                  <span className="text-xs text-on-surface-variant truncate">
                    Hosted by {mc.host_name || mc.school_name || 'Kganya Educator'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {isSafeHttpUrl(mc.meeting_link) && (
                      <a href={mc.meeting_link} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">
                          <Video className="w-4 h-4 mr-1" /> Join
                        </Button>
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant={mc.is_enrolled ? 'outline' : 'primary'}
                      disabled={mc.is_enrolled}
                      onClick={() => handleEnroll(mc.id)}
                    >
                      {mc.is_enrolled ? (
                        <>
                          <Check className="w-4 h-4 mr-1" /> Enrolled
                        </>
                      ) : (
                        'Enroll'
                      )}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* School Partnerships */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Handshake className="w-5 h-5 text-secondary" />
          <h2 className="text-2xl font-serif font-bold text-primary">School Partnerships</h2>
        </div>

        <Card padding="lg" elevated>
          <CardHeader className="mb-4">Request a Resource Sharing Partnership</CardHeader>
          <CardContent>
            {!school ? (
              <p className="text-sm text-on-surface-variant">
                Link or register your school in My Profile to initiate sharing partnerships.
              </p>
            ) : partnerCandidates.length === 0 ? (
              <p className="text-sm text-on-surface-variant">
                More schools will appear here as they register on Kganya-Edu-Bridge.
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={partnerSchoolId}
                  onChange={(e) => setPartnerSchoolId(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
                >
                  <option value="">Select partner school...</option>
                  {partnerCandidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.province}
                    </option>
                  ))}
                </select>
                <Button
                  disabled={!partnerSchoolId}
                  isLoading={createShare.isPending}
                  onClick={handleRequestPartnership}
                >
                  Send Request
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {(shares ?? []).length > 0 && (
          <Card padding="none" elevated className="divide-y divide-outline-variant overflow-hidden">
            {(shares ?? []).map((share) => {
              const incoming = school?.id === share.receiver_school_id;
              return (
                <div
                  key={share.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-semibold text-primary">
                      {share.giver_school_name} ↔ {share.receiver_school_name}
                    </p>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      {incoming ? 'Incoming request' : 'Outgoing request'} ·{' '}
                      {new Date(share.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        share.status === 'active'
                          ? 'success'
                          : share.status === 'rejected'
                            ? 'error'
                            : 'warning'
                      }
                    >
                      {share.status}
                    </Badge>
                    {share.status === 'pending' && incoming && user?.role === 'admin' && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => updateShare.mutate({ id: share.id, status: 'active' })}
                        >
                          <Check className="w-4 h-4 mr-1" /> Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Decline partnership"
                          onClick={() => updateShare.mutate({ id: share.id, status: 'rejected' })}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </section>

      {/* Host Masterclass Modal */}
      <Modal
        isOpen={showMcModal}
        onClose={() => setShowMcModal(false)}
        title="Host SACE CPD Masterclass"
        size="lg"
      >
        <form onSubmit={handleCreateMasterclass} className="space-y-4">
          <Input
            label="Masterclass Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Teaching Euclidean Geometry Effectively"
            required
          />
          <div>
            <label className="block text-sm font-medium text-primary mb-2 label-md">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-primary mb-2 label-md">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <Input
              label="SACE Points"
              type="number"
              min="1"
              max="30"
              value={sacePoints}
              onChange={(e) => setSacePoints(Number(e.target.value))}
            />
            <Input
              label="Duration (min)"
              type="number"
              min="15"
              max="360"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <Input
              label="Time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />
          </div>
          <Input
            label="Meeting Link (optional)"
            type="url"
            value={meetingLink}
            onChange={(e) => setMeetingLink(e.target.value)}
            placeholder="https://meet.google.com/..."
          />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setShowMcModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" isLoading={createMasterclass.isPending}>
              Publish Masterclass
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
