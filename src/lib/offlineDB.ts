import Dexie, { Table } from 'dexie';
import type { School, User, Resource, TutoringSession, SessionLog } from '../types';
import { authFetch } from './firebase';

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

const TABLE_ENDPOINTS: Record<string, string> = {
  schools: '/api/schools',
  resources: '/api/resources',
  sessions: '/api/sessions',
  sessionLogs: '/api/session-logs',
};

export async function syncToServer(): Promise<{ synced: number; failed: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  const pending = await db.pendingSync.orderBy('timestamp').toArray();
  let synced = 0;
  let failed = 0;

  for (const item of pending) {
    const endpoint = TABLE_ENDPOINTS[item.table];
    if (!endpoint) {
      await db.pendingSync.delete(item.id);
      continue;
    }

    try {
      const record = (item.data ?? {}) as Record<string, unknown>;
      let res: Response;

      if (item.operation === 'create') {
        const { id: _localId, created_at: _c, updated_at: _u, ...payload } = record;
        res = await authFetch(endpoint, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else if (item.operation === 'update' && typeof record.id === 'string') {
        const { id, ...payload } = record;
        res = await authFetch(`${endpoint}/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else if (item.operation === 'delete' && typeof record.id === 'string') {
        res = await authFetch(`${endpoint}/${encodeURIComponent(record.id)}`, {
          method: 'DELETE',
        });
      } else {
        await db.pendingSync.delete(item.id);
        continue;
      }

      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429)) {
        await db.pendingSync.delete(item.id);
        if (res.ok) synced++;
        else failed++;
      } else {
        failed++;
      }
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