import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  masterclassEnrollments,
  masterclasses,
  resourceRatings,
  resources,
  schoolShares,
  schools,
  sessionLogs,
  tutoringSessions,
  users,
} from './schema.ts';

const DB_ERROR_MESSAGE = 'Database query failed. Please try again later.';

function wrapDbError(context: string, error: unknown): never {
  console.error(`${context}:`, error);
  throw new Error(DB_ERROR_MESSAGE, { cause: error });
}

function splitName(displayName?: string | null, email?: string | null) {
  const cleaned = (displayName ?? '').trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/);
    return {
      firstName: parts[0] || 'Kganya',
      lastName: parts.slice(1).join(' ') || 'Member',
    };
  }
  const local = (email ?? '').split('@')[0] || 'Member';
  return { firstName: local, lastName: 'Member' };
}

function formatResource(
  row: typeof resources.$inferSelect,
  school?: { name: string; slug: string } | null,
  userRating?: number | null,
) {
  return {
    ...row,
    rating: Number(row.rating ?? 0),
    created_at:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updated_at:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
    school: school ?? null,
    user_rating: userRating ?? null,
  };
}

function formatSession(
  row: typeof tutoringSessions.$inferSelect,
  tutor?: { first_name: string; last_name: string } | null,
  learner?: { first_name: string; last_name: string } | null,
) {
  return {
    ...row,
    scheduled_at:
      row.scheduled_at instanceof Date
        ? row.scheduled_at.toISOString()
        : String(row.scheduled_at),
    created_at:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updated_at:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
    tutor: tutor ?? null,
    learner: learner ?? null,
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
) {
  try {
    const { firstName, lastName } = splitName(displayName, email);
    const initialAdminEmail = (process.env['INITIAL_ADMIN_EMAIL'] ?? '').trim().toLowerCase();
    const defaultRole: 'admin' | 'student' =
      initialAdminEmail && email.trim().toLowerCase() === initialAdminEmail ? 'admin' : 'student';

    const [record] = await db
      .insert(users)
      .values({
        uid,
        email,
        first_name: firstName,
        last_name: lastName,
        role: defaultRole,
        verified: defaultRole === 'admin',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updated_at: new Date(),
        },
      })
      .returning();

    let school: typeof schools.$inferSelect | null = null;
    if (record.school_id) {
      const [foundSchool] = await db
        .select()
        .from(schools)
        .where(eq(schools.id, record.school_id))
        .limit(1);
      school = foundSchool ?? null;
    }

    return { user: record, school };
  } catch (error) {
    wrapDbError('Database user upsert failed', error);
  }
}

export interface UpdateProfileInput {
  first_name?: string;
  last_name?: string;
  phone?: string | null;
  sace_number?: string | null;
  role?: 'teacher' | 'student' | 'parent';
  school_id?: string | null;
}

export async function updateUserProfile(
  userId: string,
  currentRole: string,
  input: UpdateProfileInput,
) {
  try {
    const updates: Partial<typeof users.$inferInsert> = {
      updated_at: new Date(),
    };
    if (input.first_name !== undefined) updates.first_name = input.first_name;
    if (input.last_name !== undefined) updates.last_name = input.last_name;
    if (input.phone !== undefined) updates.phone = input.phone;
    if (input.sace_number !== undefined) updates.sace_number = input.sace_number;
    if (input.school_id !== undefined) updates.school_id = input.school_id;
    // Never allow non-admins to self-escalate to admin; preserve existing admin role
    if (input.role && currentRole !== 'admin') {
      updates.role = input.role;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, userId))
      .returning();

    let school: typeof schools.$inferSelect | null = null;
    if (updated.school_id) {
      const [found] = await db
        .select()
        .from(schools)
        .where(eq(schools.id, updated.school_id))
        .limit(1);
      school = found ?? null;
    }

    return { user: updated, school };
  } catch (error) {
    wrapDbError('Failed to update user profile', error);
  }
}

