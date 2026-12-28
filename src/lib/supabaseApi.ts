import { requireSupabase } from './supabase';
import type {
  AuditLog,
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

function assertSafeHttpUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('URL must start with https:// or http://');
  }
  return trimmed;
}

async function getCurrentAuthUserId(): Promise<string> {
  const sb = requireSupabase();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) {
    throw new Error('Please sign in to continue.');
  }
  return data.user.id;
}

export async function getCurrentProfile(): Promise<{ user: User; school: School | null }> {
  const sb = requireSupabase();
  const { data: authData, error: authErr } = await sb.auth.getUser();
  if (authErr || !authData.user) {
    throw new Error('Not signed in.');
  }

  const authUser = authData.user;
  let { data: profile, error } = await sb
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) throw error;

  // Fallback in case the auth user existed before the trigger was added
  if (!profile) {
    const fullName = String(
      authUser.user_metadata?.full_name || authUser.user_metadata?.name || '',
    ).trim();
    const parts = fullName ? fullName.split(/\s+/) : [];
    const firstName = parts[0] || (authUser.email ?? 'Member').split('@')[0];
    const lastName = parts.slice(1).join(' ');

    const inserted = await sb
      .from('users')
      .insert({
        id: authUser.id,
        email: authUser.email ?? '',
        first_name: firstName,
        last_name: lastName,
        role: 'student',
        verified: false,
      })
      .select('*')
      .single();

    if (inserted.error) throw inserted.error;
    profile = inserted.data;
  }

  let school: School | null = null;
  if (profile.school_id) {
    const { data: schoolRow } = await sb
      .from('schools')
      .select('*')
      .eq('id', profile.school_id)
      .maybeSingle();
    school = (schoolRow as School | null) ?? null;
  }

  return { user: profile as User, school };
}

export async function updateMyProfile(payload: {
  first_name?: string;
  last_name?: string;
  phone?: string | null;
  sace_number?: string | null;
  role?: 'teacher' | 'student' | 'parent';
  school_id?: string | null;
}): Promise<{ user: User; school: School | null }> {
  const sb = requireSupabase();
  const uid = await getCurrentAuthUserId();

  const { data, error } = await sb
    .from('users')
    .update({
      ...(payload.first_name !== undefined ? { first_name: payload.first_name } : {}),
      ...(payload.last_name !== undefined ? { last_name: payload.last_name } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.sace_number !== undefined ? { sace_number: payload.sace_number } : {}),
      ...(payload.role !== undefined ? { role: payload.role } : {}),
      ...(payload.school_id !== undefined ? { school_id: payload.school_id } : {}),
    })
    .eq('id', uid)
    .select('*')
    .single();

  if (error) throw error;

  let school: School | null = null;
  if (data.school_id) {
    const { data: schoolRow } = await sb
      .from('schools')
      .select('*')
      .eq('id', data.school_id)
      .maybeSingle();
    school = (schoolRow as School | null) ?? null;
  }

  return { user: data as User, school };
}

export async function listSchools(filters?: {
  type?: string;
  province?: string;
  region?: string;
}): Promise<School[]> {
  const sb = requireSupabase();
  let query = sb.from('schools').select('*').order('name', { ascending: true });
  if (filters?.type) query = query.eq('type', filters.type);
  if (filters?.province) query = query.eq('province', filters.province);
  if (filters?.region) query = query.eq('region', filters.region);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as School[];
}

export async function getSchoolById(id: string): Promise<School | null> {
  const sb = requireSupabase();
  const { data, error } = await sb.from('schools').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as School | null) ?? null;
}

export async function createSchool(school: Partial<School>): Promise<School> {
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('create_school_for_user', {
    p_name: school.name ?? '',
    p_type: school.type ?? 'public',
    p_region: school.region ?? '',
    p_province: school.province ?? '',
    p_slug: school.slug ?? null,
    p_emis_number: school.emis_number ?? null,
    p_dbe_number: school.dbe_number ?? null,
    p_email: school.email ?? null,
    p_phone: school.phone ?? null,
    p_address: school.address ?? null,
    p_quintile: school.quintile ?? null,
    p_is_giver: school.is_giver ?? true,
    p_is_receiver: school.is_receiver ?? true,
  });
  if (error) throw error;
  return data as School;
}

