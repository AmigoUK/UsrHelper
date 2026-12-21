import { expect, it } from 'vitest';
import { projectPrivacy, reviewed } from '../lib/reportContext';
import { buildProfileFile } from '../lib/profileFile';
import { defaultProfile } from '../lib/storage';
import { readReport } from '../lib/reader';

it('keeps exclusions across projects and never exports personal choices', () => {
  const project = defaultProfile();
  project.privacy = ['reporter', 'clicks', 'details'];
  const a = projectPrivacy(project.privacy);
  const b = projectPrivacy(['page', 'errors'], a.omit, a.omitDetails);
  expect(a.omit.page).toBeUndefined();
  expect(b.omitDetails).toBe(true);
  expect(b.omit).toEqual({ reporter: true, clicks: true, errors: true, page: true });
  expect(buildProfileFile(project).profile).not.toHaveProperty('privacy');
  expect(projectPrivacy()).toEqual({ omit: {}, omitDetails: false });
  const meta = readReport(JSON.stringify({ kind: 'screenshot', files: ['x.png'], extensionVersion: '0.42.0',
    description: '', pageTitle: 'secret', pageUrl: 'secret', reporter: { customerNo: 'secret' } }));
  expect(JSON.stringify(reviewed(meta,b.omit))).not.toContain('secret');
});