export async function listSchools() {
  try {
    return await db.select().from(schools).orderBy(schools.name);
  } catch (error) {
    wrapDbError('Failed to list schools', error);
  }
}

export async function getSchoolById(id: string) {
  try {
    const [school] = await db.select().from(schools).where(eq(schools.id, id)).limit(1);
    return school ?? null;
  } catch (error) {
    wrapDbError('Failed to fetch school', error);
  }
}

export interface CreateSchoolInput {
  name: string;
  slug: string;
  type: 'public' | 'model_c' | 'private';
  quintile?: number | null;
  emis_number?: string | null;
  dbe_number?: string | null;
  region: string;
  province: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  is_giver?: boolean;
  is_receiver?: boolean;
}

export async function createSchoolForUser(userId: string, input: CreateSchoolInput) {
  try {
    const [school] = await db
      .insert(schools)
      .values({
        name: input.name,
        slug: input.slug,
        type: input.type,
        quintile: input.quintile ?? null,
        emis_number: input.emis_number ?? null,
        dbe_number: input.dbe_number ?? null,
        region: input.region,
        province: input.province,
        address: input.address ?? null,
        phone: input.phone ?? null,
        email: input.email ?? null,
        is_giver: input.is_giver ?? true,
        is_receiver: input.is_receiver ?? true,
      })
      .returning();

    // School creator becomes admin of their newly registered school
    await db
      .update(users)
      .set({ school_id: school.id, role: 'admin', updated_at: new Date() })
      .where(eq(users.id, userId));

    await db.insert(activityLogs).values({
      user_id: userId,
      action: 'school_registered',
      entity_type: 'school',
      entity_id: school.id,
      metadata: { name: school.name },
    });

    return school;
  } catch (error) {
    wrapDbError('Failed to create school', error);
  }
}

export interface ResourceFilters {
  subject?: string;
  grade?: number;
  type?: string;
  userId?: string;
}

export async function listSharedResources(filters: ResourceFilters) {
  try {
    const conditions = [eq(resources.is_shared, true)];
    if (filters.subject) {
      conditions.push(eq(resources.subject, filters.subject));
    }
    if (typeof filters.grade === 'number' && !Number.isNaN(filters.grade)) {
      conditions.push(eq(resources.grade, filters.grade));
    }
    if (filters.type) {
      conditions.push(
        eq(
          resources.type,
          filters.type as 'lesson_plan' | 'worksheet' | 'past_paper' | 'lab_guide' | 'other',
        ),
      );
    }

    const rows = await db
      .select({
        resource: resources,
        schoolName: schools.name,
        schoolSlug: schools.slug,
      })
      .from(resources)
      .leftJoin(schools, eq(resources.school_id, schools.id))
      .where(and(...conditions))
      .orderBy(desc(resources.created_at));

    const ratingMap = new Map<string, number>();
    if (filters.userId && rows.length > 0) {
      const resourceIds = rows.map((r) => r.resource.id);
      const userRatings = await db
        .select({
          resource_id: resourceRatings.resource_id,
          rating: resourceRatings.rating,
        })
        .from(resourceRatings)
        .where(
          and(
            eq(resourceRatings.user_id, filters.userId),
            inArray(resourceRatings.resource_id, resourceIds),
          ),
        );
      for (const ur of userRatings) {
        ratingMap.set(ur.resource_id, ur.rating);
      }
    }

    return rows.map((row) =>
      formatResource(
        row.resource,
        row.schoolName ? { name: row.schoolName, slug: row.schoolSlug ?? '' } : null,
        ratingMap.get(row.resource.id) ?? null,
      ),
    );
  } catch (error) {
    wrapDbError('Failed to list resources', error);
  }
}

