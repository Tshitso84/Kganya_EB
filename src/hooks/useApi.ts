import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  createMasterclass,
  createResource,
  createSchool,
  createSchoolShare,
  createSession,
  createSessionLog,
  deleteResourceById,
  enrollInMasterclass,
  getDashboardSummary,
  getReportsSummary,
  getSchoolById,
  listAuditLogs,
  listMasterclasses,
  listResources,
  listSchoolShares,
  listSchools,
  listSessionLogs,
  listSessions,
  listSubjects,
  rateResourceById,
  updateMyProfile,
  updateSchoolShareStatus,
  updateSessionById,
  verifySessionLog,
  type AuditLogFilters,
} from '../lib/supabaseApi';
import { db, queueForSync } from '../lib/offlineDB';
import { useAppStore } from '../stores/appStore';
import type { Resource, School, TutoringSession } from '../types';

const isOffline = () => typeof navigator !== 'undefined' && !navigator.onLine;
const canQueryOnline = () => isSupabaseConfigured && !isOffline();

export function useDashboardSummary() {
  const userId = useAppStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['dashboard', userId],
    queryFn: () => getDashboardSummary(),
    enabled: !!userId && canQueryOnline(),
  });
}

export function useReportsSummary() {
  const userId = useAppStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['reports', userId],
    queryFn: () => getReportsSummary(),
    enabled: !!userId && canQueryOnline(),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setUser = useAppStore((s) => s.setUser);
  const setSchool = useAppStore((s) => s.setSchool);

  return useMutation({
    mutationFn: (payload: {
      first_name?: string;
      last_name?: string;
      phone?: string | null;
      sace_number?: string | null;
      role?: 'teacher' | 'student' | 'parent';
      school_id?: string | null;
    }) => updateMyProfile(payload),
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
      const data = await listSchools();
      if (data.length > 0) {
        await db.schools.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: (isSupabaseConfigured && isAuthenticated) || isOffline(),
  });
}

export function useSchool(id: string) {
  return useQuery({
    queryKey: ['school', id],
    queryFn: async () => {
      if (isOffline()) {
        return db.schools.get(id);
      }
      return getSchoolById(id);
    },
    enabled: !!id && (isSupabaseConfigured || isOffline()),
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
      const data = await listResources(filters);
      if (data.length > 0) {
        await db.resources.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: isSupabaseConfigured && isAuthenticated,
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

      return createResource(payload);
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
    mutationFn: ({ resourceId, rating }: { resourceId: string; rating: number }) =>
      rateResourceById(resourceId, rating),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
  });
}

export function useDeleteResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (resourceId: string) => deleteResourceById(resourceId),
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
      const data = await listSessions();
      if (data.length > 0) {
        await db.sessions.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: !!userId && (isSupabaseConfigured || isOffline()),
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

      return createSession(session);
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
    mutationFn: (payload: {
      id: string;
      status?: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
      meeting_link?: string | null;
      notes?: string | null;
    }) => updateSessionById(payload),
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
      const data = await listSessionLogs();
      if (data.length > 0) {
        await db.sessionLogs.bulkPut(data).catch(() => {});
      }
      return data;
    },
    enabled: !!userId && (isSupabaseConfigured || isOffline()),
  });
}

export function useCreateSessionLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      session_id?: string | null;
      date: string;
      hours: number;
    }) => createSessionLog(payload),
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
    mutationFn: ({ logId, verified }: { logId: string; verified: boolean }) =>
      verifySessionLog(logId, verified),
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
      return listSubjects();
    },
    enabled: isSupabaseConfigured && isAuthenticated,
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

      return createSchool(school);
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
    queryFn: () => listSchoolShares(),
    enabled: isAuthenticated && canQueryOnline(),
  });
}

export function useCreateSchoolShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (receiverSchoolId: string) => createSchoolShare(receiverSchoolId),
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
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'rejected' }) =>
      updateSchoolShareStatus(id, status),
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
    queryFn: () => listMasterclasses(),
    enabled: isAuthenticated && canQueryOnline(),
  });
}

export function useCreateMasterclass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      title: string;
      description: string;
      subject: string;
      sace_points: number;
      scheduled_at: string;
      duration_minutes: number;
      meeting_link?: string | null;
      recording_url?: string | null;
    }) => createMasterclass(payload),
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
    mutationFn: (masterclassId: string) => enrollInMasterclass(masterclassId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['masterclasses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useWhatsAppStatus() {
  return {
    data: false,
    isLoading: false,
    isError: false,
  };
}

export function useAuditLogs(filters?: AuditLogFilters) {
  const userId = useAppStore((s) => s.user?.id);
  const role = useAppStore((s) => s.user?.role);
  return useQuery({
    queryKey: ['audit-logs', userId, filters],
    queryFn: () => listAuditLogs(filters),
    enabled: !!userId && role === 'admin' && canQueryOnline(),
    staleTime: 1000 * 30,
  });
}