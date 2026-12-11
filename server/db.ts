import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import QRCode from 'qrcode';
import type {
  FormField,
  LandingHero,
  LandingSection,
  LandingTheme,
} from '../src/types.ts';

const dbPath = path.resolve(process.cwd(), process.env.DATABASE_PATH || 'data/eventstage.db');
fs.mkdirSync(path.dirname(dbPath), {recursive: true});

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    logo_url TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    event_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('offline', 'online', 'hybrid')),
    venue TEXT NOT NULL,
    online_link TEXT NOT NULL DEFAULT '',
    organizer_name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    banner_url TEXT NOT NULL DEFAULT '',
    logo_url TEXT NOT NULL DEFAULT '',
    gallery_urls_json TEXT NOT NULL DEFAULT '[]',
    promo_video_url TEXT NOT NULL DEFAULT '',
    max_capacity INTEGER NOT NULL DEFAULT 200,
    registration_start TEXT NOT NULL,
    registration_end TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed', 'cancelled', 'takedown')),
    takedown_reason TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS landing_pages (
    event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    template_id TEXT NOT NULL DEFAULT 'editorial-summit',
    theme_json TEXT NOT NULL,
    hero_json TEXT NOT NULL,
    sections_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS form_fields (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    field_key TEXT NOT NULL,
    field_type TEXT NOT NULL CHECK (field_type IN ('short_text', 'long_text', 'email', 'phone', 'number', 'dropdown', 'radio', 'checkbox', 'date', 'file')),
    placeholder TEXT NOT NULL DEFAULT '',
    required INTEGER NOT NULL DEFAULT 0,
    options_json TEXT NOT NULL DEFAULT '[]',
    validation_json TEXT NOT NULL DEFAULT '{}',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS ticket_categories (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL,
    registered_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS registrations (
    id TEXT PRIMARY KEY,
    registration_code TEXT NOT NULL UNIQUE,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    ticket_category_id TEXT NOT NULL REFERENCES ticket_categories(id),
    participant_name TEXT NOT NULL,
    participant_email TEXT NOT NULL,
    participant_phone TEXT NOT NULL,
    responses_json TEXT NOT NULL,
    qr_data_url TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS email_logs (
    id TEXT PRIMARY KEY,
    registration_id TEXT REFERENCES registrations(id) ON DELETE SET NULL,
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body_html TEXT NOT NULL,
    delivery_mode TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_events_org ON events(organization_id);
  CREATE INDEX IF NOT EXISTS idx_events_slug ON events(slug);
  CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id);
  CREATE INDEX IF NOT EXISTS idx_form_fields_event ON form_fields(event_id);
  CREATE INDEX IF NOT EXISTS idx_tickets_event ON ticket_categories(event_id);
`);

export function createDefaultTheme(): LandingTheme {
  return {
    primaryColor: '#0F172A',
    accentColor: '#1E40AF',
    backgroundColor: '#F8F9FB',
    textColor: '#0F172A',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'DM Sans',
    buttonStyle: 'rounded',
  };
}

export function createDefaultHero(name: string, description: string): LandingHero {
  return {
    headline: name,
    subheadline: description.slice(0, 180),
    ctaText: 'Reserve Free Pass',
    highlights: [
      'Hands-on workshops with industry engineers',
      'Live product architecture reviews & Q&A',
      'Free verified QR pass with instant confirmation',
    ],
  };
}

export function createDefaultSections(params: {
  description: string;
  venue: string;
  organizerName: string;
  contactEmail: string;
  contactPhone: string;
}): LandingSection[] {
  return [
    {
      id: 'sec_about',
      type: 'about',
      title: 'About the Event',
      visible: true,
      data: {
        body: params.description,
      },
    },
    {
      id: 'sec_schedule',
      type: 'schedule',
      title: 'Event Schedule',
      visible: true,
      data: {
        items: [
          {
            id: 'sch_1',
            time: '09:30 AM – 10:15 AM',
            title: 'Registration & Morning Coffee',
            speaker: 'Check-in Desk',
            track: 'Main Atrium',
          },
          {
            id: 'sch_2',
            time: '10:30 AM – 11:30 AM',
            title: 'Opening Keynote: Practical Systems Architecture',
            speaker: 'Dr. Maya Rao',
            track: 'Auditorium A',
          },
        ],
      },
    },
    {
      id: 'sec_speakers',
      type: 'speakers',
      title: 'Speakers & Guests',
      visible: true,
      data: {
        speakers: [
          {
            id: 'spk_1',
            name: 'Maya Rao',
            role: 'VP of Platform Engineering',
            organization: 'Addon Cloud Systems',
            bio: 'Leads distributed infrastructure teams building high-throughput SaaS products.',
            photoUrl: '/src/assets/images/speaker_portrait_maya_1796748981619.jpg',
          },
        ],
      },
    },
    {
      id: 'sec_sponsors',
      type: 'sponsors',
      title: 'Sponsors & Partners',
      visible: true,
      data: {
        sponsors: [
          {
            id: 'spn_1',
            name: 'Addon Shareware Pvt. Ltd.',
            tier: 'Presenting Partner',
            website: 'https://example.com',
          },
        ],
      },
    },
    {
      id: 'sec_venue',
      type: 'venue',
      title: 'Venue Details',
      visible: true,
      data: {
        address: params.venue,
        directions: 'Doors open 30 minutes prior to the opening session. Carry your QR pass on mobile.',
        mapUrl: '',
      },
    },
    {
      id: 'sec_faqs',
      type: 'faqs',
      title: 'Frequently Asked Questions',
      visible: true,
      data: {
        faqs: [
          {
            id: 'faq_1',
            question: 'Is there a registration fee to attend?',
            answer: 'No. All ticket categories for this event are completely free while seats last.',
          },
          {
            id: 'faq_2',
            question: 'How do I receive my entry pass?',
            answer: 'Immediately after submitting the form, you will receive a unique registration ID and downloadable QR ticket.',
          },
        ],
      },
    },
    {
      id: 'sec_contact',
      type: 'contact',
      title: 'Contact Information',
      visible: true,
      data: {
        email: params.contactEmail,
        phone: params.contactPhone,
        hours: 'Mon–Sat, 9:00 AM – 6:00 PM IST',
      },
    },
  ];
}

export function createDefaultFormFields(eventId: string): Omit<FormField, 'id'>[] {
  return [
    {
      eventId,
      label: 'Full Name',
      fieldKey: 'full_name',
      fieldType: 'short_text',
      placeholder: 'Enter your full name',
      required: true,
      options: [],
      validation: {minLength: 2, maxLength: 100},
      sortOrder: 0,
    },
    {
      eventId,
      label: 'Email Address',
      fieldKey: 'email',
      fieldType: 'email',
      placeholder: 'you@example.com',
      required: true,
      options: [],
      validation: {},
      sortOrder: 1,
    },
    {
      eventId,
      label: 'Phone Number',
      fieldKey: 'phone',
      fieldType: 'phone',
      placeholder: '+91 98765 43210',
      required: true,
      options: [],
      validation: {},
      sortOrder: 2,
    },
    {
      eventId,
      label: 'College / Company',
      fieldKey: 'organization_or_college',
      fieldType: 'short_text',
      placeholder: 'Your university or workplace',
      required: false,
      options: [],
      validation: {},
      sortOrder: 3,
    },
    {
      eventId,
      label: 'Role / Track Interest',
      fieldKey: 'track_interest',
      fieldType: 'dropdown',
      placeholder: 'Select a track',
      required: false,
      options: ['Full-Stack Engineering', 'Product Design', 'Cloud & DevOps', 'Student / Fresher'],
      validation: {},
      sortOrder: 4,
    },
  ];
}

export async function seedDatabase(): Promise<void> {
  const existingOrgCount = (db.prepare('SELECT COUNT(*) as count FROM organizations').get() as {count: number}).count;
  const now = new Date().toISOString();
  const orgId = 'org_demo_addon';

  if (existingOrgCount === 0) {
    const passwordHash = bcrypt.hashSync('DemoOrg@2026', 10);

    db.prepare(
      `INSERT INTO organizations (id, name, email, phone, password_hash, logo_url, description, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(
      orgId,
      'Addon Tech Community',
      'demo@addonevents.org',
      '+91 98201 44510',
      passwordHash,
      '/src/assets/images/speaker_portrait_maya_1796748981619.jpg',
      'Developer workshops, annual engineering summits, and campus hackathons hosted by Addon Tech Community.',
      now
    );

    // Event 1: Published Upcoming Flagship TechFest
    const event1Id = 'evt_techfest_2027';
    db.prepare(
      `INSERT INTO events (
        id, organization_id, slug, name, description, category,
        event_date, start_time, end_time, mode, venue, online_link,
        organizer_name, contact_email, contact_phone,
        banner_url, logo_url, gallery_urls_json, promo_video_url,
        max_capacity, registration_start, registration_end, status, takedown_reason,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`
    ).run(
      event1Id,
      orgId,
      'techfest-2027',
      'TechFest Engineering Summit 2027',
      'A full-day technical summit bringing together software engineers, product builders, and computer science graduates for live architecture teardowns, coding labs, and career mentorship.',
      'Tech',
      '2027-02-14',
      '09:30',
      '17:30',
      'hybrid',
      'Global Convention Center, Delhi',
      'https://meet.example.com/techfest-2027',
      'Addon Tech Community',
      'events@addonevents.org',
      '+91 98201 44510',
      '/src/assets/images/hero_conference_blue_1796800950530.jpg',
      '/src/assets/images/event_techfest_banner_1796748980893.jpg',
      JSON.stringify([
        '/src/assets/images/event_techfest_banner_1796748980893.jpg',
        '/src/assets/images/event_design_summit_banner_1796748981362.jpg',
      ]),
      'https://www.youtube.com/watch?v=FZ-3BjbfNlI',
      250,
      '2026-11-01T00:00',
      '2027-02-13T23:59',
      'published',
      now,
      now
    );

    const evt1Sections: LandingSection[] = [
      {
        id: 'sec_about',
        type: 'about',
        title: 'About the Event',
        visible: true,
        data: {
          body: 'TechFest Engineering Summit 2027 focuses on production software craftsmanship—covering relational data modeling, authentication security, resilient APIs, and modern frontend architecture without fluff.',
        },
      },
      {
        id: 'sec_schedule',
        type: 'schedule',
        title: 'Event Schedule',
        visible: true,
        data: {
          items: [
            {id: 's1', time: '09:30 AM – 10:15 AM', title: 'Badge Check-in & Networking Breakfast', speaker: 'Registration Desk', track: 'Main Atrium'},
            {id: 's2', time: '10:15 AM – 11:15 AM', title: 'Designing Multi-Tenant SaaS Backends Safely', speaker: 'Maya Rao', track: 'Keynote Stage'},
            {id: 's3', time: '11:30 AM – 01:00 PM', title: 'Live Code Clinic: Schema & Query Performance', speaker: 'Arjun Deshmukh', track: 'Workshop Hall B'},
            {id: 's4', time: '02:00 PM – 04:00 PM', title: 'Fresher Portfolio & Live System Walkthroughs', speaker: 'Engineering Panel', track: 'Keynote Stage'},
          ],
        },
      },
      {
        id: 'sec_speakers',
        type: 'speakers',
        title: 'Speakers & Guests',
        visible: true,
        data: {
          speakers: [
            {
              id: 'sp1',
              name: 'Maya Rao',
              role: 'VP of Platform Engineering',
              organization: 'Addon Cloud Systems',
              bio: '14 years architecting high-volume developer platforms and access-control engines.',
              photoUrl: '/src/assets/images/speaker_portrait_maya_1796748981619.jpg',
            },
            {
              id: 'sp2',
              name: 'Arjun Deshmukh',
              role: 'Principal Systems Architect',
              organization: 'Gridline Labs',
              bio: 'Specializes in database internals, TypeScript full-stack tooling, and observability.',
              photoUrl: '/src/assets/images/speaker_portrait_arjun_1796748981928.jpg',
            },
          ],
        },
      },
      {
        id: 'sec_sponsors',
        type: 'sponsors',
        title: 'Sponsors & Partners',
        visible: true,
        data: {
          sponsors: [
            {id: 'sn1', name: 'Addon Shareware Private Limited', tier: 'Title Sponsor', website: 'https://example.com'},
            {id: 'sn2', name: 'CloudScale Open Source', tier: 'Community Partner', website: 'https://example.com'},
          ],
        },
      },
      {
        id: 'sec_venue',
        type: 'venue',
        title: 'Venue Details',
        visible: true,
        data: {
          address: 'Global Convention Center, Sector 4, New Delhi',
          directions: 'Metro access via Convention Express Line (4 min walk). Stream link shared 24 hours prior for online pass holders.',
          mapUrl: 'https://maps.google.com/?q=New+Delhi',
        },
      },
      {
        id: 'sec_faqs',
        type: 'faqs',
        title: 'Frequently Asked Questions',
        visible: true,
        data: {
          faqs: [
            {id: 'f1', question: 'Are all passes free?', answer: 'Yes, Student, General, and VIP passes are 100% free upon registration.'},
            {id: 'f2', question: 'Do I need to bring a laptop?', answer: 'Recommended for the afternoon workshop labs, though optional for keynote sessions.'},
          ],
        },
      },
      {
        id: 'sec_contact',
        type: 'contact',
        title: 'Contact Information',
        visible: true,
        data: {
          email: 'events@addonevents.org',
          phone: '+91 98201 44510',
          hours: 'Mon–Sat, 9:30 AM – 6:30 PM IST',
        },
      },
    ];

    db.prepare(
      `INSERT INTO landing_pages (event_id, template_id, theme_json, hero_json, sections_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      event1Id,
      'editorial-summit',
      JSON.stringify(createDefaultTheme()),
      JSON.stringify({
        headline: 'TechFest Engineering Summit 2027',
        subheadline: 'One full day of practical backend architecture, live frontend engineering clinics, and peer code reviews.',
        ctaText: 'Claim Free Pass',
        highlights: [
          '4 deep-dive technical sessions with zero sales pitches',
          'Dedicated Student & Fresher portfolio feedback booths',
          'Instant QR pass & downloadable schedule',
        ],
      }),
      JSON.stringify(evt1Sections),
      now
    );

    const evt1Fields = [
      {label: 'Full Name', key: 'full_name', type: 'short_text', placeholder: 'Aarav Sharma', req: 1, opts: [], val: {minLength: 2, maxLength: 80}},
      {label: 'Email Address', key: 'email', type: 'email', placeholder: 'aarav@college.edu', req: 1, opts: [], val: {}},
      {label: 'Phone Number', key: 'phone', type: 'phone', placeholder: '+91 98765 43210', req: 1, opts: [], val: {}},
      {label: 'College / University or Company', key: 'institution', type: 'short_text', placeholder: 'RV College of Engineering', req: 1, opts: [], val: {}},
      {label: 'Current Role', key: 'role_level', type: 'radio', placeholder: '', req: 1, opts: ['Student / Fresher', 'Software Engineer (1–3 yrs)', 'Senior / Lead'], val: {}},
      {label: 'Session Tracks of Interest', key: 'tracks', type: 'checkbox', placeholder: '', req: 0, opts: ['Backend & Databases', 'Frontend Systems', 'Security & Auth'], val: {}},
      {label: 'Portfolio or GitHub Link', key: 'portfolio_note', type: 'short_text', placeholder: 'https://github.com/username', req: 0, opts: [], val: {}},
    ];
    const insertFieldStmt = db.prepare(
      `INSERT INTO form_fields (id, event_id, label, field_key, field_type, placeholder, required, options_json, validation_json, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    evt1Fields.forEach((f, idx) => {
      insertFieldStmt.run(
        `fld_evt1_${idx + 1}`,
        event1Id,
        f.label,
        f.key,
        f.type,
        f.placeholder,
        f.req,
        JSON.stringify(f.opts),
        JSON.stringify(f.val),
        idx
      );
    });

    db.prepare(
      `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('tkt_evt1_general', event1Id, 'General Pass', 'Full access to keynotes, engineering clinics, and lunch.', 120, 2, 0);
    db.prepare(
      `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('tkt_evt1_student', event1Id, 'Student Pass', 'Complimentary pass for university students and 2026/2027 freshers.', 100, 1, 1);
    db.prepare(
      `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('tkt_evt1_vip', event1Id, 'Speaker & Mentor Lounge', 'Includes access to the speaker Q&A roundtable.', 30, 0, 2);

    const sampleRegs = [
      {
        id: 'reg_seed_1',
        code: 'EVT-2027-4A91BC',
        ticketId: 'tkt_evt1_general',
        name: 'Neha Kulkarni',
        email: 'neha.kulkarni@example.com',
        phone: '+91 98450 11223',
        responses: {
          full_name: 'Neha Kulkarni',
          email: 'neha.kulkarni@example.com',
          phone: '+91 98450 11223',
          institution: 'FinStack Technologies',
          role_level: 'Software Engineer (1–3 yrs)',
          tracks: ['Backend & Databases', 'Security & Auth'],
          portfolio_note: 'https://github.com/nehak',
        },
        createdAt: '2026-12-05T10:15:00.000Z',
      },
      {
        id: 'reg_seed_2',
        code: 'EVT-2027-7D28EF',
        ticketId: 'tkt_evt1_student',
        name: 'Rohan Verma',
        email: 'rohan.verma@example.edu',
        phone: '+91 97110 55432',
        responses: {
          full_name: 'Rohan Verma',
          email: 'rohan.verma@example.edu',
          phone: '+91 97110 55432',
          institution: 'BMS Institute of Technology',
          role_level: 'Student / Fresher',
          tracks: ['Frontend Systems', 'Backend & Databases'],
          portfolio_note: 'https://github.com/rohanv',
        },
        createdAt: '2026-12-06T14:40:00.000Z',
      },
      {
        id: 'reg_seed_3',
        code: 'EVT-2027-9C52DA',
        ticketId: 'tkt_evt1_general',
        name: 'Priya Nair',
        email: 'priya.nair@example.com',
        phone: '+91 99002 77889',
        responses: {
          full_name: 'Priya Nair',
          email: 'priya.nair@example.com',
          phone: '+91 99002 77889',
          institution: 'Kiteworks Studio',
          role_level: 'Senior / Lead',
          tracks: ['Security & Auth'],
          portfolio_note: '',
        },
        createdAt: '2026-12-07T16:20:00.000Z',
      },
    ];

    for (const r of sampleRegs) {
      const qrPayload = JSON.stringify({registrationCode: r.code, eventSlug: 'techfest-2027', name: r.name});
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {width: 240, margin: 1});
      db.prepare(
        `INSERT INTO registrations (
          id, registration_code, event_id, ticket_category_id,
          participant_name, participant_email, participant_phone,
          responses_json, qr_data_url, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        r.id,
        r.code,
        event1Id,
        r.ticketId,
        r.name,
        r.email,
        r.phone,
        JSON.stringify(r.responses),
        qrDataUrl,
        r.createdAt
      );
    }

    // Event 2: Published Upcoming Design & Product Symposium
    const event2Id = 'evt_design_symposium_2027';
    db.prepare(
      `INSERT INTO events (
        id, organization_id, slug, name, description, category,
        event_date, start_time, end_time, mode, venue, online_link,
        organizer_name, contact_email, contact_phone,
        banner_url, logo_url, gallery_urls_json, promo_video_url,
        max_capacity, registration_start, registration_end, status, takedown_reason,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`
    ).run(
      event2Id,
      orgId,
      'product-design-symposium-2027',
      'Product & Design Symposium',
      'Explore the future of design systems, product strategy, and accessible interfaces.',
      'Design',
      '2027-03-20',
      '10:00',
      '16:00',
      'offline',
      'India Expo Centre, Delhi',
      '',
      'Addon Tech Community',
      'design@addonevents.org',
      '+91 98201 44510',
      '/src/assets/images/event_design_summit_banner_1796748981362.jpg',
      '/src/assets/images/event_design_summit_banner_1796748981362.jpg',
      '[]',
      '',
      120,
      '2026-11-15T00:00',
      '2027-03-19T23:59',
      'published',
      now,
      now
    );

    db.prepare(
      `INSERT INTO landing_pages (event_id, template_id, theme_json, hero_json, sections_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      event2Id,
      'minimal-spotlight',
      JSON.stringify({
        primaryColor: '#18181B',
        accentColor: '#2563EB',
        backgroundColor: '#FAFAFA',
        textColor: '#18181B',
        headingFont: 'Fraunces',
        bodyFont: 'DM Sans',
        buttonStyle: 'rounded',
      }),
      JSON.stringify(
        createDefaultHero(
          'Product & Design Symposium',
          'A focused afternoon exploring editorial layout discipline, accessible contrast, and cross-functional handoff.'
        )
      ),
      JSON.stringify(
        createDefaultSections({
          description:
            'Curated talks from principal product designers and frontend engineers on building maintainable component libraries and crisp web interfaces.',
          venue: 'India Expo Centre, Greater Noida / Delhi NCR',
          organizerName: 'Addon Tech Community',
          contactEmail: 'design@addonevents.org',
          contactPhone: '+91 98201 44510',
        })
      ),
      now
    );

    createDefaultFormFields(event2Id).forEach((f, idx) => {
      insertFieldStmt.run(
        `fld_evt2_${idx + 1}`,
        event2Id,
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
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('tkt_evt2_attendee', event2Id, 'Symposium Pass', 'Complimentary admission to all design talks.', 120, 0, 0);

    // Event 3: Past Event
    const event3Id = 'evt_campus_bootcamp_2026';
    db.prepare(
      `INSERT INTO events (
        id, organization_id, slug, name, description, category,
        event_date, start_time, end_time, mode, venue, online_link,
        organizer_name, contact_email, contact_phone,
        banner_url, logo_url, gallery_urls_json, promo_video_url,
        max_capacity, registration_start, registration_end, status, takedown_reason,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`
    ).run(
      event3Id,
      orgId,
      'campus-web-bootcamp-2026',
      'Campus Full-Stack Bootcamp 2026',
      'Hands-on SQL modeling and REST API workshop for final-year engineering students.',
      'Education',
      '2026-10-12',
      '10:00',
      '15:00',
      'online',
      'Live Virtual Classroom',
      'https://meet.example.com/bootcamp-2026',
      'Addon Tech Community',
      'events@addonevents.org',
      '+91 98201 44510',
      '/src/assets/images/event_ai_education_1796800952863.jpg',
      '',
      '[]',
      '',
      100,
      '2026-09-01T00:00',
      '2026-10-11T23:59',
      'closed',
      now,
      now
    );

    db.prepare(
      `INSERT INTO landing_pages (event_id, template_id, theme_json, hero_json, sections_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      event3Id,
      'modern-grid',
      JSON.stringify(createDefaultTheme()),
      JSON.stringify(createDefaultHero('Campus Full-Stack Bootcamp 2026', 'Hands-on SQL modeling and REST API workshop.')),
      JSON.stringify(
        createDefaultSections({
          description: 'Hands-on SQL modeling and REST API workshop for final-year engineering students.',
          venue: 'Live Virtual Classroom',
          organizerName: 'Addon Tech Community',
          contactEmail: 'events@addonevents.org',
          contactPhone: '+91 98201 44510',
        })
      ),
      now
    );

    db.prepare(
      `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run('tkt_evt3_free', event3Id, 'Student Seat', 'Online workshop seat.', 100, 1, 0);

    const pastQr = await QRCode.toDataURL(
      JSON.stringify({registrationCode: 'EVT-2026-1B34AA', eventSlug: 'campus-web-bootcamp-2026'}),
      {width: 240, margin: 1}
    );
    db.prepare(
      `INSERT INTO registrations (
        id, registration_code, event_id, ticket_category_id,
        participant_name, participant_email, participant_phone,
        responses_json, qr_data_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      'EVT-2026-1B34AA',
      event3Id,
      'tkt_evt3_free',
      'Siddharth Joshi',
      'siddharth.j@example.edu',
      '+91 98111 22334',
      JSON.stringify({full_name: 'Siddharth Joshi', email: 'siddharth.j@example.edu'}),
      pastQr,
      '2026-10-08T11:10:00.000Z'
    );
  }

  // Idempotent migration/seeding for additional showcase events & crisp image banners on org_demo_addon
  const demoOrgExists = db.prepare('SELECT id FROM organizations WHERE id = ?').get(orgId);
  if (!demoOrgExists) return;

  // Keep existing seeded showcase events aligned with crisp category tags & new images
  db.prepare(
    `UPDATE events SET category = 'Tech', banner_url = ?, venue = 'Global Convention Center, Delhi'
     WHERE id = 'evt_techfest_2027' AND category = 'Technology & Engineering'`
  ).run('/src/assets/images/hero_conference_blue_1796800950530.jpg');
  db.prepare(
    `UPDATE events SET promo_video_url = ? WHERE id = 'evt_techfest_2027' AND (promo_video_url IS NULL OR promo_video_url = '')`
  ).run('https://www.youtube.com/watch?v=FZ-3BjbfNlI');
  db.prepare(
    `UPDATE events SET category = 'Design' WHERE id = 'evt_design_symposium_2027' AND category = 'Design & Product'`
  ).run();
  db.prepare(
    `UPDATE events SET banner_url = ? WHERE id = 'evt_campus_bootcamp_2026' AND banner_url = ?`
  ).run(
    '/src/assets/images/event_ai_education_1796800952863.jpg',
    '/src/assets/images/hero_platform_showcase_1796748980696.jpg'
  );

  const insertEventStmt = db.prepare(
    `INSERT INTO events (
      id, organization_id, slug, name, description, category,
      event_date, start_time, end_time, mode, venue, online_link,
      organizer_name, contact_email, contact_phone,
      banner_url, logo_url, gallery_urls_json, promo_video_url,
      max_capacity, registration_start, registration_end, status, takedown_reason,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)`
  );
  const insertLandingStmt = db.prepare(
    `INSERT INTO landing_pages (event_id, template_id, theme_json, hero_json, sections_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertFieldStmt2 = db.prepare(
    `INSERT INTO form_fields (id, event_id, label, field_key, field_type, placeholder, required, options_json, validation_json, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertTicketStmt = db.prepare(
    `INSERT INTO ticket_categories (id, event_id, name, description, quantity, registered_count, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertRegStmt = db.prepare(
    `INSERT INTO registrations (
      id, registration_code, event_id, ticket_category_id,
      participant_name, participant_email, participant_phone,
      responses_json, qr_data_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const extraEvents = [
    {
      id: 'evt_business_growth_2027',
      slug: 'business-growth-summit-2027',
      name: 'Business Growth Summit',
      description: 'Strategies to scale your SaaS product, build sustainable B2B revenue pipelines, and lead high-velocity teams.',
      category: 'Business',
      eventDate: '2027-04-10',
      startTime: '09:00',
      endTime: '17:00',
      mode: 'hybrid',
      venue: 'Ramada Plaza, Noida',
      onlineLink: 'https://meet.example.com/business-growth-2027',
      contactEmail: 'summit@addonevents.org',
      bannerUrl: '/src/assets/images/event_business_summit_1796800952098.jpg',
      maxCapacity: 450,
      regEnd: '2027-04-09T23:59',
      templateId: 'editorial-summit',
      ticketId: 'tkt_biz_founder',
      ticketName: 'Founder & Leader Pass',
      sampleReg: {
        id: 'reg_seed_biz_1',
        code: 'EVT-2027-BIZ801',
        name: 'Ananya Sharma',
        email: 'ananya.sharma@example.com',
        phone: '+91 98220 33114',
        createdAt: '2026-12-08T08:30:00.000Z',
      },
    },
    {
      id: 'evt_ai_education_2027',
      slug: 'ai-cloud-workshop-2027',
      name: 'AI & Cloud Developer Workshop',
      description: 'Hands-on developer labs covering modern LLM tool use, full-stack TypeScript architectures, and SQL performance.',
      category: 'Education',
      eventDate: '2027-05-08',
      startTime: '10:00',
      endTime: '16:30',
      mode: 'offline',
      venue: 'Innovation Campus Hall, Hyderabad',
      onlineLink: '',
      contactEmail: 'learn@addonevents.org',
      bannerUrl: '/src/assets/images/event_ai_education_1796800952863.jpg',
      maxCapacity: 180,
      regEnd: '2027-05-07T23:59',
      templateId: 'modern-grid',
      ticketId: 'tkt_edu_dev',
      ticketName: 'Developer Lab Pass',
      sampleReg: {
        id: 'reg_seed_edu_1',
        code: 'EVT-2027-EDU402',
        name: 'Vivek Dhawan',
        email: 'vivek@tech.in',
        phone: '+91 98180 77612',
        createdAt: '2026-12-08T11:20:00.000Z',
      },
    },
    {
      id: 'evt_healthtech_2027',
      slug: 'healthtech-wellness-forum-2027',
      name: 'HealthTech & Design Wellness Forum',
      description: 'Connecting digital health founders, clinical UX designers, and wearable builders around patient-first experiences.',
      category: 'Health',
      eventDate: '2027-06-12',
      startTime: '09:30',
      endTime: '16:00',
      mode: 'hybrid',
      venue: 'BKC Pavilion Centre, Mumbai',
      onlineLink: 'https://meet.example.com/healthtech-2027',
      contactEmail: 'health@addonevents.org',
      bannerUrl: '/src/assets/images/event_health_wellness_1796800952772.jpg',
      maxCapacity: 220,
      regEnd: '2027-06-11T23:59',
      templateId: 'minimal-spotlight',
      ticketId: 'tkt_hlth_general',
      ticketName: 'Forum Pass',
      sampleReg: {
        id: 'reg_seed_hlth_1',
        code: 'EVT-2027-HLT519',
        name: 'Meera Iyer',
        email: 'meera.iyer@carelabs.in',
        phone: '+91 99201 66401',
        createdAt: '2026-12-08T15:05:00.000Z',
      },
    },
    {
      id: 'evt_indie_showcase_2027',
      slug: 'indie-creators-live-2027',
      name: 'Indie Creators & Media Showcase',
      description: 'Live stage demos, interactive storytelling showcases, and evening community meetup for digital creators and developers.',
      category: 'Entertainment',
      eventDate: '2027-07-18',
      startTime: '14:00',
      endTime: '20:30',
      mode: 'offline',
      venue: 'Grand Auditorium, Pune',
      onlineLink: '',
      contactEmail: 'live@addonevents.org',
      bannerUrl: '/src/assets/images/event_techfest_banner_1796748980893.jpg',
      maxCapacity: 320,
      regEnd: '2027-07-17T23:59',
      templateId: 'editorial-summit',
      ticketId: 'tkt_ent_pass',
      ticketName: 'Showcase Entry Pass',
      sampleReg: {
        id: 'reg_seed_ent_1',
        code: 'EVT-2027-ENT904',
        name: 'Kabir Malhotra',
        email: 'kabir.m@studio.co',
        phone: '+91 98990 12456',
        createdAt: '2026-12-08T18:45:00.000Z',
      },
    },
  ];

  for (const item of extraEvents) {
    const exists = db.prepare('SELECT id FROM events WHERE id = ?').get(item.id);
    if (exists) continue;

    insertEventStmt.run(
      item.id,
      orgId,
      item.slug,
      item.name,
      item.description,
      item.category,
      item.eventDate,
      item.startTime,
      item.endTime,
      item.mode,
      item.venue,
      item.onlineLink,
      'Addon Tech Community',
      item.contactEmail,
      '+91 98201 44510',
      item.bannerUrl,
      item.bannerUrl,
      JSON.stringify([item.bannerUrl]),
      '',
      item.maxCapacity,
      '2026-11-20T00:00',
      item.regEnd,
      'published',
      now,
      now
    );

    insertLandingStmt.run(
      item.id,
      item.templateId,
      JSON.stringify(createDefaultTheme()),
      JSON.stringify(createDefaultHero(item.name, item.description)),
      JSON.stringify(
        createDefaultSections({
          description: item.description,
          venue: item.venue,
          organizerName: 'Addon Tech Community',
          contactEmail: item.contactEmail,
          contactPhone: '+91 98201 44510',
        })
      ),
      now
    );

    createDefaultFormFields(item.id).forEach((f, idx) => {
      insertFieldStmt2.run(
        `fld_${item.id}_${idx + 1}`,
        item.id,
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

    insertTicketStmt.run(item.ticketId, item.id, item.ticketName, 'Complimentary admission pass.', item.maxCapacity, 1, 0);

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({registrationCode: item.sampleReg.code, eventSlug: item.slug, name: item.sampleReg.name}),
      {width: 240, margin: 1}
    );
    insertRegStmt.run(
      item.sampleReg.id,
      item.sampleReg.code,
      item.id,
      item.ticketId,
      item.sampleReg.name,
      item.sampleReg.email,
      item.sampleReg.phone,
      JSON.stringify({
        full_name: item.sampleReg.name,
        email: item.sampleReg.email,
        phone: item.sampleReg.phone,
      }),
      qrDataUrl,
      item.sampleReg.createdAt
    );
  }
}
