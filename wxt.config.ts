import { defineConfig } from 'wxt';
import preact from '@preact/preset-vite';

export default defineConfig({
  vite: () => ({ plugins: [preact()] }),
  manifest: {
    name: 'UsrHelper',
    description:
      'Deployment feedback made easy: annotated screenshots and screencasts with voice and camera, saved locally. No accounts, no cloud.',
    commands: {
      'capture-visible': { description: 'Capture visible area / Zrzut widocznego obszaru' },
      'capture-region': { description: 'Capture selected region / Zrzut zaznaczenia' },
    },
    permissions: ['activeTab', 'tabs', 'downloads', 'storage', 'scripting'],
    host_permissions: ['<all_urls>'],
    // The live camera bubble is an extension iframe injected into the recorded page.
    web_accessible_resources: [
      { resources: ['camera.html'], matches: ['<all_urls>'], use_dynamic_url: true },
    ],
    // The settings page is a full-width view; the embedded chrome://extensions
    // modal is cramped and failed to open at all for some users.
    options_ui: { page: 'options.html', open_in_tab: true },
  },
});