export interface CreateResourceInput {
  school_id: string;
  creator_id: string;
  title: string;
  description?: string | null;
  subject: string;
  grade: number;
  type: 'lesson_plan' | 'worksheet' | 'past_paper' | 'lab_guide' | 'other';
  language?: string;
  content: string;
  file_url?: string | null;
  is_shared?: boolean;
}

export async function createResource(input: CreateResourceInput) {
  try {
    const [created] = await db
      .insert(resources)
      .values({
        school_id: input.school_id,
        creator_id: input.creator_id,
        title: input.title,
        description: input.description ?? null,
        subject: input.subject,
        grade: input.grade,
        type: input.type,
        language: input.language ?? 'English',
        content: input.content,
        file_url: input.file_url ?? null,
        is_shared: input.is_shared ?? true,
      })
      .returning();

    await db.insert(activityLogs).values({
      user_id: input.creator_id,
      action: 'resource_shared',
      entity_type: 'resource',
      entity_id: created.id,
      metadata: { title: created.title },
    });

    const [school] = await db
      .select({ name: schools.name, slug: schools.slug })
      .from(schools)
      .where(eq(schools.id, created.school_id))
      .limit(1);

    return formatResource(created, school ?? null, null);
  } catch (error) {
    wrapDbError('Failed to create resource', error);
  }
}

export async function deleteResource(
  resourceId: string,
  user: { id: string; role: string; school_id: string | null },
) {
  try {
    const [existing] = await db
      .select()
      .from(resources)
      .where(eq(resources.id, resourceId))
      .limit(1);
    if (!existing) return 'not_found' as const;

    const isOwner = existing.creator_id === user.id;
    const isSchoolAdmin = user.role === 'admin' && existing.school_id === user.school_id;
    if (!isOwner && !isSchoolAdmin) return 'forbidden' as const;

    await db.delete(resources).where(eq(resources.id, resourceId));
    return 'deleted' as const;
  } catch (error) {
    wrapDbError('Failed to delete resource', error);
  }
}

export async function rateResource(resourceId: string, userId: string, rating: number) {
  try {
    const [existing] = await db
      .select({ id: resources.id })
      .from(resources)
      .where(eq(resources.id, resourceId))
      .limit(1);
    if (!existing) return null;

    await db
      .insert(resourceRatings)
      .values({ resource_id: resourceId, user_id: userId, rating })
      .onConflictDoUpdate({
        target: [resourceRatings.resource_id, resourceRatings.user_id],
        set: { rating },
      });

    const [agg] = await db
      .select({
        avg: sql<string>`coalesce(avg(${resourceRatings.rating}), 0)::numeric(3,2)`,
        count: sql<number>`count(*)::int`,
      })
      .from(resourceRatings)
      .where(eq(resourceRatings.resource_id, resourceId));

    const [updated] = await db
      .update(resources)
      .set({
        rating: agg?.avg ?? '0',
        rating_count: agg?.count ?? 0,
        updated_at: new Date(),
      })
      .where(eq(resources.id, resourceId))
      .returning();

    const [school] = await db
      .select({ name: schools.name, slug: schools.slug })
      .from(schools)
      .where(eq(schools.id, updated.school_id))
      .limit(1);

    return formatResource(updated, school ?? null, rating);
  } catch (error) {
    wrapDbError('Failed to rate resource', error);
  }
}

export async function listSubjects() {
  try {
    const rows = await db
      .selectDistinct({ subject: resources.subject })
      .from(resources)
      .where(eq(resources.is_shared, true))
      .orderBy(resources.subject);
    return rows.map((r) => r.subject);
  } catch (error) {
    wrapDbError('Failed to list subjects', error);
  }
}

