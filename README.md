# EventStage — Event Management & Registration Platform

EventStage is a full-stack multi-tenant web application where organizations sign up, create events, design custom no-code landing pages, build dynamic registration forms, configure free ticket tiers and seat limits, publish public event links, collect registrations with QR passes, and manage attendees from a unified dashboard.

---

## Tech Stack & Architecture Decisions

| Layer | Technology | Rationale |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Tailwind CSS v4, Lucide Icons | Strict compile-time type safety across shared models, fast SPA navigation, responsive utility styling without runtime CSS overhead. |
| Backend | Node.js, Express, `tsx` | Clean REST API surface with explicit middleware for authentication, CSRF/origin validation, file uploads, and server-side ownership enforcement. |
| Database | SQLite (`better-sqlite3`, WAL mode, foreign keys) | Relational ACID transactions (essential for atomic ticket seat reservation so two concurrent visitors cannot oversell the final seat), zero external DB setup for local evaluation, and clean SQL schema portability to PostgreSQL. |
| Auth & Security | `bcryptjs`, `jsonwebtoken` (`HttpOnly` cookies), CSRF header checks | Industry-standard salted password hashing, stateless signed tokens stored strictly in `HttpOnly` cookies (never `localStorage`), and server-side organization ID checks on every mutation. |
| Ticketing & Email | `qrcode`, `nodemailer`, `multer` | Generates scannable QR code passes per registration, dispatches confirmation emails via SMTP (with automatic sandbox outbox fallback when SMTP is unconfigured), and stores validated image/PDF uploads locally. |

---

## Local Setup Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   - `APP_URL`: Defaults to `http://localhost:3000`
   - `DATABASE_PATH`: Defaults to `./data/eventstage.db`
   - `JWT_SECRET` *(optional in dev, recommended in production)*: Secret used to sign `HttpOnly` session cookies.
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` *(optional)*: Leave blank to claim the admin account via the `/admin` first-run setup form, or set explicit values here.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` *(optional)*: When omitted, Nodemailer compiles confirmation emails and records them in the `email_logs` sandbox outbox viewable in the Event Management Dashboard.

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. On first boot, the SQLite database is automatically initialized and seeded with a demo organization, published events, and sample registrations.

4. **Type-check, test, and production build**
   ```bash
   npm run lint
   npm test
   npm run build
   npm start
   ```

---

## Test Credentials

### Organization Account (Seeded)
- **Login URL**: `/login`
- **Email**: `demo@addonevents.org`
- **Password**: `DemoOrg@2026`

*(You can also register a brand-new organization at `/signup`.)*

### Platform Admin Account (Module 10)
- **Admin URL**: `/admin`
- Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (see `.env.example`) for preconfigured admin sign-in, **or** leave both blank in `.env` so `/admin` renders a one-time **Claim Platform Admin Account** setup form that hashes and stores the admin password in SQLite and locks itself immediately afterward.

### Seeded Sample Data (Ready on First Boot)
- **7 Sample Events** across 6 categories (`Tech`, `Business`, `Design`, `Education`, `Health`, `Entertainment`) including **TechFest Engineering Summit 2027** (`/event/techfest-2027`, with multi-image gallery and embedded promo video).
- **Sample QR Ticket Retrieval**: Visit `/ticket/EVT-2027-4A91BC` or click **Find Ticket** in the top navigation bar and enter `EVT-2027-4A91BC`.

---

## Database Schema & ER Diagram

```
+-------------------+        1:N        +------------------------+
|   organizations   |------------------>|         events         |
+-------------------+                   +------------------------+
| id (PK)           |                   | id (PK)                |
| name              |                   | organization_id (FK)   |
| email (UNIQUE)    |                   | slug (UNIQUE)          |
| phone             |                   | name, description      |
| password_hash     |                   | category, mode, venue  |
| logo_url          |                   | event_date, times      |
| description       |                   | banner_url, logo_url   |
| is_active         |                   | gallery_urls_json      |
| created_at        |                   | promo_video_url        |
+-------------------+                   | max_capacity           |
                                        | registration_start/end |
                                        | status, takedown_reason|
                                        +-----------+------------+
                                                    |
            +-------------------+-------------------+-------------------+
            | 1:1               | 1:N               | 1:N               | 1:N
            v                   v                   v                   v
+-------------------+ +-------------------+ +-------------------+ +-------------------+
|   landing_pages   | |    form_fields    | | ticket_categories | |   registrations   |
+-------------------+ +-------------------+ +-------------------+ +-------------------+
| event_id (PK, FK) | | id (PK)           | | id (PK)           | | id (PK)           |
| template_id       | | event_id (FK)     | | event_id (FK)     | | registration_code |
| theme_json        | | label, field_key  | | name, description | | event_id (FK)     |
| hero_json         | | field_type        | | quantity          | | ticket_cat_id(FK) |
| sections_json     | | required          | | registered_count  | | participant_*     |
| updated_at        | | options_json      | | sort_order        | | responses_json    |
+-------------------+ | validation_json   | +-------------------+ | qr_data_url       |
                      | sort_order        |                       | created_at        |
                      +-------------------+                       +---------+---------+
                                                                            | 1:N
                                                                            v
                                                                  +-------------------+
                                                                  |    email_logs     |
                                                                  +-------------------+
                                                                  | id (PK)           |
                                                                  | registration_id   |
                                                                  | recipient_email   |
                                                                  | subject, body_html|
                                                                  | delivery_mode     |
                                                                  | status, created_at|
                                                                  +-------------------+
```

Separate standalone table: `admins (id, email, name, password_hash, created_at)`.

---

## Features Completed

