import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { after, before, test } from 'node:test';
import { DEFAULT_FACTS, type PhotoItem } from '../src/types';
import { applyVoiceTimingToReel, buildTemplateKit, normalizeKit } from '../src/utils/templateKit';

const facts = { ...DEFAULT_FACTS, price: '₹98 lakh', listingType: 'Rent' as const };
const photos = ['Living room', 'Kitchen', 'Bed', 'Balcony'].map((roomName) => ({ roomName } as PhotoItem));

test('local template uses current facts, channel copy and a 30 second reel with an end card', () => {
  const kit = buildTemplateKit(facts, photos);
  assert.equal(kit.price_card.price, facts.price);
  assert.equal(kit.price_card.tag, 'For rent');
  assert.deepEqual(kit.reel.map((page) => page.photo), [1, 2, 3, 4, 0]);
  assert.ok(Math.abs(kit.reel.reduce((seconds, page) => seconds + page.seconds, 0) - 30) < 0.01);
  assert.ok(Object.values(kit.listing).every((copy) => copy.includes(facts.price)));
  assert.equal(kit.faq.length, 8);
});

test('normalization supplies missing output and protects against invalid model options', () => {
  const fallback = buildTemplateKit(facts, photos);
  const kit = normalizeKit({ style: 'mist', listing: { portal: 'Verified — details' }, faq: [null] }, facts, photos);
  assert.equal(kit.style, fallback.style);
  assert.equal(kit.listing.whatsapp, fallback.listing.whatsapp);
  assert.ok(!kit.listing.portal.includes('—'));
  assert.deepEqual(kit.faq, fallback.faq);
  assert.equal(kit.price_card.price, facts.price);
});

test('voice timing preserves the storyboard and targets the length of the recording', () => {
  const { reel } = buildTemplateKit(facts, photos);
  const timed = applyVoiceTimingToReel(reel, 28);
  assert.deepEqual(timed.map((page) => page.photo), reel.map((page) => page.photo));
  assert.ok(Math.abs(timed.reduce((sum, page) => sum + page.seconds, 0) - 28.9) < 0.25);
});

let server: ReturnType<typeof spawn>;
let baseUrl: string;
before(async () => {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const address = socket.address();
  assert.ok(address && typeof address === 'object');
  baseUrl = `http://127.0.0.1:${address.port}`;
  await new Promise<void>((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()));

  server = spawn(process.execPath, ['--import', 'tsx', 'server.ts', '--production'], {
    env: { ...process.env, PORT: String(address.port), HOST: '127.0.0.1', GEMINI_API_KEY: '', DOTENV_CONFIG_QUIET: 'true' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let errorOutput = '';
  server.stderr?.on('data', (data) => { errorOutput += data; });
  for (let attempt = 0; attempt < 400; attempt++) {
    if (server.exitCode !== null) break;
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) return;
    } catch { /* Wait for the child process to listen. */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail(`Production server did not start. ${errorOutput}`);
}, { timeout: 45_000 });
after(() => { server?.kill(); });

const post = (route: string, body: object) => fetch(`${baseUrl}/api/${route}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('production server serves the app, demo media and a health endpoint', async () => {
  const home = await fetch(baseUrl);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<title>Listing Studio/);
  assert.equal(home.headers.get('x-powered-by'), null);
  assert.deepEqual(await fetch(`${baseUrl}/api/health`).then((res) => res.json()), { ok: true });
  assert.equal((await fetch(`${baseUrl}/demo/living-room.jpg`)).headers.get('content-type'), 'image/jpeg');
  assert.equal((await fetch(`${baseUrl}/api/unknown`)).status, 404);
});

test('invalid AI inputs receive HTTP 400 before consulting Gemini', async () => {
  for (const [route, body] of [
    ['generate-kit', { facts: [] }],
    ['analyze-photos', { images: [{ data: 'ignored', mimeType: 'text/plain' }] }],
    ['refine-kit', { currentKit: [], requestText: 'Change' }],
  ] as const) {
    assert.equal((await post(route, body)).status, 400, route);
  }
});

test('missing credentials result in a recoverable SSE error and safe photo/refinement errors', async () => {
  const response = await post('generate-kit', { facts, photos: [] });
  assert.match(response.headers.get('content-type') ?? '', /text\/event-stream/);
  assert.match(await response.text(), /event: error.*template without AI/s);
  const photo = await post('analyze-photos', { images: [{ data: 'fixture', mimeType: 'image/jpeg' }] });
  assert.equal(photo.status, 500);
  assert.deepEqual(await photo.json(), { error: 'Could not inspect photos right now.' });
  assert.equal((await post('refine-kit', { currentKit: {}, requestText: 'Edit' })).status, 500);
});
