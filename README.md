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
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD` *(optional)*: Leave blank to claim the admin account via the `/admin` first-run setup form, or set explicit values here.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` *(optional)*: When omitted, Nodemailer compiles confirmation emails and records them in the `email_logs` sandbox outbox viewable in the Event Management Dashboard.

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. On first boot, the SQLite database is automatically initialized and seeded with a demo organization, published events, and sample registrations.

4. **Production build & start**
   ```bash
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
- On first visit (when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are unset in `.env`), `/admin` renders a one-time **Claim Platform Admin Account** form that hashes and stores the administrator password securely in SQLite and locks itself immediately afterward.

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
2. **Organization Dashboard**: Total events, active published events, total registrations, upcoming vs. past event filters, recent registrations table, and profile editor.
3. **Event Creation**: 3-step creation wizard with editable `/event/:slug` URLs, offline/online/hybrid modes, media uploads, gallery, promo video link, capacity, and registration window.
4. **Landing Page Builder**: Split editor with live desktop/mobile preview, hero & highlight editing, 7 modular sections (About, Schedule, Speakers, Sponsors, Venue, FAQs, Contact), visibility toggles, up/down controls, and color/font customization.
5. **Dynamic Registration Form Builder**: Quick-add presets + custom fields across 10 types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`, `file`) with required flags, option lists, and client + server validation.
6. **Ticket Categories & Capacity**: Multiple free passes per event, per-category quantities, overall capacity cap, registration open/close dates, live remaining seat display, and automatic cutoff.
7. **Publishing & Public Link**: Clean `/event/:slug` public pages accessible without login, plus publish, unpublish, and close registration actions.
8. **Participant Registration**: Atomic seat reservation transaction, unique `EVT-YYYY-XXXXXX` registration ID, confirmation page, and Nodemailer confirmation dispatch.
9. **Event Management Dashboard**: Per-event stats, category breakdown bars, participant search (name/email/phone/code), filter by ticket category & date, full response inspector drawer, formula-safe CSV export, and event lifecycle actions.

### Bonus Features Implemented
- **Platform Admin Panel (`/admin`)**: Separate admin login/claim flow, platform-wide counts, activate/deactivate organizations, and take down/restore events with reason.
- **QR Code Tickets**: Generated PNG QR passes (`qrcode`) with one-click download and print-to-PDF layout (`/ticket/:registrationCode`).
- **Drag-and-Drop Section Reordering**: HTML5 drag-and-drop alongside up/down buttons in the Landing Page Builder.
- **3 Landing Page Templates**: `Editorial Summit`, `Modern Grid`, and `Minimal Spotlight`.
- **Registrations-Over-Time Chart**: Daily registration bar chart in the Event Overview tab.
- **File Upload Form Fields & Custom Validation**: `file` field type + `minLength`, `maxLength`, `min`, `max` rules enforced on both client and server.
- **Multi-Image Gallery & Promo Video Link**: Supported in event creation, editing, and public landing pages.

---

## Assumptions Made
1. **Email Sandbox Fallback**: Because evaluators may run the app locally without configuring personal Gmail/SMTP credentials, `server/mailer.ts` uses real Nodemailer SMTP when `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are present and otherwise compiles the message via Nodemailer's `jsonTransport` and persists it to `email_logs` (viewable in the Event Management Dashboard's **Email Outbox** tab).
2. **Local File Storage**: Uploaded logos, banners, speaker photos, and visitor registration files are stored safely under `/uploads/` with UUID filenames, 5 MB limits, extension/MIME allowlists, and `path.resolve` confinement.
3. **Free Registration Model**: Per the prompt, no payment gateway is included; every ticket category represents a free admission tier with strict capacity enforcement.