export async function listSessionsForUser(userId: string) {
  try {
    const rows = await db
      .select()
      .from(tutoringSessions)
      .where(or(eq(tutoringSessions.tutor_id, userId), eq(tutoringSessions.learner_id, userId)))
      .orderBy(desc(tutoringSessions.scheduled_at));

    const userIds = Array.from(
      new Set(rows.flatMap((r) => [r.tutor_id, r.learner_id]).filter((id): id is string => !!id)),
    );

    const userMap = new Map<string, { first_name: string; last_name: string }>();
    if (userIds.length > 0) {
      const matched = await db
        .select({
          id: users.id,
          first_name: users.first_name,
          last_name: users.last_name,
        })
        .from(users)
        .where(inArray(users.id, userIds));
      for (const u of matched) {
        userMap.set(u.id, { first_name: u.first_name, last_name: u.last_name });
      }
    }

    return rows.map((row) =>
      formatSession(
        row,
        row.tutor_id ? (userMap.get(row.tutor_id) ?? null) : null,
        row.learner_id ? (userMap.get(row.learner_id) ?? null) : null,
      ),
    );
  } catch (error) {
    wrapDbError('Failed to list tutoring sessions', error);
  }
}

export interface CreateSessionInput {
  tutor_id: string;
  learner_id?: string | null;
  school_id?: string | null;
  subject: string;
  scheduled_at: string;
  duration_minutes?: number;
  status?: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  meeting_link?: string | null;
  notes?: string | null;
}

export async function createSession(input: CreateSessionInput) {
  try {
    const [created] = await db
      .insert(tutoringSessions)
      .values({
        tutor_id: input.tutor_id,
        learner_id: input.learner_id ?? null,
        school_id: input.school_id ?? null,
        subject: input.subject,
        scheduled_at: new Date(input.scheduled_at),
        duration_minutes: input.duration_minutes ?? 60,
        status: input.status ?? 'scheduled',
        meeting_link: input.meeting_link ?? null,
        notes: input.notes ?? null,
      })
      .returning();

    await db.insert(activityLogs).values({
      user_id: input.tutor_id,
      action: 'session_scheduled',
      entity_type: 'session',
      entity_id: created.id,
      metadata: { subject: created.subject },
    });

    return formatSession(created, null, null);
  } catch (error) {
    wrapDbError('Failed to create tutoring session', error);
  }
}

export async function updateSession(
  sessionId: string,
  user: { id: string; role: string; school_id: string | null },
  updates: {
    status?: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
    meeting_link?: string | null;
    notes?: string | null;
    logHours?: boolean;
  },
) {
  try {
    const [existing] = await db
      .select()
      .from(tutoringSessions)
      .where(eq(tutoringSessions.id, sessionId))
      .limit(1);
    if (!existing) return 'not_found' as const;

    const isParticipant = existing.tutor_id === user.id || existing.learner_id === user.id;
    const isAdmin = user.role === 'admin' && (!existing.school_id || existing.school_id === user.school_id);
    if (!isParticipant && !isAdmin) return 'forbidden' as const;

    const setValues: Partial<typeof tutoringSessions.$inferInsert> = {
      updated_at: new Date(),
    };
    if (updates.status !== undefined) setValues.status = updates.status;
    if (updates.meeting_link !== undefined) setValues.meeting_link = updates.meeting_link;
    if (updates.notes !== undefined) setValues.notes = updates.notes;

    const [updated] = await db
      .update(tutoringSessions)
      .set(setValues)
      .where(eq(tutoringSessions.id, sessionId))
      .returning();

    // Automatically log community service hours when marking a session completed
    if (updates.status === 'completed' && existing.status !== 'completed' && updates.logHours !== false) {
      const existingLogs = await db
        .select({ id: sessionLogs.id })
        .from(sessionLogs)
        .where(eq(sessionLogs.session_id, sessionId))
        .limit(1);

      if (existingLogs.length === 0) {
        const hoursVal = (existing.duration_minutes / 60).toFixed(2);
        const dateStr = existing.scheduled_at.toISOString().slice(0, 10);
        await db.insert(sessionLogs).values({
          session_id: sessionId,
          tutor_id: existing.tutor_id ?? user.id,
          learner_id: existing.learner_id,
          date: dateStr,
          hours: hoursVal,
          verified: false,
        });
      }
    }

    return formatSession(updated, null, null);
  } catch (error) {
    wrapDbError('Failed to update tutoring session', error);
  }
}

