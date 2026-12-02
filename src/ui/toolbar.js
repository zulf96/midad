export function createToolbar(handlers = {}) {
  return {
    handle(kind, ctx) {
      const fn = handlers[kind];
      if (typeof fn !== 'function') return false;
      fn(ctx);
      return true;
    }
  };
}
