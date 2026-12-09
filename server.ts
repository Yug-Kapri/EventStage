import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import express, {type Request, type Response} from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import {createServer as createViteServer} from 'vite';
import {
  clearAuthCookie,
  extractTokenFromRequest,
  requireAuth,
  setAuthCookie,
  signAuthToken,
  verifyAuthToken,
  verifyCsrfHeader,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  createDefaultFormFields,
  createDefaultHero,
  createDefaultSections,
  createDefaultTheme,
  db,
  seedDatabase,
} from './server/db.ts';
import {sendRegistrationConfirmationEmail} from './server/mailer.ts';
import {
  escapeCsvCell,
  isSafeUrl,
  isValidEmail,
  isValidPhone,
  sanitizeFieldKey,
  slugify,
  validateDynamicSubmission,
} from './server/validation.ts';
import type {
  EmailLogRecord,
  EventRecord,
  FormField,
  LandingPageConfig,
  Organization,
  RegistrationRecord,
  TicketCategory,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, {recursive: true});

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf']);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {fileSize: 5 * 1024 * 1024},
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only PNG, JPG, WEBP, GIF, and PDF files up to 5 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function mapOrgRow(row: Record<string, unknown>): Organization {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone),
    logoUrl: String(row.logo_url || ''),
    description: String(row.description || ''),
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
  };
}

function mapEventRow(row: Record<string, unknown>): EventRecord {
  const maxCap = Number(row.max_capacity || 0);
  const totalRegs = row.total_registrations != null ? Number(row.total_registrations) : undefined;
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    organizationName: row.organization_name ? String(row.organization_name) : undefined,
    organizationLogo: row.organization_logo ? String(row.organization_logo) : undefined,
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description),
    category: String(row.category),
    eventDate: String(row.event_date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    mode: row.mode as EventRecord['mode'],
    venue: String(row.venue),
    onlineLink: String(row.online_link || ''),
    organizerName: String(row.organizer_name),
    contactEmail: String(row.contact_email),
    contactPhone: String(row.contact_phone),
    bannerUrl: String(row.banner_url || ''),
    logoUrl: String(row.logo_url || ''),
    galleryUrls: JSON.parse(String(row.gallery_urls_json || '[]')),
    promoVideoUrl: String(row.promo_video_url || ''),
    maxCapacity: maxCap,
    registrationStart: String(row.registration_start),
    registrationEnd: String(row.registration_end),
    status: row.status as EventRecord['status'],
    takedownReason: String(row.takedown_reason || ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    totalRegistrations: totalRegs,
    remainingSeats: totalRegs != null ? Math.max(0, maxCap - totalRegs) : undefined,
  };
}

function mapFormFieldRow(row: Record<string, unknown>): FormField {
  return {
    id: String(row.id),
    eventId: String(row.event_id),
    label: String(row.label),
    fieldKey: String(row.field_key),
    fieldType: row.field_type as FormField['fieldType'],
    placeholder: String(row.placeholder || ''),
    required: Number(row.required) === 1,
    options: JSON.parse(String(row.options_json || '[]')),
    validation: JSON.parse(String(row.validation_json || '{}')),
    sortOrder: Number(row.sort_order || 0),
  };
}

function mapTicketRow(row: Record<string, unknown>): TicketCategory {
  return {
    id: String(row.id),
    eventId: String(row.event_id),
    name: String(row.name),
    description: String(row.description || ''),
    quantity: Number(row.quantity),
    registeredCount: Number(row.registered_count),
    sortOrder: Number(row.sort_order || 0),
  };
}

function mapLandingPageRow(row: Record<string, unknown>): LandingPageConfig {
  return {
    eventId: String(row.event_id),
    templateId: row.template_id as LandingPageConfig['templateId'],
    theme: JSON.parse(String(row.theme_json)),
    hero: JSON.parse(String(row.hero_json)),
    sections: JSON.parse(String(row.sections_json)),
    updatedAt: String(row.updated_at),
  };
}

function getOwnedEventOr404(eventId: string, orgId: string): EventRecord | null {
  const row = db
    .prepare(
      `SELECT e.*,
        (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) as total_registrations
       FROM events e
       WHERE e.id = ? AND e.organization_id = ?`
    )
    .get(eventId, orgId) as Record<string, unknown> | undefined;
  return row ? mapEventRow(row) : null;
}

function requireActiveOrg(req: AuthenticatedRequest, res: Response): Organization | null {
  if (!req.auth || req.auth.role !== 'org') {
    res.status(403).json({error: 'Organization session required.'});
    return null;
  }
  const orgRow = db
    .prepare('SELECT * FROM organizations WHERE id = ?')
    .get(req.auth.id) as Record<string, unknown> | undefined;
  if (!orgRow) {
    res.status(401).json({error: 'Organization account not found.'});
    return null;
  }
  const org = mapOrgRow(orgRow);
  if (!org.isActive) {
    res.status(403).json({error: 'This organization account has been deactivated by platform administration.'});
    return null;
  }
  return org;
}

