const DOC_TYPES = new Set(['handout', 'lecture', 'summary', 'exam', 'book']);

function newId() {
  return globalThis.crypto?.randomUUID?.() || `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function normalizeComments(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 200).map((c) => ({
    id: String(c?.id || '').slice(0, 80),
    quote: String(c?.quote || '').slice(0, 200),
    text: String(c?.text || '').slice(0, 1200),
    author: String(c?.author || 'مِداد').slice(0, 60),
    time: Number(c?.time) || Date.now(),
    resolved: !!c?.resolved
  })).filter((c) => c.id && c.text);
}

export function normalizeRevisions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 80).map((r) => ({
    id: String(r?.id || '').slice(0, 80),
    sectionId: String(r?.sectionId || '').slice(0, 80),
    sectionTitle: String(r?.sectionTitle || '').slice(0, 120),
    before: String(r?.before || '').slice(0, 200000),
    after: String(r?.after || '').slice(0, 200000),
    time: Number(r?.time) || Date.now(),
    author: String(r?.author || 'مِداد').slice(0, 60)
  })).filter((r) => r.id && r.sectionId);
}

export function normalizeDoc(raw, preserveId = false) {
  if (!raw || typeof raw !== 'object') return null;
  const sections = Array.isArray(raw.sections)
    ? raw.sections.slice(0, 120).map((s) => ({
        id: typeof s?.id === 'string' && s.id ? s.id : newId(),
        title: String(s?.title || '').slice(0, 200),
        body: String(s?.body || ''),
        blank: !!s?.blank,
        continuation: !!s?.continuation,
        breakBefore: !!s?.breakBefore
      }))
    : [];
  const now = Date.now();
  return {
    id: preserveId && typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    type: DOC_TYPES.has(raw.type) ? raw.type : 'handout',
    title: String(raw.title || 'مستند بدون عنوان').slice(0, 120),
    subtitle: String(raw.subtitle || '').slice(0, 160),
    author: String(raw.author || '').slice(0, 80),
    institution: String(raw.institution || '').slice(0, 100),
    year: String(raw.year || '').slice(0, 20),
    pageSize: ['A4', 'A5', 'Letter', 'Legal', 'B5'].includes(raw.pageSize) ? raw.pageSize : 'A4',
    orientation: raw.orientation === 'landscape' ? 'landscape' : 'portrait',
    showCover: raw.showCover !== false,
    showToc: raw.showToc !== false,
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
    comments: normalizeComments(raw.comments),
    revisions: normalizeRevisions(raw.revisions),
    sections
  };
}
