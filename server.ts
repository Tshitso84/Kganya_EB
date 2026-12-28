import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createMasterclass,
  createResource,
  createSchoolForUser,
  createSchoolShare,
  createSession,
  createSessionLog,
  deleteResource,
  enrollInMasterclass,
  getDashboardSummary,
  getOrCreateUser,
  getReportsSummary,
  getSchoolById,
  listMasterclasses,
  listSchoolShares,
  listSchools,
  listSessionLogs,
  listSessionsForUser,
  listSharedResources,
  listSubjects,
  rateResource,
  updateSchoolShareStatus,
  updateSession,
  updateSessionLogVerification,
  updateUserProfile,
} from './src/db/queries.ts';
import { isWhatsAppConfigured, sendWhatsAppNotification } from './src/lib/whatsapp-server.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const safeHttpUrl = z
  .string()
  .trim()
  .url()
  .refine(
    (val) => {
      try {
        const u = new URL(val);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must use http or https scheme' },
  )
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null));

const updateProfileSchema = z.object({
  first_name: z.string().trim().min(1).max(80).optional(),
  last_name: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  sace_number: z.string().trim().max(60).nullable().optional(),
  role: z.enum(['teacher', 'student', 'parent']).optional(),
  school_id: z.string().uuid().nullable().optional(),
});

const createSchoolSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(180).optional(),
  type: z.enum(['public', 'model_c', 'private']),
  quintile: z.number().int().min(1).max(5).nullable().optional(),
  emis_number: z.string().trim().max(40).nullable().optional(),
  dbe_number: z.string().trim().max(40).nullable().optional(),
  region: z.string().trim().min(1).max(100),
  province: z.string().trim().min(1).max(100),
  address: z.string().trim().max(240).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().trim().email().max(160).nullable().optional().or(z.literal('').transform(() => null)),
  is_giver: z.boolean().optional(),
  is_receiver: z.boolean().optional(),
});

const createResourceSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  subject: z.string().trim().min(1).max(80),
  grade: z.coerce.number().int().min(1).max(12),
  type: z.enum(['lesson_plan', 'worksheet', 'past_paper', 'lab_guide', 'other']),
  language: z.string().trim().min(1).max(50).optional(),
  content: z.string().trim().min(5).max(50000),
  file_url: safeHttpUrl,
  is_shared: z.boolean().optional(),
});

const rateResourceSchema = z.object({
  rating: z.number().int().min(1).max(5),
});

const createSessionSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  scheduled_at: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'Invalid date',
  }),
  duration_minutes: z.coerce.number().int().min(15).max(240).optional(),
  status: z.enum(['scheduled', 'in_progress', 'completed', 'cancelled']).optional(),
  meeting_link: safeHttpUrl,
  notes: z.string().trim().max(1000).nullable().optional(),
  learner_id: z.string().uuid().nullable().optional(),
});

const updateSessionSchema = z.object({
  status: z.enum(['scheduled', 'in_progress', 'completed', 'cancelled']).optional(),
  meeting_link: safeHttpUrl,
  notes: z.string().trim().max(1000).nullable().optional(),
  logHours: z.boolean().optional(),
});

const createSessionLogSchema = z.object({
  session_id: z.string().uuid().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.coerce.number().min(0.25).max(12),
});

const verifyLogSchema = z.object({
  verified: z.boolean(),
});

const createShareSchema = z.object({
  receiver_school_id: z.string().uuid(),
});

const updateShareSchema = z.object({
  status: z.enum(['active', 'rejected']),
});

const createMasterclassSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  subject: z.string().trim().min(1).max(80),
  sace_points: z.coerce.number().int().min(1).max(30).default(5),
  scheduled_at: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: 'Invalid date',
  }),
  duration_minutes: z.coerce.number().int().min(15).max(360).default(60),
  meeting_link: safeHttpUrl,
  recording_url: safeHttpUrl,
});

const whatsappSchema = z.object({
  to: z.string().trim().regex(/^\+?[1-9]\d{7,15}$/, 'Valid E.164 phone number required'),
  type: z.enum(['session_reminder', 'session_confirmation', 'session_completed']),
  subject: z.string().trim().min(1).max(100),
  date: z.string().trim().max(40).optional(),
  time: z.string().trim().max(20).optional(),
  hours: z.number().min(0.25).max(24).optional(),
});

