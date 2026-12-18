/**
 * Clock worker: posts `{ type: 'tick' }` every 500 ms after `{ type: 'start' }`.
 * The recorder tab is usually hidden while recording, which throttles page
 * timers; the badge blink must keep its rhythm, and workers are not throttled.
 */
let timer: ReturnType<typeof setInterval> | undefined;

export default defineUnlistedScript(() => {
  self.addEventListener('message', (event) => {
    const type = (event as MessageEvent).data?.type;
    if (type === 'start' && timer === undefined) {
      timer = setInterval(() => (self as unknown as Worker).postMessage({ type: 'tick' }), 500);
    } else if (type === 'stop' && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  });
});
