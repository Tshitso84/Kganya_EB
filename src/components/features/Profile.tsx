import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { School as SchoolIcon, User as UserIcon, Shield } from 'lucide-react';
import { Card, CardHeader, CardContent, Badge, UserAvatar, useToast } from '../primitives';
import { Button } from '../primitives/Button';
import { Input } from '../primitives/Input';
import { useAppStore } from '../../stores/appStore';
import { useSchools, useUpdateProfile } from '../../hooks/useApi';

export function Profile() {
  const user = useAppStore((s) => s.user);
  const school = useAppStore((s) => s.school);
  const photoUrl = useAppStore((s) => s.photoUrl);
  const { data: schools } = useSchools();
  const updateProfile = useUpdateProfile();
  const { showToast } = useToast();

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saceNumber, setSaceNumber] = useState(user?.sace_number ?? '');
  const [role, setRole] = useState<'teacher' | 'student' | 'parent'>(
    user?.role === 'teacher' || user?.role === 'parent' ? user.role : 'student',
  );
  const [schoolId, setSchoolId] = useState(user?.school_id ?? '');

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name);
      setLastName(user.last_name);
      setPhone(user.phone ?? '');
      setSaceNumber(user.sace_number ?? '');
      if (user.role === 'teacher' || user.role === 'student' || user.role === 'parent') {
        setRole(user.role);
      }
      setSchoolId(user.school_id ?? '');
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim() || null,
        sace_number: saceNumber.trim() || null,
        ...(user?.role !== 'admin' ? { role } : {}),
        school_id: schoolId || null,
      });
      showToast('Your profile has been updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar
            photoUrl={photoUrl}
            firstName={user?.first_name}
            lastName={user?.last_name}
            email={user?.email}
            size="lg"
          />
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary">My Profile</h1>
            <p className="text-on-surface-variant text-sm sm:text-base">
              Manage your account details, SACE credentials, and school affiliation
            </p>
          </div>
        </div>
        <Badge variant="secondary">{user?.role || 'student'}</Badge>
      </div>

      <Card padding="lg" elevated>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center">
            <UserIcon className="w-5 h-5" />
          </div>
          <CardHeader>Personal & Educator Details</CardHeader>
        </div>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="First Name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
              <Input
                label="Last Name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="Email Address"
                type="email"
                value={user?.email ?? ''}
                disabled
                helperText="Managed by Google Sign-In"
              />
              <Input
                label="Phone Number (optional)"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27821234567"
                helperText="International format for optional reminders"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {user?.role === 'admin' ? (
                <div>
                  <label className="block text-sm font-medium text-primary mb-2 label-md">
                    Account Role
                  </label>
                  <div className="px-4 py-2.5 rounded-lg bg-surface-container text-primary flex items-center gap-2 text-sm">
                    <Shield className="w-4 h-4 text-secondary" />
                    School Administrator
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-primary mb-2 label-md">
                    Account Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'teacher' | 'student' | 'parent')}
                    className="w-full px-4 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
                  >
                    <option value="student">Learner / Peer Tutor</option>
                    <option value="teacher">Teacher / Educator</option>
                    <option value="parent">Parent / Guardian</option>
                  </select>
                </div>
              )}

              <Input
                label="SACE Registration Number"
                value={saceNumber}
                onChange={(e) => setSaceNumber(e.target.value)}
                placeholder="Optional (for educators)"
              />
            </div>

            <div className="pt-4 border-t border-outline-variant space-y-4">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <SchoolIcon className="w-4 h-4 text-secondary" />
                <span>School Affiliation</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={schoolId}
                  onChange={(e) => setSchoolId(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
                >
                  <option value="">No school selected</option>
                  {(schools ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.province})
                    </option>
                  ))}
                </select>
                <Link to="/register">
                  <Button type="button" variant="outline" className="w-full sm:w-auto">
                    Register New School
                  </Button>
                </Link>
              </div>
              {school && (
                <p className="text-xs text-on-surface-variant">
                  Currently linked to <strong className="text-primary">{school.name}</strong> —{' '}
                  {school.region}, {school.province}
                </p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" isLoading={updateProfile.isPending}>
                Save Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {user?.role === 'admin' && (
        <Card padding="md" elevated>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-serif font-semibold text-primary">
                  School Audit Logs
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Review and export read-only records of changes made at your school.
                </p>
              </div>
            </div>
            <Link to="/audit-logs">
              <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto">
                View Audit Logs
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
