import type { AnnotationStyle } from './annotations/style';

export type ReportKind = 'screenshot' | 'screencast';

export interface ProjectProfile {
  questions?: string[];
  limits?: import('./limits').Limits;
  privacy?: import('./reportContext').PrivacyKey[];
  reportFields?: import('./reportFields').Field[];
  annotationStyle?: AnnotationStyle;
  /** Overrides the general customer number for reports from this project. */
  customerNo?: string;
  id: string;
  name: string;
  /** Recipient email addresses. */
  emailTo: string[];
  /** Carbon-copy email addresses. */
  emailCc: string[];
  /**
   * Domains of the application under test. The MAIN-world `console.error`
   * wrapper is installed only here — everywhere else the extension stays out of
   * the page's call stack. Empty means it is never installed.
   */
  domains: string[];
  /** Prefix prepended to the mailto subject, e.g. "[Project X]". */
  subjectPrefix: string;
  /** Subfolder under Downloads/ where files are saved. */
  subfolder: string;
  /** Template pre-filled into the description field. */
  descriptionTemplate: string;
  /** Length of a single screencast clip, in minutes. */
  clipMinutes: number;
  /** Maximum total recording length, in minutes. */
  maxMinutes: number;
}

export interface ReporterInfo {
  customerNo: string;
  company: string;
  firstName: string;
  lastName: string;
  anyDesk: string;
}

export interface Settings {
  reporter: ReporterInfo;
  /** Default profile. Retain the original sync key for existing installations. */
  activeProfileId: string;
  profiles: ProjectProfile[];
  showCameraBubble: boolean;
  showKeystrokes: boolean;
  showRipples: boolean;
  showTimestampOverlay: boolean;
  stampTimestampOnScreenshots: boolean;
  captureRetentionDays: 0 | 1 | 7 | 30;
  trackClickPath: boolean;
  captureConsoleErrors: boolean;
}

export interface ClickPathEntry {
  x: number;
  y: number;
  /** Page scroll offsets at click time. */
  scrollX: number;
  scrollY: number;
  button: 'left' | 'middle' | 'right';
  at: string; // ISO timestamp
}

export interface ConsoleErrorEntry {
  message: string;
  source?: string;
  at: string; // ISO timestamp
}

export interface NoteEntry {
  index: number;
  text: string;
}

export interface EnvironmentInfo {
  userAgent: string;
  /** Real OS and version from Client Hints, e.g. "macOS 15.3.0". */
  platform: string;
  /** CPU architecture, e.g. "arm64" — the UA string cannot express it. */
  architecture: string;
  /** Full browser version; the UA string is reduced to `<major>.0.0.0`. */
  browser: string;
  language: string;
  screenResolution: string;
  viewport: string;
  devicePixelRatio: number;
}

export interface Moment {
  clip: number;
  offsetMs: number;
  elapsedMs: number;
  label: string;
}

export interface ReportMetadata {
  fields?: import('./reportFields').Answers;
  moments?: Moment[];
  images?: { caption: string; source: 'capture' | 'import' }[];
  kind: ReportKind;
  reporter?: ReporterInfo;
  description: string;
  capturedAt: string; // ISO timestamp
  pageUrl: string;
  pageTitle: string;
  source?: 'import';
  environment?: EnvironmentInfo;
  consoleErrors: ConsoleErrorEntry[];
  /** Sticky notes placed on the screenshot, numbered as they appear on it. */
  notes: NoteEntry[];
  clickPath: ClickPathEntry[];
  files: string[];
  extensionVersion: string;
}

export interface HistoryEntry {
  ticket?: string;
  ticketLink?: import('./desk').TicketLink;
  retest?: import('./retests').Retest;
  build?: string;
  recipientFingerprint?: string;
  profileId?: string;
  id: string;
  kind: ReportKind;
  createdAt: string; // ISO timestamp
  /** Paths relative to Downloads/, e.g. "UsrHelper/report.png". */
  files: string[];
  downloadIds: number[];
  thumbnailDataUrl?: string;
  description: string;
  pageUrl: string;
  pageTitle: string;
}
