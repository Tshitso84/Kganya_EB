import Dexie, { Table } from 'dexie';
import type { School, User, Resource, TutoringSession, SessionLog } from '../types';
import { isSupabaseConfigured } from './supabase';
import {
  createResource,
  createSchool,
  createSession,
  createSessionLog,
  deleteResourceById,
  updateSessionById,
} from './supabaseApi';

export interface PendingSyncItem {
  id: string;
  table: string;
  operation: 'create' | 'update' | 'delete';
  data: unknown;
  timestamp: number;
}

export class KganyaOfflineDB extends Dexie {
  schools!: Table<School, string>;
  users!: Table<User, string>;
  resources!: Table<Resource, string>;
  sessions!: Table<TutoringSession, string>;
  sessionLogs!: Table<SessionLog, string>;
  pendingSync!: Table<PendingSyncItem, string>;

  constructor() {
    super('KganyaOffline');
    this.version(1).stores({
      schools: 'id, slug, type, region, province',
      users: 'id, email, school_id, role',
      resources: 'id, school_id, subject, grade, type, is_shared',
      sessions: 'id, tutor_id, learner_id, school_id, scheduled_at, status',
      sessionLogs: 'id, session_id, tutor_id, date',
      pendingSync: 'id, table, timestamp',
    });
  }
}

export const db = new KganyaOfflineDB();

export async function syncToServer(): Promise<{ synced: number; failed: number }> {
  if (!isSupabaseConfigured || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { synced: 0, failed: 0 };
  }

  const pending = await db.pendingSync.orderBy('timestamp').toArray();
  let synced = 0;
  let failed = 0;

  for (const item of pending) {
    try {
      const record = (item.data ?? {}) as Record<string, unknown>;

      if (item.table === 'schools' && item.operation === 'create') {
        const { id: _id, created_at: _c, updated_at: _u, ...payload } = record;
        await createSchool(payload as Partial<School>);
        synced++;
      } else if (item.table === 'resources' && item.operation === 'create') {
        const { id: _id, created_at: _c, updated_at: _u, ...payload } = record;
        await createResource(payload as Partial<Resource>);
        synced++;
      } else if (
        item.table === 'resources' &&
        item.operation === 'delete' &&
        typeof record.id === 'string'
      ) {
        await deleteResourceById(record.id);
        synced++;
      } else if (item.table === 'sessions' && item.operation === 'create') {
        const { id: _id, created_at: _c, updated_at: _u, ...payload } = record;
        await createSession(payload as Partial<TutoringSession>);
        synced++;
      } else if (
        item.table === 'sessions' &&
        item.operation === 'update' &&
        typeof record.id === 'string'
      ) {
        await updateSessionById(
          record as {
            id: string;
            status?: TutoringSession['status'];
            meeting_link?: string | null;
            notes?: string | null;
            scheduled_at?: string;
            duration_minutes?: number;
          },
        );
        synced++;
      } else if (item.table === 'sessionLogs' && item.operation === 'create') {
        await createSessionLog({
          session_id: typeof record.session_id === 'string' ? record.session_id : null,
          date: String(record.date ?? new Date().toISOString().slice(0, 10)),
          hours: Number(record.hours ?? 1),
        });
        synced++;
      }

      await db.pendingSync.delete(item.id);
    } catch (error) {
      console.error('Sync failed for queued item:', item.id, error);
      failed++;
    }
  }

  return { synced, failed };
}

export async function queueForSync(
  table: string,
  operation: 'create' | 'update' | 'delete',
  data: unknown,
) {
  await db.pendingSync.add({
    id: crypto.randomUUID(),
    table,
    operation,
    data,
    timestamp: Date.now(),
  });
}