export async function listResources(filters?: {
  subject?: string;
  grade?: number;
  type?: string;
  school_id?: string;
}): Promise<Resource[]> {
  const sb = requireSupabase();
  const uid = await getCurrentAuthUserId();

  let query = sb
    .from('resources')
    .select('*, school:schools(name, slug)')
    .order('created_at', { ascending: false });

  if (filters?.subject) query = query.eq('subject', filters.subject);
  if (filters?.grade) query = query.eq('grade', filters.grade);
  if (filters?.type) query = query.eq('type', filters.type);
  if (filters?.school_id) query = query.eq('school_id', filters.school_id);

  const { data, error } = await query;
  if (error) throw error;

  const { data: ratings } = await sb
    .from('resource_ratings')
    .select('resource_id, rating')
    .eq('user_id', uid);

  const ratingMap = new Map<string, number>(
    (ratings ?? []).map((r) => [r.resource_id as string, Number(r.rating)]),
  );

  return (data ?? []).map((row) => ({
    ...(row as Record<string, unknown>),
    rating: Number(row.rating ?? 0),
    rating_count: Number(row.rating_count ?? 0),
    user_rating: ratingMap.get(row.id as string) ?? null,
  })) as Resource[];
}

export async function createResource(payload: Partial<Resource>): Promise<Resource> {
  const sb = requireSupabase();
  const { user } = await getCurrentProfile();
  if (!user.school_id) {
    throw new Error('Link or register your school before publishing a resource.');
  }

  const { data, error } = await sb
    .from('resources')
    .insert({
      school_id: user.school_id,
      creator_id: user.id,
      title: (payload.title ?? '').trim(),
      description: payload.description?.trim() || null,
      subject: payload.subject ?? 'Mathematics',
      grade: Number(payload.grade ?? 10),
      type: payload.type ?? 'lesson_plan',
      language: payload.language ?? 'English',
      content: (payload.content ?? '').trim(),
      file_url: assertSafeHttpUrl(payload.file_url),
      is_shared: payload.is_shared ?? true,
    })
    .select('*, school:schools(name, slug)')
    .single();

  if (error) throw error;
  return {
    ...(data as Record<string, unknown>),
    rating: Number(data.rating ?? 0),
    rating_count: Number(data.rating_count ?? 0),
    user_rating: null,
  } as Resource;
}

export async function rateResourceById(resourceId: string, rating: number): Promise<Resource> {
  const sb = requireSupabase();
  const { data: rpcRows, error: rpcErr } = await sb.rpc('rate_resource', {
    p_resource_id: resourceId,
    p_rating: rating,
  });
  if (rpcErr) throw rpcErr;

  const { data, error } = await sb
    .from('resources')
    .select('*, school:schools(name, slug)')
    .eq('id', resourceId)
    .single();
  if (error) throw error;

  const summary = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
  return {
    ...(data as Record<string, unknown>),
    rating: Number(summary?.rating ?? data.rating ?? 0),
    rating_count: Number(summary?.rating_count ?? data.rating_count ?? 0),
    user_rating: Number(summary?.user_rating ?? rating),
  } as Resource;
}

export async function deleteResourceById(resourceId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('resources').delete().eq('id', resourceId);
  if (error) throw error;
}

export async function listSubjects(): Promise<string[]> {
  const sb = requireSupabase();
  const { data, error } = await sb.from('resources').select('subject');
  if (error) throw error;
  return Array.from(new Set((data ?? []).map((r) => String(r.subject)))).sort((a, b) =>
    a.localeCompare(b),
  );
}