### Core Modules (1–9 & 11)
1. **Organization Registration & Auth**: Sign-up with logo upload, bcrypt-hashed passwords, `HttpOnly` JWT sessions, login/logout, and server-side ownership enforcement (`event.organization_id === req.auth.id`).
2. **Organization Dashboard**: Persistent sidebar workspace (`Dashboard`, `My Events`, `Registrations`, `Profile & Settings`), KPI totals, registration trend chart, upcoming/past/all event filters, recent registrations, and org profile editor.
3. **Event Creation**: 3-step creation wizard with editable `/event/:slug` URLs, offline/online/hybrid modes, media uploads, gallery, promo video link, capacity, and registration window.
4. **Landing Page Builder**: 3-column no-code studio (left section organizer, center live preview, right style & content inspector) with `Full Preview` desktop/mobile toggle, hero & highlight editing, 7 modular sections (About, Schedule, Speakers, Sponsors, Venue, FAQs, Contact), visibility toggles, drag-and-drop + up/down reordering, and color/font/layout customization.
5. **Dynamic Registration Form Builder**: 3-column studio with field palette + 11 quick presets, live interactive form canvas, field settings inspector, `Preview Form` mode, 10 field types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`, `file`), required toggles, option lists, and client + server validation.
6. **Ticket Categories & Capacity**: Multiple free passes per event, per-category quantities, overall capacity cap, registration open/close dates, live remaining seat display, and automatic cutoff.
7. **Publishing & Public Link**: Clean `/event/:slug` public pages accessible without login, plus publish, unpublish, and close registration actions.
8. **Participant Registration**: Atomic seat reservation transaction, unique `EVT-YYYY-XXXXXX` registration ID, confirmation page, QR pass retrieval, and Nodemailer confirmation dispatch.
9. **Event Management Dashboard**: Per-event stats, ticket category capacity bars, participant search (name/email/phone/code), filter by ticket category & date, full response inspector drawer, formula-safe CSV export, email outbox previewer, and event lifecycle actions.

### Bonus Features Implemented
- **Platform Admin Panel (`/admin`)**: Separate admin login/claim flow, platform-wide counts, activate/deactivate organizations, and take down/restore events with reason.
- **QR Code Tickets**: Generated PNG QR passes (`qrcode`) with one-click download and print-to-PDF layout (`/ticket/:registrationCode`).
- **Drag-and-Drop Section Reordering**: HTML5 drag-and-drop alongside up/down buttons in the Landing Page Builder.
- **3 Landing Page Templates**: `Editorial Summit`, `Modern Grid`, and `Minimal Spotlight`.
- **Registrations-Over-Time Chart**: Interactive SVG area/line trend chart in the Event Overview tab plus an overview registration sparkline in the Organization Dashboard.
- **File Upload Form Fields & Custom Validation**: `file` field type + `minLength`, `maxLength`, `min`, `max` rules enforced on both client and server.
- **Multi-Image Gallery & Promo Video Link**: Supported in event creation, editing, and public landing pages (including embedded YouTube/Vimeo playback).
- **Automated Unit Tests**: Run `npm test` to verify dynamic form validation, CSV formula escaping, URL sanitization, and slug generation.

### Features Skipped & Known Issues
- **Features Skipped**: None — all Core Modules (1–9, 11) and Bonus Modules listed in the specification are implemented. No payment gateway is included since all event registrations are free by specification.
- **Known Limitations**: Uploaded images and registration attachments are stored locally on disk under `/uploads/` rather than external cloud object storage (S3/Cloudinary), so ephemeral container filesystems require mounting persistent storage in production. Email dispatch uses Nodemailer's sandbox outbox (`email_logs`) unless `SMTP_*` environment variables are configured.

---

## Project Structure

```text
├── server.ts                  # Express REST API, Multer uploads, Vite dev/prod static serving
├── server/
│   ├── auth.ts                # JWT signing/verification, HttpOnly cookie helpers, CSRF guard
│   ├── db.ts                  # SQLite schema, ACID transactions, default templates & seed data
│   ├── mailer.ts              # Nodemailer SMTP + sandbox jsonTransport email logger
│   └── validation.ts          # Email/phone/URL safety, dynamic form validator, CSV formula guard
├── src/
│   ├── App.tsx                # SPA History router and global session loader
│   ├── types.ts               # Shared TypeScript domain interfaces
│   ├── lib/api.ts             # Typed fetch wrapper with CSRF header and formatting helpers
│   └── components/            # Modular React UI screens (TopBar, BrandLogo, PlatformHome, OrgDashboard, etc.)
├── tests/validation.test.ts   # Automated unit tests (`npm test`)
└── .env.example               # Documented environment variable template (no secrets)
```

---

## Assumptions Made
1. **Email Sandbox Fallback**: Because evaluators may run the app locally without configuring personal Gmail/SMTP credentials, `server/mailer.ts` uses real Nodemailer SMTP when `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are present and otherwise compiles the message via Nodemailer's `jsonTransport` and persists it to `email_logs` (viewable in the Event Management Dashboard's **Email Outbox** tab).
2. **Local File Storage**: Uploaded logos, banners, speaker photos, and visitor registration files are stored safely under `/uploads/` with UUID filenames, 5 MB limits, extension/MIME allowlists, and `path.resolve` confinement.
3. **Free Registration Model**: Per the prompt, no payment gateway is included; every ticket category represents a free admission tier with strict capacity enforcement.

---

## 🎥 EventStage – Project Walkthrough

Watch the complete walkthrough of EventStage, including event creation, organization dashboard, event registration, and admin features.

[▶ Watch EventStage Demo on Loom](https://www.loom.com/share/8b91929dbe95485cbdee3bd363668233)

