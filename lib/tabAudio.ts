import type { MicStatus } from './recordingState';

export type TabAudio = 'off' | 'live' | 'muted' | 'ended';

export function displayOptions(requested: boolean) {
  return requested
    ? {
        video: { frameRate: 30, displaySurface: 'browser' },
        audio: true,
        systemAudio: 'exclude' as const,
        windowAudio: 'exclude' as const,
        surfaceSwitching: 'exclude' as const,
      }
    : { video: { frameRate: 30 }, audio: false };
}

// Picker preferences are hints. Reject any audio outside the requested tab.
export function tabTrack(display: MediaStream, requested: boolean): MediaStreamTrack | undefined {
  const isTab = display.getVideoTracks()[0]?.getSettings().displaySurface === 'browser';
  const tracks = display.getAudioTracks();
  const accepted = requested && isTab ? tracks.find(track => track.readyState === 'live') : undefined;
  for (const track of tracks) if (track !== accepted) track.stop();
  return accepted;
}

export function audioLabel(mic: MicStatus, tab: TabAudio, muted = false): string {
  if (mic === 'ready' && muted && (tab === 'off' || tab === 'live')) {
    return tab === 'live' ? 'mic.tabLive' : 'mic.silent';
  }
  if (mic === 'ready' && muted) mic = 'muted';
  if (tab === 'off') return `recorder.mic.${mic}`;
  if (tab === 'ended' || tab === 'muted') {
    return mic === 'ready' ? `recorder.tab.${tab}Mic` : `recorder.tab.${tab}Silent`;
  }
  return `recorder.tab.${mic}`;
}

/** A WebM gets one audio track. Nothing is routed back to the speakers. */
export async function recordingAudio(mic?: MediaStreamTrack, tab?: MediaStreamTrack) {
  if (!mic || !tab) return { tracks: tab ? [tab] : mic ? [mic] : [], stop() {} };
  const context = new AudioContext();
  try {
    if (context.state === 'suspended') {
      // A blocked AudioContext must not leave screen sharing stuck in countdown.
      let timeout: number | undefined;
      try {
        await Promise.race([
          context.resume(),
          new Promise<never>((_, reject) => {
            timeout = window.setTimeout(() => reject(new Error('Audio did not start')), 5000);
          }),
        ]);
      } finally {
        clearTimeout(timeout);
      }
    }
    const output = context.createMediaStreamDestination();
    for (const track of [mic, tab]) {
      const input = context.createMediaStreamSource(new MediaStream([track]));
      const gain = context.createGain();
      gain.gain.value = 0.5;
      input.connect(gain).connect(output);
    }
    const tracks = output.stream.getAudioTracks();
    return {
      tracks,
      stop() {
        tracks.forEach(track => track.stop());
        void context.close();
      },
    };
  } catch (error) {
    void context.close();
    throw error;
  }
}
