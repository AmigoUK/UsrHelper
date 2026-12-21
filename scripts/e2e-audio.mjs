// A real shared tab plays 880 Hz. A synthetic microphone supplies 440 Hz.
// Verify decoded WebM audio, not just the presence of an audio track.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-audio-'));
let context;

function toneLevel(samples, frequency) {
  let peak = 0;
  // Use short blocks to tolerate drift and startup silence.
  for (let start = 0; start + 800 <= samples.length; start += 800) {
    let x = 0, y = 0;
    for (let i = 0; i < 800; i++) {
      const angle = 2 * Math.PI * frequency * i / 8000;
      x += samples[start + i] * Math.cos(angle);
      y += samples[start + i] * Math.sin(angle);
    }
    peak = Math.max(peak, Math.hypot(x, y) / 400);
  }
  return peak;
}

try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, downloadsPath: join(work, 'downloads'),
    args: [
      `--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
      '--auto-select-tab-capture-source-by-title=UsrHelper audio test',
      '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--disable-gpu',
    ],
  });
  context.setDefaultTimeout(20000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const ext = path => new URL(path, sw.url()).href;
  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html', body: '<title>UsrHelper audio test</title><h1>880 Hz</h1>',
  }));
  await site.goto('https://qa.invalid/audio');
  await site.evaluate(() => {
    const ctx = new AudioContext();
    const tone = ctx.createOscillator();
    tone.frequency.value = 880;
    const gain = ctx.createGain();
    gain.gain.value = 0.8;
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    window.tone = tone;
  });

  for (const mix of [false, true]) {
    const recorder = await context.newPage();
    await recorder.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext();
        const tone = ctx.createOscillator();
        tone.frequency.value = 440;
        const out = ctx.createMediaStreamDestination();
        const gain = ctx.createGain();
        gain.gain.value = 0.4;
        tone.connect(gain).connect(out);
        tone.start();
        window.tone = tone;
        window.mic = out.stream.getAudioTracks()[0];
        return out.stream;
      };
      const share = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getDisplayMedia = async opts => {
        if (window.noAudio) {
          window.rejected = document.createElement('canvas').captureStream();
          return window.rejected;
        }
        window.constraints = opts;
        window.display = await share(opts);
        return window.display;
      };
    });
    await recorder.goto(ext('recorder.html'));
    await recorder.getByRole('meter').waitFor();
    const tab = recorder.getByLabel('Include shared tab audio');
    assert(!await tab.isChecked());
    await tab.check();
    const start = recorder.getByText('Start recording', { exact: false });
    if (!mix) {
      await recorder.getByLabel('Use microphone').uncheck();
      assert(await recorder.evaluate(() => window.mic.readyState === 'ended'));
      await recorder.evaluate(() => { window.noAudio = true; });
      await start.click();
      await recorder.getByText('Choose a browser tab', { exact: false }).waitFor();
      assert(await recorder.evaluate(() => window.rejected.getTracks().every(t => t.readyState === 'ended')));
      await recorder.evaluate(() => { window.noAudio = false; });
      await recorder.locator('button').click();
      console.log('PASS Missing tab audio releases capture and offers retry');
    }
    await start.click();
    await site.bringToFront();
    await recorder.locator('button:has-text("Pause")').waitFor();
    assert(await recorder.evaluate(() => window.constraints.systemAudio === 'exclude' &&
      window.constraints.windowAudio === 'exclude' && window.display.getAudioTracks().length === 1));
    const label = mix ? 'Microphone and tab audio' : 'Tab audio only';
    await recorder.getByText(label, { exact: true }).waitFor();
    const popup = await context.newPage();
    await popup.goto(ext('popup.html'));
    await popup.getByText(label, { exact: true }).waitFor();
    const mute = popup.getByText('Mute microphone', { exact: true });
    if (mix) {
      await popup.waitForTimeout(1400);
      await mute.click();
      await recorder.getByText('Microphone muted by you. Tab audio on.').waitFor();
      assert.equal(await recorder.evaluate(() => window.mic.enabled), false);
      await popup.waitForTimeout(2000);
      await recorder.bringToFront();
      await recorder.getByText('Unmute microphone', { exact: true }).click();
      await popup.getByText(label, { exact: true }).waitFor();
      assert.equal(await recorder.evaluate(() => window.mic.enabled), true);
    } else assert.equal(await mute.count(), 0);
    await popup.close();
    await site.bringToFront();
    await site.waitForTimeout(2300);
    await recorder.bringToFront();
    if (mix) {
      await recorder.evaluate(() => {
        const track = window.display.getAudioTracks()[0];
        track.stop();
        track.dispatchEvent(new Event('ended'));
      });
      await recorder.getByText('Tab audio ended. Microphone only.').waitFor();
    }
    await recorder.locator('button:has-text("Stop")').click();
    await recorder.getByText('Recording saved', { exact: false }).waitFor();
    const path = await recorder.evaluate(async () => {
      const id = (await chrome.storage.local.get('unfinishedRecordings')).unfinishedRecordings[0].clips[0].downloadId;
      return (await chrome.downloads.search({ id }))[0].filename;
    });
    const tracks = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries',
      'stream=codec_type', '-of', 'csv=p=0', path], { encoding: 'utf8' }).trim();
    assert.equal(tracks, 'audio');
    const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-']);
    const samples = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
    if (mix) {
      const levels = [];
      for (let i = 0; i + 800 <= samples.length; i += 800) {
        const block = samples.subarray(i, i + 800);
        levels.push([toneLevel(block, 440), toneLevel(block, 880)]);
      }
      const first = levels.findIndex(([m]) => m > 0.05);
      const last = levels.findLastIndex(([m]) => m > 0.05);
      assert(first >= 0 && last > first);
      let consecutive = 0, best = 0;
      for (const [m, t] of levels.slice(first, last)) {
        consecutive = m < 0.01 && t > 0.025 ? consecutive + 1 : 0;
        best = Math.max(best, consecutive);
      }
      assert(best >= 8, 'Expected sustained tab-only audio between spoken intervals: ' + best);
      console.log('PASS microphone muted independently between two live intervals');
    }
    const micLevel = toneLevel(samples, 440);
    const tabLevel = toneLevel(samples, 880);
    // Reject broadband noise even if the recording exceeds the amplitude floor.
    assert(tabLevel > 5 * toneLevel(samples, 1070), 'Missing distinct tab tone');
    assert(tabLevel > 0.025, 'No tab tone: ' + tabLevel);
    assert(mix ? micLevel > 0.05 : micLevel < 0.01, 'Unexpected microphone level: ' + micLevel);
    assert(await recorder.evaluate(() => [window.mic, ...window.display.getTracks()].every(t => t.readyState === 'ended')));
    console.log('PASS', label, { micLevel, tabLevel });
    await recorder.close();
  }
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
