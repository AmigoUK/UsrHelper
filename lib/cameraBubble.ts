import {
  BUBBLE_POSITION_KEY,
  fromPixels,
  parsePosition,
  toPixels,
  type BubblePosition,
} from './bubblePosition';

const BUBBLE_ID = 'usrhelper-camera-bubble';
let resizeHandler: (() => void) | null = null;
/** Bumped by every show and hide; a show that finds it changed after its await was superseded. */
let generation = 0;

/** Chrome 130+: the per-session id the page-facing URL of a use_dynamic_url resource uses. */
function cameraUrl(): string {
  const dynamicId = (chrome.runtime as unknown as { dynamicId?: string }).dynamicId;
  return dynamicId
    ? `chrome-extension://${dynamicId}/camera.html`
    : chrome.runtime.getURL('/camera.html');
}

/** Shows the draggable live camera bubble (an extension iframe) on the page. Idempotent. */
export async function showCameraBubble(): Promise<void> {
  if (document.getElementById(BUBBLE_ID)) return;
  const mine = ++generation;

  const stored = (await chrome.storage.local.get(BUBBLE_POSITION_KEY).catch(() => ({})))[
    BUBBLE_POSITION_KEY as never
  ];
  // A hide, or a newer show, may have run while storage was read.
  if (mine !== generation || document.getElementById(BUBBLE_ID)) return;
  let position: BubblePosition = parsePosition(stored);

  const wrapper = document.createElement('div');
  wrapper.id = BUBBLE_ID;
  wrapper.style.cssText =
    'position:fixed;border-radius:50%;overflow:hidden;border:4px solid #fff;box-sizing:border-box;' +
    'box-shadow:0 2px 12px rgba(0,0,0,.35);z-index:2147483647;cursor:grab;background:#000;touch-action:none;';

  const frame = document.createElement('iframe');
  frame.src = cameraUrl();
  // The frame is redirected to the per-session dynamic origin; a bare 'camera' delegates only to the src origin.
  frame.allow = 'camera *';
  frame.style.cssText =
    'width:100%;height:100%;border:0;display:block;pointer-events:none;background:transparent;';
  wrapper.appendChild(frame);

  const apply = (pos: BubblePosition) => {
    const { left, top, size } = toPixels(pos, window.innerWidth, window.innerHeight);
    wrapper.style.left = `${left}px`;
    wrapper.style.top = `${top}px`;
    wrapper.style.width = `${size}px`;
    wrapper.style.height = `${size}px`;
  };
  apply(position);

  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;
  let moved = false;

  wrapper.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    moved = false;
    const rect = wrapper.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    wrapper.setPointerCapture(e.pointerId);
    wrapper.style.cursor = 'grabbing';
    e.preventDefault();
  });
  wrapper.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
    const left = e.clientX - offsetX;
    const top = e.clientY - offsetY;
    const next = fromPixels(left, top, window.innerWidth, window.innerHeight);
    if (!Number.isFinite(next.fx) || !Number.isFinite(next.fy)) return;
    position = next;
    moved = true;
    apply(position);
  });
  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    wrapper.style.cursor = 'grab';
    if (wrapper.hasPointerCapture(e.pointerId)) wrapper.releasePointerCapture(e.pointerId);
    if (moved) void chrome.storage.local.set({ [BUBBLE_POSITION_KEY]: position }).catch(() => {});
  };
  wrapper.addEventListener('pointerup', endDrag);
  wrapper.addEventListener('pointercancel', endDrag);

  resizeHandler = () => apply(position);
  window.addEventListener('resize', resizeHandler);

  document.documentElement.appendChild(wrapper);
}

/** Removes the bubble; unloading the iframe turns the camera off. */
export function hideCameraBubble(): void {
  generation++;
  document.getElementById(BUBBLE_ID)?.remove();
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
}