export async function listSessions(filters?: { status?: string }): Promise<TutoringSession[]> {
  const sb = requireSupabase();
  let query = sb
    .from('tutoring_sessions')
    .select(
      '*, tutor:users!tutoring_sessions_tutor_id_fkey(first_name, last_name), learner:users!tutoring_sessions_learner_id_fkey(first_name, last_name)',
    )
    .order('scheduled_at', { ascending: false });

  if (filters?.status) query = query.eq('status', filters.status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as TutoringSession[];
}

export async function createSession(payload: Partial<TutoringSession>): Promise<TutoringSession> {
  const sb = requireSupabase();
  const { user } = await getCurrentProfile();

  const { data, error } = await sb
    .from('tutoring_sessions')
    .insert({
      tutor_id: payload.tutor_id ?? user.id,
      learner_id: payload.learner_id ?? null,
      school_id: payload.school_id ?? user.school_id,
      subject: payload.subject ?? 'Mathematics',
      scheduled_at: payload.scheduled_at ?? new Date().toISOString(),
      duration_minutes: Number(payload.duration_minutes ?? 60),
      status: 'scheduled',
      meeting_link: assertSafeHttpUrl(payload.meeting_link),
      notes: payload.notes?.trim() || null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as TutoringSession;
}

export async function updateSessionById(payload: {
  id: string;
  status?: TutoringSession['status'];
  meeting_link?: string | null;
  notes?: string | null;
  scheduled_at?: string;
  duration_minutes?: number;
}): Promise<TutoringSession> {
  const sb = requireSupabase();

  if (payload.status) {
    const { data, error } = await sb.rpc('update_session_status', {
      p_session_id: payload.id,
      p_status: payload.status,
    });
    if (error) throw error;

    const patch: Record<string, unknown> = {};
    if (payload.meeting_link !== undefined) patch.meeting_link = assertSafeHttpUrl(payload.meeting_link);
    if (payload.notes !== undefined) patch.notes = payload.notes;
    if (payload.scheduled_at !== undefined) patch.scheduled_at = payload.scheduled_at;
    if (payload.duration_minutes !== undefined) patch.duration_minutes = payload.duration_minutes;

    if (Object.keys(patch).length > 0) {
      const { data: updated, error: updErr } = await sb
        .from('tutoring_sessions')
        .update(patch)
        .eq('id', payload.id)
        .select('*')
        .single();
      if (updErr) throw updErr;
      return updated as TutoringSession;
    }

    return data as TutoringSession;
  }

  const patch: Record<string, unknown> = {};
  if (payload.meeting_link !== undefined) patch.meeting_link = assertSafeHttpUrl(payload.meeting_link);
  if (payload.notes !== undefined) patch.notes = payload.notes;
  if (payload.scheduled_at !== undefined) patch.scheduled_at = payload.scheduled_at;
  if (payload.duration_minutes !== undefined) patch.duration_minutes = payload.duration_minutes;

  const { data, error } = await sb
    .from('tutoring_sessions')
    .update(patch)
    .eq('id', payload.id)
    .select('*')
    .single();
  if (error) throw error;
  return data as TutoringSession;
}

export async function listSessionLogs(): Promise<SessionLog[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('session_logs')
    .select(
      '*, tutor:users!session_logs_tutor_id_fkey(first_name, last_name), session:tutoring_sessions(subject)',
    )
    .order('date', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row) => {
    const tutor = row.tutor as { first_name?: string; last_name?: string } | null;
    const session = row.session as { subject?: string } | null;
    const tutorName = [tutor?.first_name, tutor?.last_name].filter(Boolean).join(' ').trim();
    return {
      id: row.id,
      session_id: row.session_id,
      tutor_id: row.tutor_id,
      learner_id: row.learner_id,
      date: row.date,
      hours: Number(row.hours ?? 0),
      verified: Boolean(row.verified),
      verified_by: row.verified_by,
      created_at: row.created_at,
      tutor_name: tutorName || null,
      subject: session?.subject ?? null,
    } as SessionLog;
  });
}

export async function createSessionLog(payload: {
  session_id?: string | null;
  date: string;
  hours: number;
}): Promise<SessionLog> {
  const sb = requireSupabase();
  const uid = await getCurrentAuthUserId();
  const { data, error } = await sb
    .from('session_logs')
    .insert({
      session_id: payload.session_id ?? null,
      tutor_id: uid,
      date: payload.date,
      hours: Number(payload.hours),
      verified: false,
    })
    .select('*')
    .single();
  if (error) throw error;
  return { ...data, hours: Number(data.hours ?? 0) } as SessionLog;
}

export async function verifySessionLog(logId: string, verified: boolean): Promise<SessionLog> {
  const sb = requireSupabase();
  const uid = await getCurrentAuthUserId();
  const { data, error } = await sb
    .from('session_logs')
    .update({
      verified,
      verified_by: verified ? uid : null,
    })
    .eq('id', logId)
    .select('*')
    .single();
  if (error) throw error;
  return { ...data, hours: Number(data.hours ?? 0) } as SessionLog;
}

export async function listSchoolShares(): Promise<SchoolShare[]> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('school_shares')
    .select(
      '*, giver:schools!school_shares_giver_school_id_fkey(name), receiver:schools!school_shares_receiver_school_id_fkey(name)',
    )
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    giver_school_id: row.giver_school_id,
    receiver_school_id: row.receiver_school_id,
    status: row.status,
    created_at: row.created_at,
    giver_school_name: (row.giver as { name?: string } | null)?.name,
    receiver_school_name: (row.receiver as { name?: string } | null)?.name,
  })) as SchoolShare[];
}

