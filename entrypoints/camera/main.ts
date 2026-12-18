import { loadLanguage, translate } from '@/lib/i18n';

const video = document.getElementById('cam') as HTMLVideoElement;
const msg = document.getElementById('msg') as HTMLDivElement;

async function start(): Promise<void> {
  await loadLanguage();
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 },
    });
  } catch {
    msg.textContent = translate('camera.unavailable');
    msg.style.display = 'flex';
    setTimeout(() => {
      void chrome.runtime.sendMessage({ type: 'camera:failed' }).catch(() => {});
    }, 4000);
  }
}

void start();