async function resolveCurrentUser(req: AuthRequest) {
  const decoded = req.user!;
  return getOrCreateUser(decoded.uid, decoded.email ?? '', decoded.name ?? null);
}

function parseAllowedOrigins(): Set<string> {
  const raw = process.env['CORS_ORIGINS'] ?? '';
  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => {
      try {
        const parsed = new URL(origin);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    });
  return new Set(origins);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const allowedOrigins = parseAllowedOrigins();
  if (allowedOrigins.size > 0) {
    app.use('/api', (req, res, next) => {
      const originHeader = req.headers.origin;
      const origin = typeof originHeader === 'string' ? originHeader.replace(/\/+$/, '') : '';
      if (origin && allowedOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
        res.setHeader('Access-Control-Max-Age', '86400');
      }
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
    });
  }

  // Profile & Onboarding
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const result = await resolveCurrentUser(req);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load profile';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      const result = await updateUserProfile(user.id, user.role, parsed.data);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update profile';
      res.status(500).json({ error: message });
    }
  });

  // Dashboard & Reports
  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const summary = await getDashboardSummary(user.id);
      res.json(summary);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load dashboard';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/reports', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const summary = await getReportsSummary(user.id);
      res.json(summary);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load reports';
      res.status(500).json({ error: message });
    }
  });

  // Schools
  app.get('/api/schools', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const rows = await listSchools();
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load schools';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/schools/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid school ID' });
      return;
    }
    try {
      const school = await getSchoolById(id);
      if (!school) {
        res.status(404).json({ error: 'School not found' });
        return;
      }
      res.json(school);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load school';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/schools', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createSchoolSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid school details' });
      return;
    }

    const baseSlug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = parsed.data.slug?.trim() || `${baseSlug || 'school'}-${Date.now()}`;

    try {
      const { user } = await resolveCurrentUser(req);
      const school = await createSchoolForUser(user.id, {
        ...parsed.data,
        slug,
      });
      res.status(201).json(school);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create school';
      res.status(500).json({ error: message });
    }
  });

  // Resources
  app.get('/api/resources', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const subject = typeof req.query.subject === 'string' ? req.query.subject : undefined;
      const gradeParam = typeof req.query.grade === 'string' ? Number(req.query.grade) : undefined;
      const type = typeof req.query.type === 'string' ? req.query.type : undefined;
      const allowedTypes = new Set(['lesson_plan', 'worksheet', 'past_paper', 'lab_guide', 'other']);

      const rows = await listSharedResources({
        subject: subject || undefined,
        grade: gradeParam && Number.isInteger(gradeParam) ? gradeParam : undefined,
        type: type && allowedTypes.has(type) ? type : undefined,
        userId: user.id,
      });
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load resources';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/resources', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createResourceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid resource data' });
      return;
    }

    try {
      const { user } = await resolveCurrentUser(req);
      if (!user.school_id) {
        res.status(400).json({ error: 'Register or join a school before sharing resources' });
        return;
      }
      const created = await createResource({
        school_id: user.school_id,
        creator_id: user.id,
        ...parsed.data,
      });
      res.status(201).json(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create resource';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/resources/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid resource ID' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      const result = await deleteResource(id, user);
      if (result === 'not_found') {
        res.status(404).json({ error: 'Resource not found' });
        return;
      }
      if (result === 'forbidden') {
        res.status(403).json({ error: 'You do not have permission to delete this resource' });
        return;
      }
      res.status(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete resource';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/resources/:id/rate', requireAuth, async (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid resource ID' });
      return;
    }
    const parsed = rateResourceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Rating must be between 1 and 5' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      const updated = await rateResource(id, user.id, parsed.data.rating);
      if (!updated) {
        res.status(404).json({ error: 'Resource not found' });
        return;
      }
      res.json(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save rating';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/subjects', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const rows = await listSubjects();
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load subjects';
      res.status(500).json({ error: message });
    }
  });

  // Tutoring Sessions & Logs
  app.get('/api/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const rows = await listSessionsForUser(user.id);
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load sessions';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/sessions', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid session details' });
      return;
    }

    try {
      const { user } = await resolveCurrentUser(req);
      const created = await createSession({
        tutor_id: user.id,
        school_id: user.school_id ?? null,
        ...parsed.data,
      });
      res.status(201).json(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create session';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }
    const parsed = updateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid session update' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      const result = await updateSession(id, user, parsed.data);
      if (result === 'not_found') {
        res.status(404).json({ error: 'Session not found' });
        return;
      }
      if (result === 'forbidden') {
        res.status(403).json({ error: 'You do not have permission to update this session' });
        return;
      }
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update session';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/session-logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const rows = await listSessionLogs(user);
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load session logs';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/session-logs', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createSessionLogSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid log details' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      const created = await createSessionLog(user.id, parsed.data);
      res.status(201).json(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to log hours';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/session-logs/:id', requireAuth, async (req: AuthRequest, res) => {
    const logId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(logId)) {
      res.status(400).json({ error: 'Invalid session log ID' });
      return;
    }
    const parsed = verifyLogSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'verified boolean is required' });
      return;
    }

    try {
      const { user } = await resolveCurrentUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Forbidden: Only admins can verify session logs' });
        return;
      }
      const updated = await updateSessionLogVerification(logId, parsed.data.verified, user.id);
      if (!updated) {
        res.status(404).json({ error: 'Session log not found' });
        return;
      }
      res.json(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to verify session log';
      res.status(500).json({ error: message });
    }
  });

  // School Partnerships
  app.get('/api/shares', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const rows = await listSchoolShares(user.school_id);
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load partnerships';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/shares', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createShareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid partner school ID is required' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      if (!user.school_id) {
        res.status(400).json({ error: 'Register your school before requesting partnerships' });
        return;
      }
      if (user.school_id === parsed.data.receiver_school_id) {
        res.status(400).json({ error: 'Cannot partner with your own school' });
        return;
      }
      const created = await createSchoolShare(user.id, user.school_id, parsed.data.receiver_school_id);
      if (!created) {
        res.status(404).json({ error: 'Partner school not found' });
        return;
      }
      res.status(201).json(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to request partnership';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/shares/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid partnership ID' });
      return;
    }
    const parsed = updateShareSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid partnership status' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Only school admins can respond to partnership requests' });
        return;
      }
      const result = await updateSchoolShareStatus(id, parsed.data.status, user.school_id);
      if (result === 'not_found') {
        res.status(404).json({ error: 'Partnership not found' });
        return;
      }
      if (result === 'forbidden') {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update partnership';
      res.status(500).json({ error: message });
    }
  });

  // Teacher Exchange / SACE CPD Masterclasses
  app.get('/api/masterclasses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { user } = await resolveCurrentUser(req);
      const rows = await listMasterclasses(user.id);
      res.json(rows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load masterclasses';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/masterclasses', requireAuth, async (req: AuthRequest, res) => {
    const parsed = createMasterclassSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid masterclass details' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      if (user.role !== 'teacher' && user.role !== 'admin') {
        res.status(403).json({ error: 'Only educators or admins can host masterclasses' });
        return;
      }
      const created = await createMasterclass({
        host_id: user.id,
        school_id: user.school_id,
        ...parsed.data,
      });
      res.status(201).json(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create masterclass';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/masterclasses/:id/enroll', requireAuth, async (req: AuthRequest, res) => {
    const id = String(req.params.id ?? '');
    if (!UUID_REGEX.test(id)) {
      res.status(400).json({ error: 'Invalid masterclass ID' });
      return;
    }
    try {
      const { user } = await resolveCurrentUser(req);
      const result = await enrollInMasterclass(id, user.id);
      if (!result) {
        res.status(404).json({ error: 'Masterclass not found' });
        return;
      }
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to enroll in masterclass';
      res.status(500).json({ error: message });
    }
  });

  // Server-side WhatsApp Notification Proxy
  app.get('/api/notifications/whatsapp/status', requireAuth, (_req: AuthRequest, res) => {
    res.json({ configured: isWhatsAppConfigured() });
  });

  app.post('/api/notifications/whatsapp', requireAuth, async (req: AuthRequest, res) => {
    const parsed = whatsappSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid notification payload' });
      return;
    }
    try {
      const result = await sendWhatsAppNotification(parsed.data);
      if (!result.configured) {
        res.status(503).json({ error: result.error });
        return;
      }
      res.json({ sent: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to send notification';
      res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Kganya-Edu-Bridge server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
