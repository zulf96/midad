export function createCommandRegistry() {
  const commands = new Map();
  return {
    register(cmd) {
      if (!cmd || !cmd.name) return false;
      commands.set(cmd.name, cmd);
      return true;
    },
    list() { return [...commands.values()]; },
    search(query) {
      const q = String(query || '').trim().toLowerCase();
      return [...commands.values()].filter((c) => !q || c.label.toLowerCase().includes(q) || c.name.includes(q));
    },
    run(name, ctx = null) {
      const cmd = commands.get(name);
      if (!cmd || typeof cmd.run !== 'function') return false;
      cmd.run(ctx);
      return true;
    }
  };
}