export async function listSessionLogs(user: {
  id: string;
  role: string;
  school_id: string | null;
}) {
  try {
    const baseQuery = db
      .select({
        log: sessionLogs,
        tutorFirst: users.first_name,
        tutorLast: users.last_name,
        subject: tutoringSessions.subject,
      })
      .from(sessionLogs)
      .leftJoin(users, eq(sessionLogs.tutor_id, users.id))
      .leftJoin(tutoringSessions, eq(sessionLogs.session_id, tutoringSessions.id));

    const rows =
      user.role === 'admin'
        ? await baseQuery.orderBy(desc(sessionLogs.created_at))
        : await baseQuery
            .where(eq(sessionLogs.tutor_id, user.id))
            .orderBy(desc(sessionLogs.created_at));

    return rows.map((row) => ({
      ...row.log,
      hours: Number(row.log.hours ?? 0),
      created_at:
        row.log.created_at instanceof Date
          ? row.log.created_at.toISOString()
          : String(row.log.created_at),
      tutor_name:
        row.tutorFirst || row.tutorLast
          ? `${row.tutorFirst ?? ''} ${row.tutorLast ?? ''}`.trim()
          : null,
      subject: row.subject ?? null,
    }));
  } catch (error) {
    wrapDbError('Failed to list session logs', error);
  }
}

export async function createSessionLog(
  userId: string,
  input: {
    session_id?: string | null;
    date: string;
    hours: number;
  },
) {
  try {
    const [created] = await db
      .insert(sessionLogs)
      .values({
        session_id: input.session_id ?? null,
        tutor_id: userId,
        date: input.date,
        hours: input.hours.toFixed(2),
        verified: false,
      })
      .returning();

    return {
      ...created,
      hours: Number(created.hours ?? 0),
      created_at:
        created.created_at instanceof Date
          ? created.created_at.toISOString()
          : String(created.created_at),
    };
  } catch (error) {
    wrapDbError('Failed to create session log', error);
  }
}

export async function updateSessionLogVerification(
  logId: string,
  verified: boolean,
  verifierId: string,
) {
  try {
    const [updated] = await db
      .update(sessionLogs)
      .set({
        verified,
        verified_by: verifierId,
      })
      .where(eq(sessionLogs.id, logId))
      .returning();

    if (!updated) return null;
    return {
      ...updated,
      hours: Number(updated.hours ?? 0),
    };
  } catch (error) {
    wrapDbError('Failed to update session log verification', error);
  }
}

export async function listSchoolShares(schoolId: string | null) {
  try {
    if (!schoolId) return [];
    const rows = await db
      .select()
      .from(schoolShares)
      .where(
        or(
          eq(schoolShares.giver_school_id, schoolId),
          eq(schoolShares.receiver_school_id, schoolId),
        ),
      )
      .orderBy(desc(schoolShares.created_at));

    const ids = Array.from(
      new Set(rows.flatMap((r) => [r.giver_school_id, r.receiver_school_id])),
    );
    const schoolMap = new Map<string, string>();
    if (ids.length > 0) {
      const matched = await db
        .select({ id: schools.id, name: schools.name })
        .from(schools)
        .where(inArray(schools.id, ids));
      for (const s of matched) {
        schoolMap.set(s.id, s.name);
      }
    }

    return rows.map((row) => ({
      ...row,
      created_at:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      giver_school_name: schoolMap.get(row.giver_school_id) ?? 'Unknown School',
      receiver_school_name: schoolMap.get(row.receiver_school_id) ?? 'Unknown School',
    }));
  } catch (error) {
    wrapDbError('Failed to list school partnerships', error);
  }
}

