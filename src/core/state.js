const KEY = 'midad.studio.v1';

export function createState(storage) {
  let data = null;
  let lastError = null;
  const empty = () => ({ version: 1, savedAt: Date.now(), docs: [], customCovers: [], customDict: [] });

  return {
    get lastError() { return lastError; },
    load() {
      try {
        const raw = storage.getItem(KEY);
        data = raw ? JSON.parse(raw) : empty();
        if (!data || typeof data !== 'object') data = empty();
        lastError = null;
      } catch (err) {
        lastError = err;
        data = empty();
      }
      return data;
    },
    get() {
      if (!data) data = empty();
      return data;
    },
    save() {
      try {
        const value = this.get();
        storage.setItem(KEY, JSON.stringify({ ...value, savedAt: Date.now() }));
        lastError = null;
        return true;
      } catch (err) {
        lastError = err;
        return false;
      }
    },
    update(fn) {
      data = fn(this.get()) || data;
      return data;
    }
  };
}
