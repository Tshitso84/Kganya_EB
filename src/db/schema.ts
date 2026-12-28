import { relations } from 'drizzle-orm';
import {
  boolean,
  date,
  decimal,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const schools = pgTable('schools', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  type: text('type').$type<'public' | 'model_c' | 'private'>().notNull(),
  quintile: integer('quintile'),
  emis_number: text('emis_number'),
  dbe_number: text('dbe_number'),
  region: text('region').notNull(),
  province: text('province').notNull(),
  address: text('address'),
  phone: text('phone'),
  email: text('email'),
  is_giver: boolean('is_giver').notNull().default(true),
  is_receiver: boolean('is_receiver').notNull().default(true),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  first_name: text('first_name').notNull(),
  last_name: text('last_name').notNull(),
  role: text('role').$type<'admin' | 'teacher' | 'student' | 'parent'>().notNull().default('student'),
  school_id: uuid('school_id').references(() => schools.id, { onDelete: 'set null' }),
  phone: text('phone'),
  sace_number: text('sace_number'),
  verified: boolean('verified').notNull().default(false),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resources = pgTable('resources', {
  id: uuid('id').defaultRandom().primaryKey(),
  school_id: uuid('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  creator_id: uuid('creator_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description'),
  subject: text('subject').notNull(),
  grade: integer('grade').notNull(),
  type: text('type')
    .$type<'lesson_plan' | 'worksheet' | 'past_paper' | 'lab_guide' | 'other'>()
    .notNull(),
  language: text('language').notNull().default('English'),
  content: text('content').notNull(),
  file_url: text('file_url'),
  is_shared: boolean('is_shared').notNull().default(true),
  rating: decimal('rating', { precision: 3, scale: 2 }).notNull().default('0'),
  rating_count: integer('rating_count').notNull().default(0),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const resourceRatings = pgTable(
  'resource_ratings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    resource_id: uuid('resource_id')
      .references(() => resources.id, { onDelete: 'cascade' })
      .notNull(),
    user_id: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    rating: integer('rating').notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('resource_ratings_resource_user_idx').on(table.resource_id, table.user_id)],
);

export const tutoringSessions = pgTable('tutoring_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  tutor_id: uuid('tutor_id').references(() => users.id, { onDelete: 'set null' }),
  learner_id: uuid('learner_id').references(() => users.id, { onDelete: 'set null' }),
  school_id: uuid('school_id').references(() => schools.id, { onDelete: 'set null' }),
  subject: text('subject').notNull(),
  scheduled_at: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  duration_minutes: integer('duration_minutes').notNull().default(60),
  status: text('status')
    .$type<'scheduled' | 'in_progress' | 'completed' | 'cancelled'>()
    .notNull()
    .default('scheduled'),
  meeting_link: text('meeting_link'),
  notes: text('notes'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessionLogs = pgTable('session_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  session_id: uuid('session_id').references(() => tutoringSessions.id, { onDelete: 'cascade' }),
  tutor_id: uuid('tutor_id').references(() => users.id, { onDelete: 'set null' }),
  learner_id: uuid('learner_id').references(() => users.id, { onDelete: 'set null' }),
  date: date('date').notNull(),
  hours: decimal('hours', { precision: 4, scale: 2 }).notNull(),
  verified: boolean('verified').notNull().default(false),
  verified_by: uuid('verified_by').references(() => users.id, { onDelete: 'set null' }),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const schoolShares = pgTable(
  'school_shares',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    giver_school_id: uuid('giver_school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    receiver_school_id: uuid('receiver_school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status')
      .$type<'pending' | 'active' | 'rejected'>()
      .notNull()
      .default('pending'),
    created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('school_shares_pair_idx').on(table.giver_school_id, table.receiver_school_id),
  ],
);

export const masterclasses = pgTable('masterclasses', {
  id: uuid('id').defaultRandom().primaryKey(),
  host_id: uuid('host_id').references(() => users.id, { onDelete: 'set null' }),
  school_id: uuid('school_id').references(() => schools.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  subject: text('subject').notNull(),
  sace_points: integer('sace_points').notNull().default(5),
  scheduled_at: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  duration_minutes: integer('duration_minutes').notNull().default(60),
  meeting_link: text('meeting_link'),
  recording_url: text('recording_url'),
  status: text('status')
    .$type<'upcoming' | 'completed' | 'cancelled'>()
    .notNull()
    .default('upcoming'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const masterclassEnrollments = pgTable(
  'masterclass_enrollments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    masterclass_id: uuid('masterclass_id')
      .references(() => masterclasses.id, { onDelete: 'cascade' })
      .notNull(),
    user_id: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    attended: boolean('attended').notNull().default(false),
    created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('masterclass_enrollments_unique_idx').on(table.masterclass_id, table.user_id),
  ],
);

export const activityLogs = pgTable('activity_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  user_id: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(),
  entity_type: text('entity_type'),
  entity_id: uuid('entity_id'),
  metadata: jsonb('metadata'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const schoolsRelations = relations(schools, ({ many }) => ({
  users: many(users),
  resources: many(resources),
  sessions: many(tutoringSessions),
  masterclasses: many(masterclasses),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  school: one(schools, {
    fields: [users.school_id],
    references: [schools.id],
  }),
  resources: many(resources),
  tutorSessions: many(tutoringSessions, { relationName: 'tutor' }),
  learnerSessions: many(tutoringSessions, { relationName: 'learner' }),
}));

export const resourcesRelations = relations(resources, ({ one, many }) => ({
  school: one(schools, {
    fields: [resources.school_id],
    references: [schools.id],
  }),
  creator: one(users, {
    fields: [resources.creator_id],
    references: [users.id],
  }),
  ratings: many(resourceRatings),
}));

export const tutoringSessionsRelations = relations(tutoringSessions, ({ one, many }) => ({
  tutor: one(users, {
    fields: [tutoringSessions.tutor_id],
    references: [users.id],
    relationName: 'tutor',
  }),
  learner: one(users, {
    fields: [tutoringSessions.learner_id],
    references: [users.id],
    relationName: 'learner',
  }),
  school: one(schools, {
    fields: [tutoringSessions.school_id],
    references: [schools.id],
  }),
  logs: many(sessionLogs),
}));
