import { isDomainAllowed } from './domainScope';
import type { ProjectProfile, ReporterInfo, Settings } from './types';

export function resolveProfile({ profiles, activeProfileId }: Settings, id?: string | null): ProjectProfile {
  return profiles.find(p => p.id === id) ?? profiles.find(p => p.id === activeProfileId) ?? profiles[0];
}

export function profileForUrl(settings: Settings, url: string | undefined): string {
  const page = url && URL.canParse(url) ? new URL(url) : null;
  if (page && ['http:', 'https:'].includes(page.protocol)) {
    const match = settings.profiles.find(p => isDomainAllowed(page.hostname, p.domains ?? []));
    if (match) return match.id;
  }
  return resolveProfile(settings).id;
}

export function reporterFor(reporter: ReporterInfo | undefined, profile: ProjectProfile): ReporterInfo | undefined {
  const customerNo = profile.customerNo?.trim();
  return reporter && customerNo ? { ...reporter, customerNo } : reporter;
}

export function consoleDomains(settings: Settings): string[] {
  return settings.profiles.flatMap(p => p.domains ?? []);
}
