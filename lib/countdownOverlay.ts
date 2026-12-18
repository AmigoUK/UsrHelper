const CONTAINER_ID = 'usrhelper-countdown';

/** Full-page 3-2-1 countdown shown on the captured tab; each call replaces the content. */
export function showCountdown(n: number, label: string): void {
  let container = document.getElementById(CONTAINER_ID);
  if (!container) {
    container = document.createElement('div');
    container.id = CONTAINER_ID;
    container.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:2147483647;display:flex;align-items:center;justify-content:center;';
    document.documentElement.appendChild(container);
  }
  const box = document.createElement('div');
  box.style.cssText =
    'background:rgba(15,23,42,.85);color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px 48px;border-radius:16px;';
  const digit = document.createElement('div');
  digit.style.cssText = 'font-size:120px;font-weight:700;line-height:1;';
  digit.textContent = String(n);
  const caption = document.createElement('div');
  caption.style.cssText = 'font-size:16px;margin-top:12px;';
  caption.textContent = label;
  box.append(digit, caption);
  container.replaceChildren(box);
}

/** Removes the countdown; resolves after two frames so one without it has been painted. */
export async function hideCountdown(): Promise<void> {
  document.getElementById(CONTAINER_ID)?.remove();
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  await frame();
  await frame();
}