export async function createSchoolShare(receiverSchoolId: string): Promise<SchoolShare> {
  const sb = requireSupabase();
  const { user } = await getCurrentProfile();
  if (!user.school_id) {
    throw new Error('Link or register your school first.');
  }
  const { data, error } = await sb
    .from('school_shares')
    .insert({
      giver_school_id: user.school_id,
      receiver_school_id: receiverSchoolId,
      status: 'pending',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as SchoolShare;
}

export async function updateSchoolShareStatus(
  id: string,
  status: 'active' | 'rejected',
): Promise<SchoolShare> {
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('school_shares')
    .update({ status })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as SchoolShare;
}

export async function listMasterclasses(): Promise<Masterclass[]> {
  const sb = requireSupabase();
  const uid = await getCurrentAuthUserId();

  const { data, error } = await sb
    .from('masterclasses')
    .select('*, host:users(first_name, last_name), school:schools(name)')
    .order('scheduled_at', { ascending: true });

  if (error) throw error;

  const { data: enrollments } = await sb
    .from('masterclass_enrollments')
    .select('masterclass_id, user_id');

  const counts = new Map<string, number>();
  const enrolledMine = new Set<string>();
  for (const e of enrollments ?? []) {
    const id = e.masterclass_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
    if (e.user_id === uid) enrolledMine.add(id);
  }

  return (data ?? []).map((row) => {
    const host = row.host as { first_name?: string; last_name?: string } | null;
    const school = row.school as { name?: string } | null;
    const hostName = [host?.first_name, host?.last_name].filter(Boolean).join(' ').trim();
    return {
      ...(row as Record<string, unknown>),
      host_name: hostName || null,
      school_name: school?.name ?? null,
      enrolled_count: counts.get(row.id as string) ?? 0,
      is_enrolled: enrolledMine.has(row.id as string),
    } as Masterclass;
  });
}

export async function createMasterclass(payload: {
  title: string;
  description: string;
  subject: string;
  sace_points: number;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link?: string | null;
  recording_url?: string | null;
}): Promise<Masterclass> {
  const sb = requireSupabase();
  const { user } = await getCurrentProfile();

  const { data, error } = await sb
    .from('masterclasses')
    .insert({
      host_id: user.id,
      school_id: user.school_id,
      title: payload.title.trim(),
      description: payload.description.trim(),
      subject: payload.subject,
      sace_points: Number(payload.sace_points),
      scheduled_at: payload.scheduled_at,
      duration_minutes: Number(payload.duration_minutes),
      meeting_link: assertSafeHttpUrl(payload.meeting_link),
      recording_url: assertSafeHttpUrl(payload.recording_url),
      status: 'upcoming',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Masterclass;
}

export async function enrollInMasterclass(masterclassId: string): Promise<{ enrolled: boolean }> {
  const sb = requireSupabase();
  const uid = await getCurrentAuthUserId();
  const { error } = await sb
    .from('masterclass_enrollments')
    .insert({ masterclass_id: masterclassId, user_id: uid });
  if (error && error.code !== '23505') throw error;
  return { enrolled: true };
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const [resources, sessions, logs, schools] = await Promise.all([
    listResources(),
    listSessions(),
    listSessionLogs(),
    listSchools(),
  ]);

  const completedSessions = sessions.filter((s) => s.status === 'completed').length;
  const communityHours = Number(
    logs.reduce((sum, l) => sum + Number(l.hours || 0), 0).toFixed(1),
  );

  const recentActivity = [
    ...resources.slice(0, 5).map((r) => ({
      id: `res-${r.id}`,
      type: 'resource' as const,
      title: `Shared ${r.title}`,
      time: r.created_at,
    })),
    ...sessions.slice(0, 5).map((s) => ({
      id: `ses-${s.id}`,
      type: 'session' as const,
      title: `${s.subject} tutoring (${s.status.replace('_', ' ')})`,
      time: s.created_at,
    })),
  ]
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
    .slice(0, 6);

  return {
    stats: {
      resourcesShared: resources.length,
      sessionsCompleted: completedSessions,
      communityHours,
      schoolsConnected: schools.length,
    },
    recentActivity,
  };
}

export async function getReportsSummary(): Promise<ReportsSummary> {
  const [schools, resources, sessions, logs, shares, masterclasses] = await Promise.all([
    listSchools(),
    listResources(),
    listSessions(),
    listSessionLogs(),
    listSchoolShares(),
    listMasterclasses(),
  ]);

  const countBy = <T,>(items: T[], getKey: (item: T) => string) => {
    const map = new Map<string, number>();
    for (const item of items) {
      const key = getKey(item) || 'Other';
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);
  };

  const totalHours = logs.reduce((sum, l) => sum + Number(l.hours || 0), 0);
  const verifiedHours = logs
    .filter((l) => l.verified)
    .reduce((sum, l) => sum + Number(l.hours || 0), 0);
  const sacePointsEarned = masterclasses
    .filter((m) => m.is_enrolled)
    .reduce((sum, m) => sum + Number(m.sace_points || 0), 0);

  return {
    totals: {
      schools: schools.length,
      resources: resources.length,
      sessions: sessions.length,
      completedSessions: sessions.filter((s) => s.status === 'completed').length,
      totalHours: Number(totalHours.toFixed(1)),
      verifiedHours: Number(verifiedHours.toFixed(1)),
      activePartnerships: shares.filter((s) => s.status === 'active').length,
      masterclasses: masterclasses.length,
      sacePointsEarned,
    },
    resourcesBySubject: countBy(resources, (r) => r.subject).map((r) => ({
      subject: r.key,
      count: r.count,
    })),
    resourcesByType: countBy(resources, (r) => r.type).map((r) => ({
      type: r.key,
      count: r.count,
    })),
    sessionsByStatus: countBy(sessions, (s) => s.status).map((r) => ({
      status: r.key,
      count: r.count,
    })),
    schoolsByProvince: countBy(schools, (s) => s.province).map((r) => ({
      province: r.key,
      count: r.count,
    })),
  };
}

export interface AuditLogFilters {
  action?: string;
  entity_type?: string;
  search?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listAuditLogs(
  filters?: AuditLogFilters,
): Promise<{ logs: AuditLog[]; total: number }> {
  const sb = requireSupabase();
  const limit = Math.min(Math.max(filters?.limit ?? 50, 1), 200);
  const offset = Math.max(filters?.offset ?? 0, 0);

  let query = sb
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (filters?.action) {
    query = query.eq('action', filters.action);
  }
  if (filters?.entity_type) {
    query = query.eq('entity_type', filters.entity_type);
  }
  if (filters?.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) {
    query = query.gte('created_at', `${filters.from}T00:00:00.000Z`);
  }
  if (filters?.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) {
    query = query.lte('created_at', `${filters.to}T23:59:59.999Z`);
  }
  if (filters?.search && filters.search.trim()) {
    const escaped = escapeIlikePattern(filters.search.trim());
    query = query.ilike('summary', `%${escaped}%`);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    logs: (data ?? []) as AuditLog[],
    total: count ?? (data?.length ?? 0),
  };
}

