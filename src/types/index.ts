export interface School {
  id: string;
  name: string;
  slug: string;
  type: 'public' | 'model_c' | 'private';
  quintile: number | null;
  emis_number: string | null;
  dbe_number: string | null;
  region: string;
  province: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  is_giver: boolean;
  is_receiver: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  uid?: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'admin' | 'teacher' | 'student' | 'parent';
  school_id: string | null;
  phone: string | null;
  sace_number: string | null;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface Resource {
  id: string;
  school_id: string;
  creator_id: string | null;
  title: string;
  description: string | null;
  subject: string;
  grade: number;
  type: 'lesson_plan' | 'worksheet' | 'past_paper' | 'lab_guide' | 'other';
  language: string;
  content: string;
  file_url: string | null;
  is_shared: boolean;
  rating: number;
  rating_count: number;
  created_at: string;
  updated_at: string;
  school?: { name: string; slug: string } | null;
  user_rating?: number | null;
}

export interface TutoringSession {
  id: string;
  tutor_id: string | null;
  learner_id: string | null;
  school_id: string | null;
  subject: string;
  scheduled_at: string;
  duration_minutes: number;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  meeting_link: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  tutor?: { first_name: string; last_name: string } | null;
  learner?: { first_name: string; last_name: string } | null;
}

export interface SessionLog {
  id: string;
  session_id: string | null;
  tutor_id: string | null;
  learner_id: string | null;
  date: string;
  hours: number;
  verified: boolean;
  verified_by: string | null;
  created_at: string;
  tutor_name?: string | null;
  subject?: string | null;
}

export interface SchoolShare {
  id: string;
  giver_school_id: string;
  receiver_school_id: string;
  status: 'pending' | 'active' | 'rejected';
  created_at: string;
  giver_school_name?: string;
  receiver_school_name?: string;
}

export interface Masterclass {
  id: string;
  host_id: string | null;
  school_id: string | null;
  title: string;
  description: string;
  subject: string;
  sace_points: number;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link: string | null;
  recording_url: string | null;
  status: 'upcoming' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
  host_name?: string | null;
  school_name?: string | null;
  enrolled_count?: number;
  is_enrolled?: boolean;
}

export interface DashboardSummary {
  stats: {
    resourcesShared: number;
    sessionsCompleted: number;
    communityHours: number;
    schoolsConnected: number;
  };
  recentActivity: Array<{
    id: string;
    type: 'resource' | 'session' | 'masterclass' | 'partnership';
    title: string;
    time: string;
  }>;
}

export interface ReportsSummary {
  totals: {
    schools: number;
    resources: number;
    sessions: number;
    completedSessions: number;
    totalHours: number;
    verifiedHours: number;
    activePartnerships: number;
    masterclasses: number;
    sacePointsEarned: number;
  };
  resourcesBySubject: Array<{ subject: string; count: number }>;
  resourcesByType: Array<{ type: string; count: number }>;
  sessionsByStatus: Array<{ status: string; count: number }>;
  schoolsByProvince: Array<{ province: string; count: number }>;
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'status_change'
  | 'verify'
  | 'enroll'
  | 'unenroll'
  | 'register';

export type AuditEntityType =
  | 'school'
  | 'user'
  | 'resource'
  | 'tutoring_session'
  | 'session_log'
  | 'school_share'
  | 'masterclass'
  | 'masterclass_enrollment';

export interface AuditLog {
  id: string;
  school_id: string | null;
  actor_id: string | null;
  actor_email: string | null;
  actor_name: string | null;
  action: AuditAction;
  entity_type: AuditEntityType;
  entity_id: string | null;
  summary: string;
  changes: Record<string, unknown> | null;
  created_at: string;
}