import { expect, it, vi } from 'vitest';
import { audioLabel, displayOptions, recordingAudio, tabTrack } from '../lib/tabAudio';

const track = (readyState = 'live') => ({ readyState, stop: vi.fn() }) as unknown as MediaStreamTrack;
function display(surface: string, ...tracks: MediaStreamTrack[]) {
  return {
    getVideoTracks: () => [{ getSettings: () => ({ displaySurface: surface }) }],
    getAudioTracks: () => tracks,
  } as unknown as MediaStream;
}

it('requests tab audio only after opt-in', () => {
  expect(displayOptions(false)).toEqual({ video: { frameRate: 30 }, audio: false });
  expect(displayOptions(true)).toMatchObject({ audio: true, systemAudio: 'exclude', windowAudio: 'exclude' });
});

it.each(['window', 'monitor', 'unknown'])('drops audio on %s shares', surface => {
  const audio = track();
  expect(tabTrack(display(surface, audio), true)).toBeUndefined();
  expect(audio.stop).toHaveBeenCalledOnce();
});

it('rejects unexpected audio with the option off', () => {
  const audio = track();
  expect(tabTrack(display('browser', audio), false)).toBeUndefined();
  expect(audio.stop).toHaveBeenCalledOnce();
});

it('keeps one live tab track and stops all extras', () => {
  const ended = track('ended'), first = track(), extra = track();
  expect(tabTrack(display('browser', ended, first, extra), true)).toBe(first);
  expect(first.stop).not.toHaveBeenCalled();
  expect(extra.stop).toHaveBeenCalledOnce();
});

it('uses a single source directly and preserves silent recording', async () => {
  const input = track();
  expect((await recordingAudio()).tracks).toEqual([]);
  expect((await recordingAudio(input)).tracks).toEqual([input]);
  expect((await recordingAudio(undefined, input)).tracks).toEqual([input]);
});

it('reports microphone loss separately from tab loss', () => {
  expect(audioLabel('lost', 'live')).toBe('recorder.tab.lost');
  expect(audioLabel('ready', 'ended')).toBe('recorder.tab.endedMic');
  expect(audioLabel('skipped', 'muted')).toBe('recorder.tab.mutedSilent');
  expect(audioLabel('ready', 'off')).toBe('recorder.mic.ready');
});

it('distinguishes deliberate mute from unavailable input and tab loss', () => {
  expect(audioLabel('ready', 'live', true)).toBe('mic.tabLive');
  expect(audioLabel('ready', 'off', true)).toBe('mic.silent');
  expect(audioLabel('lost', 'live', true)).toBe('recorder.tab.lost');
  expect(audioLabel('ready', 'ended', true)).toBe('recorder.tab.endedSilent');
});