async function startServer() {
  await seedDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '2mb'}));

  // Safe static file serving for uploaded media and visitor document uploads
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const rawName = path.basename(String(req.params.filename || ''));
    const resolved = path.resolve(uploadsDir, rawName);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({error: 'File not found.'});
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Enforce CSRF/Origin header protection on state-changing API calls
  app.use('/api', verifyCsrfHeader);

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', timestamp: new Date().toISOString()});
  });

  // File upload endpoint (used by org builders and visitor dynamic file fields)
  app.post('/api/upload', (req: Request, res: Response) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({error: err.message || 'Upload failed.'});
        return;
      }
      if (!req.file) {
        res.status(400).json({error: 'No file selected.'});
        return;
      }
      res.status(201).json({
        url: `/uploads/${req.file.filename}`,
        originalName: req.file.originalname,
        size: req.file.size,
      });
    });
  });

  // ==================== AUTHENTICATION ====================

  app.post('/api/auth/org/signup', (req: Request, res: Response) => {
    const {name, email, phone, password, logoUrl, description} = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanPassword = typeof password === 'string' ? password : '';
    const cleanLogo = typeof logoUrl === 'string' ? logoUrl.trim() : '';
    const cleanDesc = typeof description === 'string' ? description.trim() : '';

    if (cleanName.length < 2) {
      res.status(400).json({error: 'Organization name must be at least 2 characters.'});
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({error: 'Enter a valid email address.'});
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      res.status(400).json({error: 'Enter a valid phone number.'});
      return;
    }
    if (cleanPassword.length < 8) {
      res.status(400).json({error: 'Password must be at least 8 characters long.'});
      return;
    }
    if (!isSafeUrl(cleanLogo)) {
      res.status(400).json({error: 'Logo URL must use http://, https://, or an uploaded asset path.'});
      return;
    }

    const existing = db.prepare('SELECT id FROM organizations WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({error: 'An organization with this email is already registered.'});
      return;
    }

    const id = `org_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = bcrypt.hashSync(cleanPassword, 10);

    db.prepare(
      `INSERT INTO organizations (id, name, email, phone, password_hash, logo_url, description, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(id, cleanName, cleanEmail, cleanPhone, passwordHash, cleanLogo, cleanDesc, now);

    const orgRow = db.prepare('SELECT * FROM organizations WHERE id = ?').get(id) as Record<string, unknown>;
    const organization = mapOrgRow(orgRow);
    const token = signAuthToken({role: 'org', id: organization.id, email: organization.email, name: organization.name});
    setAuthCookie(req, res, token);

    res.status(201).json({
      role: 'org',
      id: organization.id,
      email: organization.email,
      name: organization.name,
      organization,
    });
  });

  app.post('/api/auth/org/login', (req: Request, res: Response) => {
    const {email, password} = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!isValidEmail(cleanEmail) || !cleanPassword) {
      res.status(400).json({error: 'Email and password are required.'});
      return;
    }

    const row = db
      .prepare('SELECT * FROM organizations WHERE email = ?')
      .get(cleanEmail) as Record<string, unknown> | undefined;

    if (!row || !bcrypt.compareSync(cleanPassword, String(row.password_hash))) {
      res.status(401).json({error: 'Invalid email or password.'});
      return;
    }

    const organization = mapOrgRow(row);
    if (!organization.isActive) {
      res.status(403).json({error: 'This organization has been deactivated by the platform administrator.'});
      return;
    }

    const token = signAuthToken({role: 'org', id: organization.id, email: organization.email, name: organization.name});
    setAuthCookie(req, res, token);

    res.json({
      role: 'org',
      id: organization.id,
      email: organization.email,
      name: organization.name,
      organization,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    clearAuthCookie(req, res);
    res.json({ok: true});
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.status(401).json({error: 'Not authenticated.'});
      return;
    }
    const payload = verifyAuthToken(token);
    if (!payload) {
      clearAuthCookie(req, res);
      res.status(401).json({error: 'Session invalid.'});
      return;
    }
    if (payload.role === 'org') {
      const row = db
        .prepare('SELECT * FROM organizations WHERE id = ?')
        .get(payload.id) as Record<string, unknown> | undefined;
      if (!row || Number(row.is_active) !== 1) {
        clearAuthCookie(req, res);
        res.status(401).json({error: 'Organization unavailable.'});
        return;
      }
      const organization = mapOrgRow(row);
      res.json({
        role: 'org',
        id: organization.id,
        email: organization.email,
        name: organization.name,
        organization,
      });
      return;
    }

    res.json({
      role: 'admin',
      id: payload.id,
      email: payload.email,
      name: payload.name,
    });
  });

  // ==================== ADMIN AUTH & PANEL (BONUS) ====================

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envManaged = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    const dbCount = (db.prepare('SELECT COUNT(*) as count FROM admins').get() as {count: number}).count;
    res.json({
      configured: envManaged || dbCount > 0,
      envManaged,
    });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const envManaged = Boolean(process.env.ADMIN_EMAIL?.trim() && process.env.ADMIN_PASSWORD?.trim());
    if (envManaged) {
      res.status(403).json({error: 'Admin credentials are managed via environment configuration.'});
      return;
    }
    const dbCount = (db.prepare('SELECT COUNT(*) as count FROM admins').get() as {count: number}).count;
    if (dbCount > 0) {
      res.status(409).json({error: 'Platform admin has already been claimed. Please sign in.'});
      return;
    }

    const {name, email, password} = req.body ?? {};
    const cleanName = typeof name === 'string' && name.trim() ? name.trim() : 'Platform Administrator';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({error: 'Enter a valid admin email.'});
      return;
    }
    if (cleanPassword.length < 8) {
      res.status(400).json({error: 'Admin password must be at least 8 characters.'});
      return;
    }

    const id = `adm_${crypto.randomUUID()}`;
    const hash = bcrypt.hashSync(cleanPassword, 10);
    db.prepare(
      `INSERT INTO admins (id, email, name, password_hash, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, cleanEmail, cleanName, hash, new Date().toISOString());

    const token = signAuthToken({role: 'admin', id, email: cleanEmail, name: cleanName});
    setAuthCookie(req, res, token);

    res.status(201).json({
      role: 'admin',
      id,
      email: cleanEmail,
      name: cleanName,
    });
  });

  app.post('/api/auth/admin/login', (req: Request, res: Response) => {
    const {email, password} = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!isValidEmail(cleanEmail) || !cleanPassword) {
      res.status(400).json({error: 'Admin email and password are required.'});
      return;
    }

    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envPass = process.env.ADMIN_PASSWORD;
    if (envEmail && envPass) {
      const emailBuf = Buffer.from(cleanEmail);
      const envEmailBuf = Buffer.from(envEmail);
      const passBuf = Buffer.from(cleanPassword);
      const envPassBuf = Buffer.from(envPass);
      const emailOk = emailBuf.length === envEmailBuf.length && crypto.timingSafeEqual(emailBuf, envEmailBuf);
      const passOk = passBuf.length === envPassBuf.length && crypto.timingSafeEqual(passBuf, envPassBuf);

      if (!emailOk || !passOk) {
        res.status(401).json({error: 'Invalid admin credentials.'});
        return;
      }

      const token = signAuthToken({role: 'admin', id: 'adm_env', email: envEmail, name: 'Platform Admin'});
      setAuthCookie(req, res, token);
      res.json({role: 'admin', id: 'adm_env', email: envEmail, name: 'Platform Admin'});
      return;
    }

    const row = db
      .prepare('SELECT * FROM admins WHERE email = ?')
      .get(cleanEmail) as Record<string, unknown> | undefined;

    if (!row || !bcrypt.compareSync(cleanPassword, String(row.password_hash))) {
      res.status(401).json({error: 'Invalid admin credentials.'});
      return;
    }

    const token = signAuthToken({
      role: 'admin',
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
    });
    setAuthCookie(req, res, token);
    res.json({role: 'admin', id: String(row.id), email: String(row.email), name: String(row.name)});
  });

  app.get('/api/admin/overview', requireAuth('admin'), (_req: AuthenticatedRequest, res: Response) => {
    const orgRows = db
      .prepare(
        `SELECT o.*,
          (SELECT COUNT(*) FROM events e WHERE e.organization_id = o.id) as event_count,
          (SELECT COUNT(*) FROM registrations r JOIN events e2 ON e2.id = r.event_id WHERE e2.organization_id = o.id) as registration_count
         FROM organizations o
         ORDER BY o.created_at DESC`
      )
      .all() as Record<string, unknown>[];

    const eventRows = db
      .prepare(
        `SELECT e.*, o.name as organization_name,
          (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) as total_registrations
         FROM events e
         JOIN organizations o ON o.id = e.organization_id
         ORDER BY e.created_at DESC`
      )
      .all() as Record<string, unknown>[];

    const totalRegistrations = (
      db.prepare('SELECT COUNT(*) as count FROM registrations').get() as {count: number}
    ).count;

    res.json({
      stats: {
        totalOrganizations: orgRows.length,
        activeOrganizations: orgRows.filter((r) => Number(r.is_active) === 1).length,
        totalEvents: eventRows.length,
        publishedEvents: eventRows.filter((r) => r.status === 'published').length,
        totalRegistrations,
      },
      organizations: orgRows.map((row) => ({
        ...mapOrgRow(row),
        eventCount: Number(row.event_count || 0),
        registrationCount: Number(row.registration_count || 0),
      })),
      events: eventRows.map(mapEventRow),
    });
  });

  app.patch('/api/admin/organizations/:id/status', requireAuth('admin'), (req: AuthenticatedRequest, res: Response) => {
    const {isActive} = req.body ?? {};
    if (typeof isActive !== 'boolean') {
      res.status(400).json({error: 'isActive boolean is required.'});
      return;
    }
    const result = db
      .prepare('UPDATE organizations SET is_active = ? WHERE id = ?')
      .run(isActive ? 1 : 0, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({error: 'Organization not found.'});
      return;
    }
    res.json({ok: true, isActive});
  });

  app.patch('/api/admin/events/:id/takedown', requireAuth('admin'), (req: AuthenticatedRequest, res: Response) => {
    const {action, reason} = req.body ?? {};
    if (action !== 'takedown' && action !== 'restore') {
      res.status(400).json({error: 'Action must be "takedown" or "restore".'});
      return;
    }
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    const nextStatus = action === 'takedown' ? 'takedown' : 'draft';
    const result = db
      .prepare('UPDATE events SET status = ?, takedown_reason = ?, updated_at = ? WHERE id = ?')
      .run(nextStatus, action === 'takedown' ? cleanReason || 'Removed by platform administrator.' : '', new Date().toISOString(), req.params.id);

    if (result.changes === 0) {
      res.status(404).json({error: 'Event not found.'});
      return;
    }
    res.json({ok: true, status: nextStatus});
  });

  // ==================== ORGANIZATION DASHBOARD & PROFILE ====================

  app.get('/api/org/dashboard', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const eventRows = db
      .prepare(
        `SELECT e.*,
          (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) as total_registrations
         FROM events e
         WHERE e.organization_id = ?
         ORDER BY e.event_date ASC, e.created_at DESC`
      )
      .all(org.id) as Record<string, unknown>[];

    const events = eventRows.map(mapEventRow);
    const todayIso = new Date().toISOString().slice(0, 10);

    const upcomingEvents = events.filter((e) => e.eventDate >= todayIso && e.status !== 'cancelled');
    const pastEvents = events.filter((e) => e.eventDate < todayIso || e.status === 'cancelled');

    const recentRegRows = db
      .prepare(
        `SELECT r.*, e.name as event_name, e.slug as event_slug, tc.name as ticket_category_name
         FROM registrations r
         JOIN events e ON e.id = r.event_id
         JOIN ticket_categories tc ON tc.id = r.ticket_category_id
         WHERE e.organization_id = ?
         ORDER BY r.created_at DESC
         LIMIT 8`
      )
      .all(org.id) as Record<string, unknown>[];

    const recentRegistrations: RegistrationRecord[] = recentRegRows.map((row) => ({
      id: String(row.id),
      registrationCode: String(row.registration_code),
      eventId: String(row.event_id),
      eventName: String(row.event_name),
      eventSlug: String(row.event_slug),
      ticketCategoryId: String(row.ticket_category_id),
      ticketCategoryName: String(row.ticket_category_name),
      participantName: String(row.participant_name),
      participantEmail: String(row.participant_email),
      participantPhone: String(row.participant_phone),
      responses: JSON.parse(String(row.responses_json)),
      qrDataUrl: String(row.qr_data_url),
      createdAt: String(row.created_at),
    }));

    const totalRegistrations = events.reduce((acc, evt) => acc + (evt.totalRegistrations || 0), 0);

    res.json({
      organization: org,
      stats: {
        totalEvents: events.length,
        activeEvents: events.filter((e) => e.status === 'published').length,
        totalRegistrations,
      },
      upcomingEvents,
      pastEvents,
      allEvents: events,
      recentRegistrations,
    });
  });

  app.put('/api/org/profile', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const {name, phone, description, logoUrl} = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanDesc = typeof description === 'string' ? description.trim() : '';
    const cleanLogo = typeof logoUrl === 'string' ? logoUrl.trim() : '';

    if (cleanName.length < 2) {
      res.status(400).json({error: 'Organization name must be at least 2 characters.'});
      return;
    }
    if (!isValidPhone(cleanPhone)) {
      res.status(400).json({error: 'Enter a valid phone number.'});
      return;
    }
    if (!isSafeUrl(cleanLogo)) {
      res.status(400).json({error: 'Logo URL is invalid.'});
      return;
    }

    db.prepare('UPDATE organizations SET name = ?, phone = ?, description = ?, logo_url = ? WHERE id = ?').run(
      cleanName,
      cleanPhone,
      cleanDesc,
      cleanLogo,
      org.id
    );

    const updated = mapOrgRow(
      db.prepare('SELECT * FROM organizations WHERE id = ?').get(org.id) as Record<string, unknown>
    );
    res.json({organization: updated});
  });

  // ==================== EVENT CRUD & MANAGEMENT (ORG OWNED) ====================

  app.post('/api/events', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : 'General';
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
    const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : '09:00';
    const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : '17:00';
    const mode = body.mode === 'online' || body.mode === 'hybrid' ? body.mode : 'offline';
    const venue = typeof body.venue === 'string' ? body.venue.trim() : '';
    const onlineLink = typeof body.onlineLink === 'string' ? body.onlineLink.trim() : '';
    const organizerName = typeof body.organizerName === 'string' && body.organizerName.trim() ? body.organizerName.trim() : org.name;
    const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : org.email;
    const contactPhone = typeof body.contactPhone === 'string' ? body.contactPhone.trim() : org.phone;
    const bannerUrl = typeof body.bannerUrl === 'string' ? body.bannerUrl.trim() : '/src/assets/images/hero_platform_showcase_1796748980696.jpg';
    const logoUrl = typeof body.logoUrl === 'string' ? body.logoUrl.trim() : org.logoUrl;
    const galleryUrls = Array.isArray(body.galleryUrls)
      ? body.galleryUrls.filter((u: unknown): u is string => typeof u === 'string' && isSafeUrl(u))
      : [];
    const promoVideoUrl = typeof body.promoVideoUrl === 'string' ? body.promoVideoUrl.trim() : '';
    const maxCapacity = Math.max(1, Number(body.maxCapacity || 100));
    const registrationStart = typeof body.registrationStart === 'string' && body.registrationStart ? body.registrationStart : new Date().toISOString().slice(0, 16);
    const registrationEnd = typeof body.registrationEnd === 'string' && body.registrationEnd ? body.registrationEnd : `${eventDate}T23:59`;

    if (name.length < 3) {
      res.status(400).json({error: 'Event name must be at least 3 characters.'});
      return;
    }
    if (description.length < 10) {
      res.status(400).json({error: 'Please provide an event description (at least 10 characters).'});
      return;
    }
    if (!eventDate) {
      res.status(400).json({error: 'Event date is required.'});
      return;
    }
    if (!venue) {
      res.status(400).json({error: 'Venue or platform location is required.'});
      return;
    }
    if (!isValidEmail(contactEmail)) {
      res.status(400).json({error: 'Valid contact email is required.'});
      return;
    }
    if (!isValidPhone(contactPhone)) {
      res.status(400).json({error: 'Valid contact phone is required.'});
      return;
    }
    if (!isSafeUrl(bannerUrl) || !isSafeUrl(logoUrl) || !isSafeUrl(onlineLink) || !isSafeUrl(promoVideoUrl)) {
      res.status(400).json({error: 'One or more provided URLs are invalid.'});
      return;
    }

    const requestedSlug = typeof body.slug === 'string' && body.slug.trim() ? slugify(body.slug) : slugify(name);
    let uniqueSlug = requestedSlug || `event-${Date.now()}`;
    const slugExists = db.prepare('SELECT id FROM events WHERE slug = ?').get(uniqueSlug);
    if (slugExists) {
      uniqueSlug = `${uniqueSlug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const eventId = `evt_${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    const createEventTx = db.transaction(() => {
      db.prepare(
        `INSERT INTO events (
          id, organization_id, slug, name, description, category,
          event_date, start_time, end_time, mode, venue, online_link,
          organizer_name, contact_email, contact_phone,
          banner_url, logo_url, gallery_urls_json, promo_video_url,
          max_capacity, registration_start, registration_end, status, takedown_reason,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', '', ?, ?)`
      ).run(
        eventId,
        org.id,
        uniqueSlug,
        name,
        description,
        category,
        eventDate,
        startTime,
        endTime,
        mode,
        venue,
        onlineLink,
        organizerName,
        contactEmail,
        contactPhone,
        bannerUrl,
        logoUrl,
        JSON.stringify(galleryUrls),
        promoVideoUrl,
        maxCapacity,
        registrationStart,
        registrationEnd,
        now,
        now
      );

      db.prepare(
        `INSERT INTO landing_pages (event_id, template_id, theme_json, hero_json, sections_json, updated_at)
         VALUES (?, 'editorial-summit', ?, ?, ?, ?)`
      ).run(
        eventId,
        JSON.stringify(createDefaultTheme()),
        JSON.stringify(createDefaultHero(name, description)),
        JSON.stringify(
          createDefaultSections({
            description,
            venue,
            organizerName,
            contactEmail,
            contactPhone,
          })
        ),
        now
      );

      const defaultFields = createDefaultFormFields(eventId);
      const insertField = db.prepare(
        `INSERT INTO form_fields (id, event_id, label, field_key, field_type, placeholder, required, options_json, validation_json, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      defaultFields.forEach((f, idx) => {
        insertField.run(
          `fld_${crypto.randomUUID()}`,
          eventId,
          f.label,
          f.fieldKey,
          f.fieldType,
          f.placeholder,
          f.required ? 1 : 0,
          JSON.stringify(f.options),
          JSON.stringify(f.validation),
          idx
        );
      });

      db.prepare(
        `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
         VALUES (?, ?, ?, ?, ?, 0, 0)`
      ).run(
        `tkt_${crypto.randomUUID()}`,
        eventId,
        'General Admission',
        'Complimentary standard entry pass.',
        maxCapacity
      );
    });

    createEventTx();

    const created = getOwnedEventOr404(eventId, org.id);
    res.status(201).json({event: created});
  });

  app.get('/api/events/:id', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const landingRow = db
      .prepare('SELECT * FROM landing_pages WHERE event_id = ?')
      .get(event.id) as Record<string, unknown>;
    const fieldRows = db
      .prepare('SELECT * FROM form_fields WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];
    const ticketRows = db
      .prepare('SELECT * FROM ticket_categories WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];

    const timelineRows = db
      .prepare(
        `SELECT substr(created_at, 1, 10) as day, COUNT(*) as count
         FROM registrations
         WHERE event_id = ?
         GROUP BY day
         ORDER BY day ASC`
      )
      .all(event.id) as {day: string; count: number}[];

    res.json({
      event,
      landingPage: mapLandingPageRow(landingRow),
      formFields: fieldRows.map(mapFormFieldRow),
      ticketCategories: ticketRows.map(mapTicketRow),
      registrationsOverTime: timelineRows,
    });
  });

  app.put('/api/events/:id', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : event.name;
    const description = typeof body.description === 'string' ? body.description.trim() : event.description;
    const category = typeof body.category === 'string' ? body.category.trim() : event.category;
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : event.eventDate;
    const startTime = typeof body.startTime === 'string' ? body.startTime.trim() : event.startTime;
    const endTime = typeof body.endTime === 'string' ? body.endTime.trim() : event.endTime;
    const mode = body.mode === 'online' || body.mode === 'hybrid' || body.mode === 'offline' ? body.mode : event.mode;
    const venue = typeof body.venue === 'string' ? body.venue.trim() : event.venue;
    const onlineLink = typeof body.onlineLink === 'string' ? body.onlineLink.trim() : event.onlineLink;
    const organizerName = typeof body.organizerName === 'string' ? body.organizerName.trim() : event.organizerName;
    const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim() : event.contactEmail;
    const contactPhone = typeof body.contactPhone === 'string' ? body.contactPhone.trim() : event.contactPhone;
    const bannerUrl = typeof body.bannerUrl === 'string' ? body.bannerUrl.trim() : event.bannerUrl;
    const logoUrl = typeof body.logoUrl === 'string' ? body.logoUrl.trim() : event.logoUrl;
    const galleryUrls = Array.isArray(body.galleryUrls)
      ? body.galleryUrls.filter((u: unknown): u is string => typeof u === 'string' && isSafeUrl(u))
      : event.galleryUrls;
    const promoVideoUrl = typeof body.promoVideoUrl === 'string' ? body.promoVideoUrl.trim() : event.promoVideoUrl;
    const maxCapacity = Math.max(event.totalRegistrations || 1, Number(body.maxCapacity ?? event.maxCapacity));
    const registrationStart = typeof body.registrationStart === 'string' ? body.registrationStart : event.registrationStart;
    const registrationEnd = typeof body.registrationEnd === 'string' ? body.registrationEnd : event.registrationEnd;

    const nextSlug = typeof body.slug === 'string' && body.slug.trim() ? slugify(body.slug) : event.slug;
    if (!nextSlug) {
      res.status(400).json({error: 'Event URL slug cannot be empty.'});
      return;
    }
    const slugConflict = db
      .prepare('SELECT id FROM events WHERE slug = ? AND id != ?')
      .get(nextSlug, event.id);
    if (slugConflict) {
      res.status(409).json({error: 'This public URL slug is already used by another event.'});
      return;
    }

    if (name.length < 3 || description.length < 10 || !venue) {
      res.status(400).json({error: 'Name, description, and venue are required.'});
      return;
    }
    if (!isValidEmail(contactEmail) || !isValidPhone(contactPhone)) {
      res.status(400).json({error: 'Valid contact email and phone are required.'});
      return;
    }
    if (!isSafeUrl(bannerUrl) || !isSafeUrl(logoUrl) || !isSafeUrl(onlineLink) || !isSafeUrl(promoVideoUrl)) {
      res.status(400).json({error: 'Invalid media or link URL provided.'});
      return;
    }

    db.prepare(
      `UPDATE events SET
        slug = ?, name = ?, description = ?, category = ?,
        event_date = ?, start_time = ?, end_time = ?, mode = ?,
        venue = ?, online_link = ?, organizer_name = ?,
        contact_email = ?, contact_phone = ?, banner_url = ?, logo_url = ?,
        gallery_urls_json = ?, promo_video_url = ?, max_capacity = ?,
        registration_start = ?, registration_end = ?, updated_at = ?
       WHERE id = ? AND organization_id = ?`
    ).run(
      nextSlug,
      name,
      description,
      category,
      eventDate,
      startTime,
      endTime,
      mode,
      venue,
      onlineLink,
      organizerName,
      contactEmail,
      contactPhone,
      bannerUrl,
      logoUrl,
      JSON.stringify(galleryUrls),
      promoVideoUrl,
      maxCapacity,
      registrationStart,
      registrationEnd,
      new Date().toISOString(),
      event.id,
      org.id
    );

    res.json({event: getOwnedEventOr404(event.id, org.id)});
  });

  app.patch('/api/events/:id/status', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    if (event.status === 'takedown') {
      res.status(403).json({error: 'This event was taken down by platform administration and cannot be republished.'});
      return;
    }

    const {status} = req.body ?? {};
    if (!['draft', 'published', 'closed', 'cancelled'].includes(status)) {
      res.status(400).json({error: 'Invalid event status.'});
      return;
    }

    if (status === 'published') {
      const ticketCount = (
        db.prepare('SELECT COUNT(*) as count FROM ticket_categories WHERE event_id = ?').get(event.id) as {
          count: number;
        }
      ).count;
      if (ticketCount === 0) {
        res.status(400).json({error: 'Add at least one ticket category before publishing.'});
        return;
      }
    }

    db.prepare('UPDATE events SET status = ?, updated_at = ? WHERE id = ? AND organization_id = ?').run(
      status,
      new Date().toISOString(),
      event.id,
      org.id
    );

    res.json({event: getOwnedEventOr404(event.id, org.id)});
  });

  app.delete('/api/events/:id', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const result = db
      .prepare('DELETE FROM events WHERE id = ? AND organization_id = ?')
      .run(String(req.params.id), org.id);
    if (result.changes === 0) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }
    res.json({ok: true});
  });

  app.put('/api/events/:id/landing-page', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const {templateId, theme, hero, sections} = req.body ?? {};
    const validTemplates = new Set(['editorial-summit', 'modern-grid', 'minimal-spotlight']);
    const cleanTemplate = validTemplates.has(templateId) ? templateId : 'editorial-summit';

    if (!theme || !hero || !Array.isArray(sections)) {
      res.status(400).json({error: 'Invalid landing page configuration payload.'});
      return;
    }

    // Validate any image/website URLs inside sections
    for (const sec of sections) {
      if (Array.isArray(sec?.data?.speakers)) {
        for (const spk of sec.data.speakers) {
          if (!isSafeUrl(spk?.photoUrl)) {
            res.status(400).json({error: `Invalid photo URL for speaker ${spk?.name || ''}.`});
            return;
          }
        }
      }
      if (Array.isArray(sec?.data?.sponsors)) {
        for (const spn of sec.data.sponsors) {
          if (!isSafeUrl(spn?.website)) {
            res.status(400).json({error: `Invalid website URL for sponsor ${spn?.name || ''}.`});
            return;
          }
        }
      }
      if (sec?.data?.mapUrl && !isSafeUrl(sec.data.mapUrl)) {
        res.status(400).json({error: 'Invalid venue map URL.'});
        return;
      }
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE landing_pages
       SET template_id = ?, theme_json = ?, hero_json = ?, sections_json = ?, updated_at = ?
       WHERE event_id = ?`
    ).run(cleanTemplate, JSON.stringify(theme), JSON.stringify(hero), JSON.stringify(sections), now, event.id);

    const updated = db
      .prepare('SELECT * FROM landing_pages WHERE event_id = ?')
      .get(event.id) as Record<string, unknown>;
    res.json({landingPage: mapLandingPageRow(updated)});
  });

  app.put('/api/events/:id/form-fields', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const {fields} = req.body ?? {};
    if (!Array.isArray(fields) || fields.length === 0) {
      res.status(400).json({error: 'At least one registration form field is required.'});
      return;
    }

    const allowedTypes = new Set([
      'short_text',
      'long_text',
      'email',
      'phone',
      'number',
      'dropdown',
      'radio',
      'checkbox',
      'date',
      'file',
    ]);

    const usedKeys = new Set<string>();
    const normalizedFields = fields.map((f: Record<string, unknown>, idx: number) => {
      const label = typeof f.label === 'string' && f.label.trim() ? f.label.trim() : `Field ${idx + 1}`;
      const fieldType = allowedTypes.has(String(f.fieldType)) ? String(f.fieldType) : 'short_text';
      let fieldKey =
        typeof f.fieldKey === 'string' && f.fieldKey.trim()
          ? sanitizeFieldKey(f.fieldKey, idx + 1)
          : sanitizeFieldKey(label, idx + 1);
      while (usedKeys.has(fieldKey)) {
        fieldKey = `${fieldKey}_${idx + 1}`;
      }
      usedKeys.add(fieldKey);

      const options = Array.isArray(f.options)
        ? f.options.map((o) => String(o).trim()).filter(Boolean)
        : [];

      return {
        id: typeof f.id === 'string' && f.id.trim() ? f.id.trim() : `fld_${crypto.randomUUID()}`,
        label,
        fieldKey,
        fieldType,
        placeholder: typeof f.placeholder === 'string' ? f.placeholder.trim() : '',
        required: Boolean(f.required),
        options,
        validation: typeof f.validation === 'object' && f.validation ? f.validation : {},
        sortOrder: idx,
      };
    });

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM form_fields WHERE event_id = ?').run(event.id);
      const insert = db.prepare(
        `INSERT INTO form_fields (id, event_id, label, field_key, field_type, placeholder, required, options_json, validation_json, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const f of normalizedFields) {
        insert.run(
          f.id,
          event.id,
          f.label,
          f.fieldKey,
          f.fieldType,
          f.placeholder,
          f.required ? 1 : 0,
          JSON.stringify(f.options),
          JSON.stringify(f.validation),
          f.sortOrder
        );
      }
    });
    tx();

    const updatedRows = db
      .prepare('SELECT * FROM form_fields WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];
    res.json({formFields: updatedRows.map(mapFormFieldRow)});
  });

  app.put('/api/events/:id/tickets', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const {categories, maxCapacity, registrationStart, registrationEnd} = req.body ?? {};
    if (!Array.isArray(categories) || categories.length === 0) {
      res.status(400).json({error: 'At least one ticket category is required.'});
      return;
    }

    const existingRows = db
      .prepare('SELECT * FROM ticket_categories WHERE event_id = ?')
      .all(event.id) as Record<string, unknown>[];
    const existingById = new Map(existingRows.map((r) => [String(r.id), mapTicketRow(r)]));

    const parsedCats: {id: string; name: string; description: string; quantity: number; sortOrder: number}[] = [];
    for (let i = 0; i < categories.length; i++) {
      const c = categories[i] as Record<string, unknown>;
      const name = typeof c.name === 'string' ? c.name.trim() : '';
      const quantity = Math.floor(Number(c.quantity || 0));
      if (!name || quantity < 1) {
        res.status(400).json({error: 'Every ticket category must have a name and quantity of at least 1.'});
        return;
      }
      const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : `tkt_${crypto.randomUUID()}`;
      const existing = existingById.get(id);
      if (existing && quantity < existing.registeredCount) {
        res.status(400).json({
          error: `Cannot reduce "${name}" quantity below already registered seats (${existing.registeredCount}).`,
        });
        return;
      }
      parsedCats.push({
        id,
        name,
        description: typeof c.description === 'string' ? c.description.trim() : '',
        quantity,
        sortOrder: i,
      });
    }

    // Prevent deleting a ticket category that already has registrations
    const incomingIds = new Set(parsedCats.map((c) => c.id));
    for (const [id, existing] of existingById.entries()) {
      if (!incomingIds.has(id) && existing.registeredCount > 0) {
        res.status(400).json({
          error: `Cannot remove "${existing.name}" because ${existing.registeredCount} participant(s) have already registered under it.`,
        });
        return;
      }
    }

    const nextMaxCapacity = Math.max(event.totalRegistrations || 1, Math.floor(Number(maxCapacity || event.maxCapacity)));
    const nextRegStart = typeof registrationStart === 'string' && registrationStart ? registrationStart : event.registrationStart;
    const nextRegEnd = typeof registrationEnd === 'string' && registrationEnd ? registrationEnd : event.registrationEnd;

    const tx = db.transaction(() => {
      for (const [id] of existingById.entries()) {
        if (!incomingIds.has(id)) {
          db.prepare('DELETE FROM ticket_categories WHERE id = ? AND event_id = ?').run(id, event.id);
        }
      }
      for (const cat of parsedCats) {
        if (existingById.has(cat.id)) {
          db.prepare(
            `UPDATE ticket_categories SET name = ?, description = ?, quantity = ?, sort_order = ?
             WHERE id = ? AND event_id = ?`
          ).run(cat.name, cat.description, cat.quantity, cat.sortOrder, cat.id, event.id);
        } else {
          db.prepare(
            `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
             VALUES (?, ?, ?, ?, ?, 0, ?)`
          ).run(cat.id, event.id, cat.name, cat.description, cat.quantity, cat.sortOrder);
        }
      }
      db.prepare(
        `UPDATE events SET max_capacity = ?, registration_start = ?, registration_end = ?, updated_at = ?
         WHERE id = ? AND organization_id = ?`
      ).run(nextMaxCapacity, nextRegStart, nextRegEnd, new Date().toISOString(), event.id, org.id);
    });
    tx();

    const updatedTickets = db
      .prepare('SELECT * FROM ticket_categories WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];
    res.json({
      ticketCategories: updatedTickets.map(mapTicketRow),
      event: getOwnedEventOr404(event.id, org.id),
    });
  });

  app.get('/api/events/:id/registrations', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const ticketCategoryId = typeof req.query.ticketCategoryId === 'string' ? req.query.ticketCategoryId.trim() : '';
    const dateFilter = typeof req.query.date === 'string' ? req.query.date.trim() : '';

    let sql = `
      SELECT r.*, tc.name as ticket_category_name
      FROM registrations r
      JOIN ticket_categories tc ON tc.id = r.ticket_category_id
      WHERE r.event_id = ?
    `;
    const params: unknown[] = [event.id];

    if (ticketCategoryId) {
      sql += ' AND r.ticket_category_id = ?';
      params.push(ticketCategoryId);
    }
    if (dateFilter) {
      sql += ' AND substr(r.created_at, 1, 10) = ?';
      params.push(dateFilter);
    }
    if (q) {
      sql +=
        ' AND (LOWER(r.participant_name) LIKE ? OR LOWER(r.participant_email) LIKE ? OR LOWER(r.participant_phone) LIKE ? OR LOWER(r.registration_code) LIKE ?)';
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }
    sql += ' ORDER BY r.created_at DESC';

    const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
    const registrations: RegistrationRecord[] = rows.map((row) => ({
      id: String(row.id),
      registrationCode: String(row.registration_code),
      eventId: String(row.event_id),
      ticketCategoryId: String(row.ticket_category_id),
      ticketCategoryName: String(row.ticket_category_name),
      participantName: String(row.participant_name),
      participantEmail: String(row.participant_email),
      participantPhone: String(row.participant_phone),
      responses: JSON.parse(String(row.responses_json)),
      qrDataUrl: String(row.qr_data_url),
      createdAt: String(row.created_at),
    }));

    res.json({registrations});
  });

  app.get('/api/events/:id/registrations/export', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const fields = (
      db
        .prepare('SELECT * FROM form_fields WHERE event_id = ? ORDER BY sort_order ASC')
        .all(event.id) as Record<string, unknown>[]
    ).map(mapFormFieldRow);

    const rows = db
      .prepare(
        `SELECT r.*, tc.name as ticket_category_name
         FROM registrations r
         JOIN ticket_categories tc ON tc.id = r.ticket_category_id
         WHERE r.event_id = ?
         ORDER BY r.created_at DESC`
      )
      .all(event.id) as Record<string, unknown>[];

    const headers = [
      'Registration Code',
      'Participant Name',
      'Participant Email',
      'Participant Phone',
      'Ticket Category',
      'Registered At',
      ...fields.map((f) => f.label),
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const row of rows) {
      const responses = JSON.parse(String(row.responses_json)) as Record<string, unknown>;
      const line = [
        row.registration_code,
        row.participant_name,
        row.participant_email,
        row.participant_phone,
        row.ticket_category_name,
        row.created_at,
        ...fields.map((f) => responses[f.fieldKey] ?? ''),
      ];
      lines.push(line.map(escapeCsvCell).join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${event.slug}-participants.csv"`);
    res.send(lines.join('\n'));
  });

  app.get('/api/events/:id/emails', requireAuth('org'), (req: AuthenticatedRequest, res: Response) => {
    const org = requireActiveOrg(req, res);
    if (!org) return;

    const event = getOwnedEventOr404(String(req.params.id), org.id);
    if (!event) {
      res.status(404).json({error: 'Event not found or access denied.'});
      return;
    }

    const rows = db
      .prepare(
        `SELECT el.*
         FROM email_logs el
         JOIN registrations r ON r.id = el.registration_id
         WHERE r.event_id = ?
         ORDER BY el.created_at DESC`
      )
      .all(event.id) as Record<string, unknown>[];

    const emails: EmailLogRecord[] = rows.map((row) => ({
      id: String(row.id),
      registrationId: row.registration_id ? String(row.registration_id) : null,
      recipientEmail: String(row.recipient_email),
      subject: String(row.subject),
      bodyHtml: String(row.body_html),
      deliveryMode: row.delivery_mode as 'smtp' | 'sandbox',
      status: String(row.status),
      createdAt: String(row.created_at),
    }));

    res.json({emails});
  });

  // ==================== PUBLIC EVENT DISCOVERY, LANDING & REGISTRATION ====================

  app.get('/api/public/events', (_req: Request, res: Response) => {
    const rows = db
      .prepare(
        `SELECT e.*, o.name as organization_name, o.logo_url as organization_logo,
          (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) as total_registrations
         FROM events e
         JOIN organizations o ON o.id = e.organization_id
         WHERE e.status = 'published' AND o.is_active = 1
         ORDER BY e.event_date ASC`
      )
      .all() as Record<string, unknown>[];

    res.json({events: rows.map(mapEventRow)});
  });

  app.get('/api/public/events/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const row = db
      .prepare(
        `SELECT e.*, o.name as organization_name, o.logo_url as organization_logo, o.is_active as org_active,
          (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) as total_registrations
         FROM events e
         JOIN organizations o ON o.id = e.organization_id
         WHERE e.slug = ?`
      )
      .get(slug) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({error: 'Event not found.'});
      return;
    }

    if (Number(row.org_active) !== 1) {
      res.status(404).json({error: 'This event is currently unavailable.'});
      return;
    }

    const event = mapEventRow(row);
    if (event.status === 'draft') {
      res.status(404).json({error: 'This event has not been published yet.'});
      return;
    }
    if (event.status === 'takedown') {
      res.status(410).json({error: event.takedownReason || 'This event has been removed by platform moderation.'});
      return;
    }

    const landingRow = db
      .prepare('SELECT * FROM landing_pages WHERE event_id = ?')
      .get(event.id) as Record<string, unknown>;
    const fieldRows = db
      .prepare('SELECT * FROM form_fields WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];
    const ticketRows = db
      .prepare('SELECT * FROM ticket_categories WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];

    const nowMs = Date.now();
    const regStartMs = Date.parse(event.registrationStart);
    const regEndMs = Date.parse(event.registrationEnd);
    const totalRegs = event.totalRegistrations || 0;
    const ticketCategories = ticketRows.map(mapTicketRow);
    const hasOpenCategory = ticketCategories.some((t) => t.registeredCount < t.quantity);

    let registrationOpen = event.status === 'published';
    let closedReason = '';
    if (event.status === 'cancelled') {
      registrationOpen = false;
      closedReason = 'This event has been cancelled.';
    } else if (event.status === 'closed') {
      registrationOpen = false;
      closedReason = 'Registrations for this event are closed.';
    } else if (!Number.isNaN(regStartMs) && nowMs < regStartMs) {
      registrationOpen = false;
      closedReason = `Registrations open on ${new Date(regStartMs).toLocaleString()}.`;
    } else if (!Number.isNaN(regEndMs) && nowMs > regEndMs) {
      registrationOpen = false;
      closedReason = 'Registration deadline has passed.';
    } else if (totalRegs >= event.maxCapacity || !hasOpenCategory) {
      registrationOpen = false;
      closedReason = 'All seats for this event are filled.';
    }

    res.json({
      event,
      landingPage: mapLandingPageRow(landingRow),
      formFields: fieldRows.map(mapFormFieldRow),
      ticketCategories,
      registrationState: {
        isOpen: registrationOpen,
        closedReason,
      },
    });
  });

  app.post('/api/public/events/:slug/register', async (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const {ticketCategoryId, responses} = req.body ?? {};

    const eventRow = db
      .prepare(
        `SELECT e.*, o.is_active as org_active
         FROM events e
         JOIN organizations o ON o.id = e.organization_id
         WHERE e.slug = ?`
      )
      .get(slug) as Record<string, unknown> | undefined;

    if (!eventRow || Number(eventRow.org_active) !== 1) {
      res.status(404).json({error: 'Event not found.'});
      return;
    }

    const event = mapEventRow(eventRow);
    if (event.status !== 'published') {
      res.status(400).json({error: 'Registrations are not open for this event.'});
      return;
    }

    const nowMs = Date.now();
    const regStartMs = Date.parse(event.registrationStart);
    const regEndMs = Date.parse(event.registrationEnd);
    if (!Number.isNaN(regStartMs) && nowMs < regStartMs) {
      res.status(400).json({error: 'Registrations have not opened yet.'});
      return;
    }
    if (!Number.isNaN(regEndMs) && nowMs > regEndMs) {
      res.status(400).json({error: 'Registration window has closed.'});
      return;
    }

    if (typeof ticketCategoryId !== 'string' || !ticketCategoryId.trim()) {
      res.status(400).json({error: 'Please select a ticket category.'});
      return;
    }

    const fieldRows = db
      .prepare('SELECT * FROM form_fields WHERE event_id = ? ORDER BY sort_order ASC')
      .all(event.id) as Record<string, unknown>[];
    const formFields = fieldRows.map(mapFormFieldRow);

    const validation = validateDynamicSubmission(
      formFields,
      typeof responses === 'object' && responses ? (responses as Record<string, unknown>) : {}
    );
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please fix the highlighted registration form errors.',
        fieldErrors: validation.errors,
      });
      return;
    }

    // Extract standard participant identity fields cleanly from dynamic fields or fallback
    const findByTypeOrKey = (type: string, keyFragments: string[]): string => {
      for (const f of formFields) {
        if (f.fieldType === type || keyFragments.some((k) => f.fieldKey.includes(k))) {
          const val = validation.cleaned[f.fieldKey];
          if (typeof val === 'string' && val.trim()) return val.trim();
        }
      }
      return '';
    };

    const participantName = findByTypeOrKey('short_text', ['full_name', 'name']) || 'Participant';
    const participantEmail = findByTypeOrKey('email', ['email']);
    const participantPhone = findByTypeOrKey('phone', ['phone', 'mobile']);

    if (!participantEmail || !isValidEmail(participantEmail)) {
      res.status(400).json({error: 'A valid participant email is required to send your ticket.'});
      return;
    }

    const registrationId = `reg_${crypto.randomUUID()}`;
    const registrationCode = `EVT-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const qrPayload = JSON.stringify({
      registrationCode,
      eventSlug: event.slug,
      eventName: event.name,
      participantName,
    });
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {width: 280, margin: 2});

    let ticketCategoryName = '';
    try {
      const reserveTx = db.transaction(() => {
        const totalCount = (
          db.prepare('SELECT COUNT(*) as count FROM registrations WHERE event_id = ?').get(event.id) as {
            count: number;
          }
        ).count;
        if (totalCount >= event.maxCapacity) {
          throw new Error('CAPACITY_FULL');
        }

        const catRow = db
          .prepare('SELECT * FROM ticket_categories WHERE id = ? AND event_id = ?')
          .get(ticketCategoryId, event.id) as Record<string, unknown> | undefined;
        if (!catRow) {
          throw new Error('INVALID_CATEGORY');
        }
        ticketCategoryName = String(catRow.name);

        const updateRes = db
          .prepare(
            `UPDATE ticket_categories
             SET registered_count = registered_count + 1
             WHERE id = ? AND event_id = ? AND registered_count < quantity`
          )
          .run(ticketCategoryId, event.id);

        if (updateRes.changes !== 1) {
          throw new Error('CATEGORY_FULL');
        }

        db.prepare(
          `INSERT INTO registrations (
            id, registration_code, event_id, ticket_category_id,
            participant_name, participant_email, participant_phone,
            responses_json, qr_data_url, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          registrationId,
          registrationCode,
          event.id,
          ticketCategoryId,
          participantName,
          participantEmail,
          participantPhone,
          JSON.stringify(validation.cleaned),
          qrDataUrl,
          new Date().toISOString()
        );
      });

      reserveTx();
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'CAPACITY_FULL') {
        res.status(409).json({error: 'All seats for this event have just been filled.'});
        return;
      }
      if (code === 'CATEGORY_FULL') {
        res.status(409).json({error: 'This ticket category is sold out. Choose another category.'});
        return;
      }
      if (code === 'INVALID_CATEGORY') {
        res.status(400).json({error: 'Selected ticket category is invalid.'});
        return;
      }
      throw err;
    }

    const appBase = process.env.APP_URL?.replace(/\/$/, '') || `http://localhost:${PORT}`;
    const emailResult = await sendRegistrationConfirmationEmail({
      registrationId,
      registrationCode,
      recipientEmail: participantEmail,
      participantName,
      eventName: event.name,
      eventDate: event.eventDate,
      startTime: event.startTime,
      endTime: event.endTime,
      venue: event.venue,
      mode: event.mode,
      ticketCategoryName,
      organizerName: event.organizerName,
      contactEmail: event.contactEmail,
      ticketUrl: `${appBase}/ticket/${registrationCode}`,
    });

    res.status(201).json({
      registration: {
        id: registrationId,
        registrationCode,
        eventId: event.id,
        eventName: event.name,
        eventSlug: event.slug,
        ticketCategoryId,
        ticketCategoryName,
        participantName,
        participantEmail,
        participantPhone,
        responses: validation.cleaned,
        qrDataUrl,
        createdAt: new Date().toISOString(),
      },
      emailDelivery: emailResult,
    });
  });

  app.get('/api/public/tickets/:registrationCode', (req: Request, res: Response) => {
    const code = String(req.params.registrationCode || '').trim().toUpperCase();
    const row = db
      .prepare(
        `SELECT r.*, e.name as event_name, e.slug as event_slug, e.event_date, e.start_time, e.end_time,
          e.venue, e.mode, e.organizer_name, e.contact_email, tc.name as ticket_category_name
         FROM registrations r
         JOIN events e ON e.id = r.event_id
         JOIN ticket_categories tc ON tc.id = r.ticket_category_id
         WHERE r.registration_code = ?`
      )
      .get(code) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({error: 'Ticket pass not found.'});
      return;
    }

    const emailLog = db
      .prepare('SELECT delivery_mode, status, created_at FROM email_logs WHERE registration_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(String(row.id)) as Record<string, unknown> | undefined;

    res.json({
      ticket: {
        id: String(row.id),
        registrationCode: String(row.registration_code),
        eventId: String(row.event_id),
        eventName: String(row.event_name),
        eventSlug: String(row.event_slug),
        eventDate: String(row.event_date),
        startTime: String(row.start_time),
        endTime: String(row.end_time),
        venue: String(row.venue),
        mode: String(row.mode),
        organizerName: String(row.organizer_name),
        contactEmail: String(row.contact_email),
        ticketCategoryName: String(row.ticket_category_name),
        participantName: String(row.participant_name),
        participantEmail: String(row.participant_email),
        participantPhone: String(row.participant_phone),
        responses: JSON.parse(String(row.responses_json)),
        qrDataUrl: String(row.qr_data_url),
        createdAt: String(row.created_at),
      },
      emailStatus: emailLog
        ? {
            deliveryMode: String(emailLog.delivery_mode),
            status: String(emailLog.status),
            sentAt: String(emailLog.created_at),
          }
        : null,
    });
  });

  // ==================== VITE / STATIC SPA FALLBACK ====================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EventStage server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