export async function createSchoolShare(
  userId: string,
  giverSchoolId: string,
  receiverSchoolId: string,
) {
  try {
    const [target] = await db
      .select({ id: schools.id, name: schools.name })
      .from(schools)
      .where(eq(schools.id, receiverSchoolId))
      .limit(1);
    if (!target) return null;

    const [created] = await db
      .insert(schoolShares)
      .values({
        giver_school_id: giverSchoolId,
        receiver_school_id: receiverSchoolId,
        status: 'pending',
      })
      .onConflictDoUpdate({
        target: [schoolShares.giver_school_id, schoolShares.receiver_school_id],
        set: { status: 'pending' },
      })
      .returning();

    await db.insert(activityLogs).values({
      user_id: userId,
      action: 'partnership_requested',
      entity_type: 'partnership',
      entity_id: created.id,
      metadata: { name: `Partnership with ${target.name}` },
    });

    return {
      ...created,
      created_at:
        created.created_at instanceof Date
          ? created.created_at.toISOString()
          : String(created.created_at),
    };
  } catch (error) {
    wrapDbError('Failed to create school partnership', error);
  }
}

export async function updateSchoolShareStatus(
  shareId: string,
  status: 'active' | 'rejected',
  userSchoolId: string | null,
) {
  try {
    const [existing] = await db
      .select()
      .from(schoolShares)
      .where(eq(schoolShares.id, shareId))
      .limit(1);
    if (!existing) return 'not_found' as const;

    if (
      !userSchoolId ||
      (existing.receiver_school_id !== userSchoolId && existing.giver_school_id !== userSchoolId)
    ) {
      return 'forbidden' as const;
    }

    const [updated] = await db
      .update(schoolShares)
      .set({ status })
      .where(eq(schoolShares.id, shareId))
      .returning();

    return {
      ...updated,
      created_at:
        updated.created_at instanceof Date
          ? updated.created_at.toISOString()
          : String(updated.created_at),
    };
  } catch (error) {
    wrapDbError('Failed to update partnership status', error);
  }
}

export async function listMasterclasses(userId: string) {
  try {
    const rows = await db
      .select({
        mc: masterclasses,
        hostFirst: users.first_name,
        hostLast: users.last_name,
        schoolName: schools.name,
      })
      .from(masterclasses)
      .leftJoin(users, eq(masterclasses.host_id, users.id))
      .leftJoin(schools, eq(masterclasses.school_id, schools.id))
      .orderBy(desc(masterclasses.scheduled_at));

    const mcIds = rows.map((r) => r.mc.id);
    const enrolledCounts = new Map<string, number>();
    const userEnrolled = new Set<string>();

    if (mcIds.length > 0) {
      const counts = await db
        .select({
          masterclass_id: masterclassEnrollments.masterclass_id,
          count: sql<number>`count(*)::int`,
        })
        .from(masterclassEnrollments)
        .where(inArray(masterclassEnrollments.masterclass_id, mcIds))
        .groupBy(masterclassEnrollments.masterclass_id);
      for (const c of counts) {
        enrolledCounts.set(c.masterclass_id, c.count);
      }

      const mine = await db
        .select({ masterclass_id: masterclassEnrollments.masterclass_id })
        .from(masterclassEnrollments)
        .where(
          and(
            eq(masterclassEnrollments.user_id, userId),
            inArray(masterclassEnrollments.masterclass_id, mcIds),
          ),
        );
      for (const m of mine) {
        userEnrolled.add(m.masterclass_id);
      }
    }

    return rows.map((r) => ({
      ...r.mc,
      scheduled_at:
        r.mc.scheduled_at instanceof Date
          ? r.mc.scheduled_at.toISOString()
          : String(r.mc.scheduled_at),
      created_at:
        r.mc.created_at instanceof Date ? r.mc.created_at.toISOString() : String(r.mc.created_at),
      updated_at:
        r.mc.updated_at instanceof Date ? r.mc.updated_at.toISOString() : String(r.mc.updated_at),
      host_name:
        r.hostFirst || r.hostLast
          ? `${r.hostFirst ?? ''} ${r.hostLast ?? ''}`.trim()
          : null,
      school_name: r.schoolName ?? null,
      enrolled_count: enrolledCounts.get(r.mc.id) ?? 0,
      is_enrolled: userEnrolled.has(r.mc.id),
    }));
  } catch (error) {
    wrapDbError('Failed to list masterclasses', error);
  }
}

