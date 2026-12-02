export function createStatsScheduler(onUpdate, delay = 180) {
  let timer = null;
  return {
    schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; onUpdate(); }, delay);
    },
    flush() {
      if (timer) { clearTimeout(timer); timer = null; onUpdate(); }
    }
  };
}
