import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authFetch } from '../lib/firebase';
import { db, queueForSync } from '../lib/offlineDB';
import { useAppStore } from '../stores/appStore';
import type {
  DashboardSummary,
  Masterclass,
  ReportsSummary,
  Resource,
  School,
  SchoolShare,
  SessionLog,
  TutoringSession,
  User,
} from '../types';

const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;

async function readJson<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T;
  }
  if (!res.ok) {
    let message = 'Request failed. Please try again.';
    try {
      const body = await res.json();
      if (body && typeof body.error === 'string') {
        message = body.error;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export function useDashboardSummary() {
  const userId = useAppStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['dashboard', userId],
    queryFn: async () => {
      const res = await authFetch('/api/dashboard');
      return readJson<DashboardSummary>(res);
    },
    enabled: !!userId && !isOffline(),
  });
}

export function useReportsSummary() {
  const userId = useAppStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['reports', userId],
    queryFn: async () => {
      const res = await authFetch('/api/reports');
      return readJson<ReportsSummary>(res);
    },
    enabled: !!userId && !isOffline(),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setUser = useAppStore((s) => s.setUser);
  const setSchool = useAppStore((s) => s.setSchool);

  return useMutation({
    mutationFn: async (payload: {
      first_name?: string;
      last_name?: string;
      phone?: string | null;
      sace_number?: string | null;
      role?: 'teacher' | 'student' | 'parent';
      school_id?: string | null;
    }) => {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return readJson<{ user: User; school: School | null }>(res);
    },
    onSuccess: (data) => {
      setUser(data.user);
      setSchool(data.school ?? null);
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useSchools() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['schools'],
    queryFn: async () => {
      if (isOffline()) {
        return db.schools.toArray();
      }
      const res = await authFetch('/api/schools');
      const data = await readJson<School[]>(res);
      if (data.length > 0) {
        await db.schools.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: isAuthenticated || isOffline(),
  });
}

export function useSchool(id: string) {
  return useQuery({
    queryKey: ['school', id],
    queryFn: async () => {
      if (isOffline()) {
        return db.schools.get(id);
      }
      const res = await authFetch(`/api/schools/${encodeURIComponent(id)}`);
      return readJson<School>(res);
    },
    enabled: !!id,
  });
}

export function useResources(filters?: { subject?: string; grade?: number; type?: string }) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['resources', filters],
    queryFn: async () => {
      if (isOffline()) {
        const cached = await db.resources.toArray();
        return cached.filter((r) => {
          if (filters?.subject && r.subject !== filters.subject) return false;
          if (filters?.grade && r.grade !== filters.grade) return false;
          if (filters?.type && r.type !== filters.type) return false;
          return true;
        });
      }
      const params = new URLSearchParams();
      if (filters?.subject) params.set('subject', filters.subject);
      if (filters?.grade) params.set('grade', String(filters.grade));
      if (filters?.type) params.set('type', filters.type);
      const query = params.toString();
      const res = await authFetch(`/api/resources${query ? `?${query}` : ''}`);
      const data = await readJson<Resource[]>(res);
      if (data.length > 0) {
        await db.resources.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: isAuthenticated,
  });
}

export function useCreateResource() {
  const queryClient = useQueryClient();
  const schoolId = useAppStore((s) => s.school?.id);

  return useMutation({
    mutationFn: async (payload: {
      title: string;
      description?: string | null;
      subject: string;
      grade: number;
      type: 'lesson_plan' | 'worksheet' | 'past_paper' | 'lab_guide' | 'other';
      language?: string;
      content: string;
      file_url?: string | null;
      is_shared?: boolean;
    }) => {
      if (isOffline()) {
        const now = new Date().toISOString();
        const offlineResource: Resource = {
          ...payload,
          id: crypto.randomUUID(),
          school_id: schoolId ?? '',
          creator_id: null,
          description: payload.description ?? null,
          language: payload.language ?? 'English',
          file_url: payload.file_url ?? null,
          is_shared: payload.is_shared ?? true,
          created_at: now,
          updated_at: now,
          rating: 0,
          rating_count: 0,
        };
        await db.resources.add(offlineResource);
        await queueForSync('resources', 'create', offlineResource);
        return offlineResource;
      }

      const res = await authFetch('/api/resources', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return readJson<Resource>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['subjects'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useRateResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ resourceId, rating }: { resourceId: string; rating: number }) => {
      const res = await authFetch(`/api/resources/${encodeURIComponent(resourceId)}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating }),
      });
      return readJson<Resource>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}

export function useDeleteResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (resourceId: string) => {
      const res = await authFetch(`/api/resources/${encodeURIComponent(resourceId)}`, {
        method: 'DELETE',
      });
      return readJson<void>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useSessions() {
  const userId = useAppStore((s) => s.user?.id);

  return useQuery({
    queryKey: ['sessions', userId],
    queryFn: async () => {
      if (isOffline()) {
        return db.sessions.toArray();
      }
      const res = await authFetch('/api/sessions');
      const data = await readJson<TutoringSession[]>(res);
      if (data.length > 0) {
        await db.sessions.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: !!userId,
  });
}

export function useCreateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (session: {
      subject: string;
      scheduled_at: string;
      duration_minutes?: number;
      meeting_link?: string | null;
      notes?: string | null;
    }) => {
      if (isOffline()) {
        const now = new Date().toISOString();
        const offlineSession: TutoringSession = {
          id: crypto.randomUUID(),
          tutor_id: null,
          learner_id: null,
          school_id: null,
          subject: session.subject,
          scheduled_at: session.scheduled_at,
          duration_minutes: session.duration_minutes ?? 60,
          status: 'scheduled',
          meeting_link: session.meeting_link ?? null,
          notes: session.notes ?? null,
          created_at: now,
          updated_at: now,
        };
        await db.sessions.add(offlineSession);
        await queueForSync('sessions', 'create', offlineSession);
        return offlineSession;
      }

      const res = await authFetch('/api/sessions', {
        method: 'POST',
        body: JSON.stringify(session),
      });
      return readJson<TutoringSession>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useUpdateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: {
      id: string;
      status?: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
      meeting_link?: string | null;
      notes?: string | null;
    }) => {
      const res = await authFetch(`/api/sessions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      return readJson<TutoringSession>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['session-logs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useSessionLogs() {
  const userId = useAppStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['session-logs', userId],
    queryFn: async () => {
      if (isOffline()) {
        return db.sessionLogs.toArray();
      }
      const res = await authFetch('/api/session-logs');
      const data = await readJson<SessionLog[]>(res);
      if (data.length > 0) {
        await db.sessionLogs.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: !!userId,
  });
}

export function useCreateSessionLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      session_id?: string | null;
      date: string;
      hours: number;
    }) => {
      const res = await authFetch('/api/session-logs', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return readJson<SessionLog>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-logs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useVerifySessionLog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ logId, verified }: { logId: string; verified: boolean }) => {
      const res = await authFetch(`/api/session-logs/${encodeURIComponent(logId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ verified }),
      });
      return readJson<SessionLog>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-logs'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useSubjects() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['subjects'],
    queryFn: async () => {
      if (isOffline()) return [];
      const res = await authFetch('/api/subjects');
      return readJson<string[]>(res);
    },
    enabled: isAuthenticated,
  });
}

export function useCreateSchool() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (school: Partial<School>) => {
      if (isOffline()) {
        const now = new Date().toISOString();
        const offlineSchool = {
          ...school,
          id: crypto.randomUUID(),
          created_at: now,
          updated_at: now,
        } as School;
        await db.schools.add(offlineSchool);
        await queueForSync('schools', 'create', offlineSchool);
        return offlineSchool;
      }

      const res = await authFetch('/api/schools', {
        method: 'POST',
        body: JSON.stringify(school),
      });
      return readJson<School>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useSchoolShares() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['school-shares'],
    queryFn: async () => {
      const res = await authFetch('/api/shares');
      return readJson<SchoolShare[]>(res);
    },
    enabled: isAuthenticated && !isOffline(),
  });
}

export function useCreateSchoolShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (receiverSchoolId: string) => {
      const res = await authFetch('/api/shares', {
        method: 'POST',
        body: JSON.stringify({ receiver_school_id: receiverSchoolId }),
      });
      return readJson<SchoolShare>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-shares'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useUpdateSchoolShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'active' | 'rejected' }) => {
      const res = await authFetch(`/api/shares/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      return readJson<SchoolShare>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['school-shares'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useMasterclasses() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['masterclasses'],
    queryFn: async () => {
      const res = await authFetch('/api/masterclasses');
      return readJson<Masterclass[]>(res);
    },
    enabled: isAuthenticated && !isOffline(),
  });
}

export function useCreateMasterclass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      title: string;
      description: string;
      subject: string;
      sace_points: number;
      scheduled_at: string;
      duration_minutes: number;
      meeting_link?: string | null;
      recording_url?: string | null;
    }) => {
      const res = await authFetch('/api/masterclasses', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return readJson<Masterclass>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['masterclasses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useEnrollMasterclass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (masterclassId: string) => {
      const res = await authFetch(`/api/masterclasses/${encodeURIComponent(masterclassId)}/enroll`, {
        method: 'POST',
      });
      return readJson<{ enrolled: boolean }>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['masterclasses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useWhatsAppStatus() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['whatsapp-status'],
    queryFn: async () => {
      try {
        const res = await authFetch('/api/notifications/whatsapp/status');
        if (!res.ok) return false;
        const data = (await res.json()) as { configured?: boolean };
        return Boolean(data?.configured);
      } catch {
        return false;
      }
    },
    enabled: isAuthenticated && !isOffline(),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });
}