export async function createMasterclass(input: {
  host_id: string;
  school_id: string | null;
  title: string;
  description: string;
  subject: string;
  sace_points: number;
  scheduled_at: string;
  duration_minutes: number;
  meeting_link?: string | null;
  recording_url?: string | null;
}) {
  try {
    const [created] = await db
      .insert(masterclasses)
      .values({
        host_id: input.host_id,
        school_id: input.school_id,
        title: input.title,
        description: input.description,
        subject: input.subject,
        sace_points: input.sace_points,
        scheduled_at: new Date(input.scheduled_at),
        duration_minutes: input.duration_minutes,
        meeting_link: input.meeting_link ?? null,
        recording_url: input.recording_url ?? null,
        status: 'upcoming',
      })
      .returning();

    await db.insert(activityLogs).values({
      user_id: input.host_id,
      action: 'masterclass_hosted',
      entity_type: 'masterclass',
      entity_id: created.id,
      metadata: { title: created.title },
    });

    return {
      ...created,
      scheduled_at:
        created.scheduled_at instanceof Date
          ? created.scheduled_at.toISOString()
          : String(created.scheduled_at),
      created_at:
        created.created_at instanceof Date
          ? created.created_at.toISOString()
          : String(created.created_at),
      updated_at:
        created.updated_at instanceof Date
          ? created.updated_at.toISOString()
          : String(created.updated_at),
      enrolled_count: 0,
      is_enrolled: false,
    };
  } catch (error) {
    wrapDbError('Failed to create masterclass', error);
  }
}

export async function enrollInMasterclass(masterclassId: string, userId: string) {
  try {
    const [existing] = await db
      .select({ id: masterclasses.id, title: masterclasses.title })
      .from(masterclasses)
      .where(eq(masterclasses.id, masterclassId))
      .limit(1);
    if (!existing) return null;

    await db
      .insert(masterclassEnrollments)
      .values({ masterclass_id: masterclassId, user_id: userId, attended: false })
      .onConflictDoNothing();

    await db.insert(activityLogs).values({
      user_id: userId,
      action: 'masterclass_enrolled',
      entity_type: 'masterclass',
      entity_id: masterclassId,
      metadata: { title: existing.title },
    });

    return { enrolled: true };
  } catch (error) {
    wrapDbError('Failed to enroll in masterclass', error);
  }
}

