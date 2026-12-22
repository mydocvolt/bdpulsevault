export async function api(path, method = 'GET', body) {
  const res = await fetch(`/api/${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (HTTP ${res.status})`), { status: res.status });
  return data;
}
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('pulsevault', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('queue', { keyPath: 'clientId' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store(mode, run) {
  const d = await open();
  return new Promise((ok, no) => {
    const t = d.transaction('queue', mode); const r = run(t.objectStore('queue'));
    t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = () => no(t.error);
  });
}
export const enqueue = item => store('readwrite', s => s.put(item));
export async function flush(owner) {
  for (const item of await store('readonly', s => s.getAll())) {
    if (item.owner !== owner) continue;
    try { await api('transactions', 'POST', item.body); }
    catch (e) { if (e.status !== 409) throw e; }
    await store('readwrite', s => s.delete(item.clientId));
  }
}
