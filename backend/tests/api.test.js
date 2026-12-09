import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testDbPath = path.join(__dirname, 'test-detective.sqlite');

for (const ext of ['', '-wal', '-shm']) {
  if (fs.existsSync(testDbPath + ext)) fs.unlinkSync(testDbPath + ext);
}
process.env.DB_PATH = testDbPath;
process.env.GEMINI_API_KEY = '';

const { initDatabase } = await import('../src/database/db.js');
const { seedDatabaseIfEmpty } = await import('../src/database/seed.js');
const { createApp } = await import('../src/app.js');
const {
  extractAttributesFromText,
  computeLocationProximityScore,
  computeTimeProximityScore,
  classifyConfidence,
} = await import('../src/utils/scoring.js');

initDatabase();
await seedDatabaseIfEmpty();
const app = createApp();

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  for (const ext of ['', '-wal', '-shm']) {
    try {
      if (fs.existsSync(testDbPath + ext)) fs.unlinkSync(testDbPath + ext);
    } catch {
      // ignore locked wal cleanup on Windows
    }
  }
});

async function api(pathUrl, options = {}) {
  const res = await fetch(`${baseUrl}/api${pathUrl}`, options);
  const body = await res.json();
  return { status: res.status, body };
}

test('Unit tests: scoring utilities extract primary color first and score proximity accurately', () => {
  const attrs = extractAttributesFromText('Sky Blue HydroFlask Water Bottle with black loop cap');
  assert.equal(attrs.colors[0], 'blue');
  assert.ok(attrs.brands.includes('hydroflask'));

  const sameZone = computeLocationProximityScore('Central Library 3rd Floor', 'Library Reading Room');
  const diffZone = computeLocationProximityScore('Central Library 3rd Floor', 'Athletics Stadium');
  assert.ok(sameZone > diffZone, `Expected ${sameZone} > ${diffZone}`);

  const recentTime = computeTimeProximityScore(
    new Date(Date.now() - 2 * 3600000).toISOString(),
    new Date().toISOString()
  );
  assert.ok(recentTime >= 85);

  assert.equal(classifyConfidence(92), 'Very Strong Match');
  assert.equal(classifyConfidence(80), 'Strong Match');
  assert.equal(classifyConfidence(60), 'Possible Match');
  assert.equal(classifyConfidence(35), 'Weak Match');
});

test('Security & RBAC: rejects unauthenticated writes, invalid payloads, and student admin access', async () => {
  const unauth = await api('/items/lost', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_name: 'Laptop' }),
  });
  assert.equal(unauth.status, 401);

  const studentLogin = await api('/demo/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'maya.lin@campus.edu' }),
  });
  assert.equal(studentLogin.status, 200);
  const studentToken = studentLogin.body.token;

  const adminAttempt = await api('/admin/overview', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(adminAttempt.status, 403);

  const invalidPayload = await api('/items/lost', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({ item_name: 'A', category: 'InvalidCat' }),
  });
  assert.equal(invalidPayload.status, 400);
});

test('Public showcase hides PII and returns real seeded stats', async () => {
  const { status, body } = await api('/items/public/recent');
  assert.equal(status, 200);
  assert.ok(body.stats.recovered_items >= 1);
  assert.ok(body.stats.successful_matches >= 3);
  const serialized = JSON.stringify(body);
  assert.equal(serialized.includes('expected_answer_hint'), false);
  assert.equal(serialized.includes('STU-2026'), false);
});

test('End-to-end real-time workflow: report, SSE stream event, verify, handover chat, admin approve', async () => {
  // Connect SSE listener before reporting
  const abortCtrl = new AbortController();
  const sseRes = await fetch(`${baseUrl}/api/realtime/stream`, { signal: abortCtrl.signal });
  assert.equal(sseRes.status, 200);
  const reader = sseRes.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = '';

  const readChunkUntil = async (needle, timeoutMs = 4000) => {
    const start = Date.now();
    while (!sseBuffer.includes(needle)) {
      if (Date.now() - start > timeoutMs) {
        throw new Error(`Timed out waiting for SSE event "${needle}". Buffer: ${sseBuffer}`);
      }
      const { value, done } = await reader.read();
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });
    }
  };

  await readChunkUntil('event: connected');

  // Register finder & owner
  const finderReg = await api('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Finder Student',
      email: 'finder.test@campus.edu',
      password: 'Password123',
      student_id: 'STU-TEST-11',
      department: 'Physics',
      phone_number: '555-1111',
    }),
  });
  assert.equal(finderReg.status, 201);
  const finderToken = finderReg.body.token;

  const ownerReg = await api('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Owner Student',
      email: 'owner.test@campus.edu',
      password: 'Password123',
      student_id: 'STU-TEST-22',
      department: 'Physics',
      phone_number: '555-2222',
    }),
  });
  assert.equal(ownerReg.status, 201);
  const ownerToken = ownerReg.body.token;

  const foundRes = await api('/items/found', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${finderToken}`,
    },
    body: JSON.stringify({
      item_name: 'TI-84 Plus CE Graphing Calculator',
      category: 'Electronics',
      description: 'Black Texas Instruments graphing calculator found in Physics Lecture Hall.',
      found_datetime: new Date().toISOString(),
      found_location: 'Science Physics Lecture Hall Row C',
      distinctive_characteristics: 'Slide cover has yellow physics sticker',
      private_identifying_details: 'Yellow physics sticker inside slide cover, engraved AK on back',
    }),
  });
  assert.equal(foundRes.status, 201);

  const lostRes = await api('/items/lost', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      item_name: 'Black TI-84 Plus Graphing Calculator',
      category: 'Electronics',
      description: 'Black Texas Instruments graphing calculator left after physics lecture.',
      lost_datetime: new Date(Date.now() - 3600000).toISOString(),
      last_known_location: 'Science Physics Lecture Hall',
      distinctive_features: 'Yellow physics sticker on slide cover, AK engraved',
      private_verification_notes: 'Yellow physics sticker and AK engraving on back',
      reward_info: 'Coffee',
    }),
  });
  assert.equal(lostRes.status, 201);
  const matchId = lostRes.body.workflow.matches[0].id;

  // Verify real-time SSE events fired
  await readChunkUntil('event: agent_execution');
  await readChunkUntil('event: item_reported');
  await readChunkUntil('event: match_updated');

  // Verify questions never leak hints
  const qRes = await api(`/verification/${matchId}`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(qRes.status, 200);
  assert.equal(JSON.stringify(qRes.body).includes('expected_answer_hint'), false);

  const submitRes = await api(`/verification/${matchId}/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      answers: qRes.body.questions.map((q) => ({
        question_id: q.id,
        answer: 'Yellow physics sticker on slide cover and AK engraved on back',
      })),
    }),
  });
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.body.status, 'passed');

  // Real-time handover chat between owner and finder
  const chatRes = await api(`/matches/${matchId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ message: 'Meet at Student Union Room 104 at 2 PM?' }),
  });
  assert.equal(chatRes.status, 201);
  await readChunkUntil('event: handover_message');

  // Admin approves recovery
  const adminLogin = await api('/demo/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@campusdetective.edu' }),
  });
  const adminToken = adminLogin.body.token;

  const approveRes = await api(`/admin/recoveries/${matchId}/approve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ handover_notes: 'Verified student ID at desk' }),
  });
  assert.equal(approveRes.status, 200);
  await readChunkUntil('event: recovery_updated');

  abortCtrl.abort();

  const notifRes = await api('/notifications', {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(notifRes.status, 200);
  assert.ok(notifRes.body.notifications.some((n) => n.type === 'item_recovered'));
});