export async function getDashboardSummary(userId: string) {
  try {
    const [[resourceCountRow], [sessionCountRow], [schoolCountRow], [hoursRow], recentRows] =
      await Promise.all([
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(resources)
          .where(eq(resources.is_shared, true)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(tutoringSessions)
          .where(
            and(
              or(eq(tutoringSessions.tutor_id, userId), eq(tutoringSessions.learner_id, userId)),
              eq(tutoringSessions.status, 'completed'),
            ),
          ),
        db.select({ count: sql<number>`count(*)::int` }).from(schools),
        db
          .select({
            total: sql<string>`coalesce(sum(${sessionLogs.hours}), 0)`,
          })
          .from(sessionLogs)
          .where(eq(sessionLogs.tutor_id, userId)),
        db
          .select()
          .from(activityLogs)
          .where(eq(activityLogs.user_id, userId))
          .orderBy(desc(activityLogs.created_at))
          .limit(5),
      ]);

    return {
      stats: {
        resourcesShared: resourceCountRow?.count ?? 0,
        sessionsCompleted: sessionCountRow?.count ?? 0,
        communityHours: Number(hoursRow?.total ?? 0),
        schoolsConnected: schoolCountRow?.count ?? 0,
      },
      recentActivity: recentRows.map((row) => ({
        id: row.id,
        type:
          row.entity_type === 'session'
            ? 'session'
            : row.entity_type === 'masterclass'
              ? 'masterclass'
              : row.entity_type === 'partnership'
                ? 'partnership'
                : 'resource',
        title:
          (row.metadata as { title?: string; subject?: string; name?: string } | null)?.title ||
          (row.metadata as { title?: string; subject?: string; name?: string } | null)?.subject ||
          (row.metadata as { title?: string; subject?: string; name?: string } | null)?.name ||
          row.action,
        time:
          row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      })),
    };
  } catch (error) {
    wrapDbError('Failed to load dashboard summary', error);
  }
}

export async function getReportsSummary(userId: string) {
  try {
    const [
      [schoolCount],
      [resourceCount],
      [sessionCount],
      [completedSessionCount],
      [hoursAgg],
      [verifiedHoursAgg],
      [partnershipCount],
      [masterclassCount],
      [saceAgg],
      bySubject,
      byType,
      byStatus,
      byProvince,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(schools),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(resources)
        .where(eq(resources.is_shared, true)),
      db.select({ count: sql<number>`count(*)::int` }).from(tutoringSessions),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(tutoringSessions)
        .where(eq(tutoringSessions.status, 'completed')),
      db.select({ total: sql<string>`coalesce(sum(${sessionLogs.hours}), 0)` }).from(sessionLogs),
      db
        .select({ total: sql<string>`coalesce(sum(${sessionLogs.hours}), 0)` })
        .from(sessionLogs)
        .where(eq(sessionLogs.verified, true)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(schoolShares)
        .where(eq(schoolShares.status, 'active')),
      db.select({ count: sql<number>`count(*)::int` }).from(masterclasses),
      db
        .select({
          total: sql<number>`coalesce(sum(${masterclasses.sace_points}), 0)::int`,
        })
        .from(masterclassEnrollments)
        .innerJoin(masterclasses, eq(masterclassEnrollments.masterclass_id, masterclasses.id))
        .where(eq(masterclassEnrollments.user_id, userId)),
      db
        .select({
          subject: resources.subject,
          count: sql<number>`count(*)::int`,
        })
        .from(resources)
        .where(eq(resources.is_shared, true))
        .groupBy(resources.subject)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
      db
        .select({
          type: resources.type,
          count: sql<number>`count(*)::int`,
        })
        .from(resources)
        .where(eq(resources.is_shared, true))
        .groupBy(resources.type),
      db
        .select({
          status: tutoringSessions.status,
          count: sql<number>`count(*)::int`,
        })
        .from(tutoringSessions)
        .groupBy(tutoringSessions.status),
      db
        .select({
          province: schools.province,
          count: sql<number>`count(*)::int`,
        })
        .from(schools)
        .groupBy(schools.province)
        .orderBy(desc(sql`count(*)`)),
    ]);

    return {
      totals: {
        schools: schoolCount?.count ?? 0,
        resources: resourceCount?.count ?? 0,
        sessions: sessionCount?.count ?? 0,
        completedSessions: completedSessionCount?.count ?? 0,
        totalHours: Number(hoursAgg?.total ?? 0),
        verifiedHours: Number(verifiedHoursAgg?.total ?? 0),
        activePartnerships: partnershipCount?.count ?? 0,
        masterclasses: masterclassCount?.count ?? 0,
        sacePointsEarned: saceAgg?.total ?? 0,
      },
      resourcesBySubject: bySubject,
      resourcesByType: byType,
      sessionsByStatus: byStatus,
      schoolsByProvince: byProvince,
    };
  } catch (error) {
    wrapDbError('Failed to load reports summary', error);
  }
}
