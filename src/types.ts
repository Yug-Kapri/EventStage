export type EventMode = 'offline' | 'online' | 'hybrid';

export type EventStatus = 'draft' | 'published' | 'closed' | 'cancelled' | 'takedown';

export type LandingTemplateId = 'editorial-summit' | 'modern-grid' | 'minimal-spotlight';

export type LandingSectionType =
  | 'about'
  | 'schedule'
  | 'speakers'
  | 'sponsors'
  | 'venue'
  | 'faqs'
  | 'contact';

export interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  speaker: string;
  track: string;
}

export interface SpeakerItem {
  id: string;
  name: string;
  role: string;
  organization: string;
  bio: string;
  photoUrl: string;
}

export interface SponsorItem {
  id: string;
  name: string;
  tier: string;
  website: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface LandingSection {
  id: string;
  type: LandingSectionType;
  title: string;
  visible: boolean;
  data: {
    body?: string;
    highlights?: string[];
    items?: ScheduleItem[];
    speakers?: SpeakerItem[];
    sponsors?: SponsorItem[];
    address?: string;
    directions?: string;
    mapUrl?: string;
    faqs?: FaqItem[];
    email?: string;
    phone?: string;
    hours?: string;
  };
}

export interface LandingTheme {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  headingFont: 'Plus Jakarta Sans' | 'Fraunces' | 'DM Sans';
  bodyFont: 'DM Sans' | 'Plus Jakarta Sans';
  buttonStyle: 'sharp' | 'rounded';
}

export interface LandingHero {
  headline: string;
  subheadline: string;
  ctaText: string;
  highlights: string[];
}

export interface LandingPageConfig {
  eventId: string;
  templateId: LandingTemplateId;
  theme: LandingTheme;
  hero: LandingHero;
  sections: LandingSection[];
  updatedAt: string;
}

export type FormFieldType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'number'
  | 'dropdown'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'file';

export interface FieldValidationRules {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
}

export interface FormField {
  id: string;
  eventId: string;
  label: string;
  fieldKey: string;
  fieldType: FormFieldType;
  placeholder: string;
  required: boolean;
  options: string[];
  validation: FieldValidationRules;
  sortOrder: number;
}

export interface TicketCategory {
  id: string;
  eventId: string;
  name: string;
  description: string;
  quantity: number;
  registeredCount: number;
  sortOrder: number;
}

export interface Organization {
  id: string;
  name: string;
  email: string;
  phone: string;
  logoUrl: string;
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface EventRecord {
  id: string;
  organizationId: string;
  organizationName?: string;
  organizationLogo?: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  mode: EventMode;
  venue: string;
  onlineLink: string;
  organizerName: string;
  contactEmail: string;
  contactPhone: string;
  bannerUrl: string;
  logoUrl: string;
  galleryUrls: string[];
  promoVideoUrl: string;
  maxCapacity: number;
  registrationStart: string;
  registrationEnd: string;
  status: EventStatus;
  takedownReason?: string;
  createdAt: string;
  updatedAt: string;
  totalRegistrations?: number;
  remainingSeats?: number;
}

export interface RegistrationRecord {
  id: string;
  registrationCode: string;
  eventId: string;
  eventName?: string;
  eventSlug?: string;
  ticketCategoryId: string;
  ticketCategoryName: string;
  participantName: string;
  participantEmail: string;
  participantPhone: string;
  responses: Record<string, string | string[]>;
  qrDataUrl: string;
  createdAt: string;
}

export interface EmailLogRecord {
  id: string;
  registrationId: string | null;
  recipientEmail: string;
  subject: string;
  bodyHtml: string;
  deliveryMode: 'smtp' | 'sandbox';
  status: string;
  createdAt: string;
}

export interface AuthSession {
  role: 'org' | 'admin';
  id: string;
  email: string;
  name: string;
  organization?: Organization;
}
