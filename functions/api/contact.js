const TOPICS = ['General enquiry', 'Healthcare software', 'AI innovation', 'RADiant', 'Partnerships'];
const MAX_BYTES = 24000;
const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
});
const fail = (status, code) => json(status, {ok:false,code});
function clean(value, max) {
  return typeof value === 'string' && value.length <= max ? value.trim() : null;
}
async function readLimited(request) {
  if (!request.body || Number(request.headers.get('Content-Length') || 0) > MAX_BYTES) throw new Error('Invalid body size');
  const reader = request.body.getReader(), chunks = [];
  let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error('Invalid body size'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function onRequest({request,env}) {
  const url = new URL(request.url);
  // Only production custom domains may invoke the public enquiry backend.
  if (!['phaosai.org', 'www.phaosai.org'].includes(url.hostname) || url.protocol !== 'https:') return fail(403,'invalid');
  if (request.method !== 'POST') return fail(405,'method_not_allowed');
  if (request.headers.get('Origin') !== url.origin ||
      !/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) return fail(403,'invalid');
  let input;
  try { input = await readLimited(request); } catch (_) { return fail(400,'invalid'); }
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.honey) return fail(400,'invalid');
  const name = clean(input.name,120), email = clean(input.email,254), organisation = clean(input.organisation,200);
  const topic = clean(input.topic,60), message = clean(input.message,5000), captcha = clean(input.captcha,2048);
  const requestId = clean(input.requestId,60);
  if (!name || !email || !message || organisation === null || !TOPICS.includes(topic) ||
      !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || !captcha ||
      !/^[A-Za-z0-9-]{16,60}$/.test(requestId)) return fail(400,'invalid');
  const endpoint = env.CONTACT_WEBHOOK_URL;
  if (typeof endpoint !== 'string' || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) return fail(503,'unavailable');
  try {
    const upstream = await fetch(endpoint, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({name,email,organisation,topic,message,captcha,requestId,honey:''}),
      redirect:'follow', signal:AbortSignal.timeout(35000)
    });
    if (!upstream.ok) return fail(503,'unavailable');
    const result = await upstream.json();
    if (result.ok === true) return json(200,{ok:true});
    if (result.code === 'captcha' || result.code === 'invalid') return fail(400,result.code);
    return fail(503,'unavailable');
  } catch (_) {
    return fail(503,'unavailable');
  }
}

