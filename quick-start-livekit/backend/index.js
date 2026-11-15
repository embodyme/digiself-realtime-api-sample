import http from 'http';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), '.env') });

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.DIGISELF_API_KEY;
const API_BASE_URL = process.env.DIGISELF_API_BASE_URL || 'https://realtime-api.digiself.tech';

// What the avatar is told and how it opens the conversation. Change these to fit your use case.
const CONVERSATION = {
  instructions: 'You are a friendly assistant. Keep your answers short and conversational.',
  greeting: 'Hi! What would you like to talk about?',
};

if (!API_KEY) {
  console.error('DIGISELF_API_KEY is required');
  process.exit(1);
}

/** Calls the DigiSelf Management API and returns the parsed JSON response. */
async function callApi(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${path} failed (${response.status}): ${text}`);
  }
  return JSON.parse(text);
}

/**
 * Starts a conversation with an avatar and returns what the browser needs to join it.
 * DigiSelf listens to the participant, generates the replies and makes the avatar speak,
 * so there is no speech recognition, LLM or text-to-speech to set up here.
 */
async function startSession(avatarId) {
  // 1. Create a room. `conversation` is what makes the avatar talk with the participant.
  const { job_id } = await callApi('/api/rooms', {
    method: 'POST',
    body: { avatar_id: avatarId, avatar_name: 'Avatar', conversation: CONVERSATION },
  });
  console.log(`[Session] Room creation started (job ${job_id})`);

  // 2. Wait until the avatar is ready. Each request waits up to 120 seconds.
  let job;
  do {
    job = await callApi(`/api/rooms/wait/${job_id}?timeout=120`);
  } while (job.status === 'pending' || job.status === 'in_progress');
  if (job.status !== 'completed') {
    throw new Error(job.error || 'Room creation failed');
  }
  const { room_name } = job.result;
  console.log(`[Session] Room ${room_name} is ready`);

  // 3. Create a token for the participant to join the room with.
  const { token } = await callApi(`/api/rooms/${room_name}/participants`, {
    method: 'POST',
    body: { user_name: 'user1' },
  });

  return { room_name, token };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json', ...CORS_HEADERS });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

const server = http.createServer(async (req, res) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  // POST /api/session - Start a conversation with an avatar
  if (req.url === '/api/session' && req.method === 'POST') {
    try {
      const { avatar_id } = await readJson(req);
      if (!avatar_id) {
        sendJson(res, 400, { error: 'avatar_id is required' });
        return;
      }
      sendJson(res, 200, await startSession(avatar_id));
    } catch (error) {
      console.error('[Session] Failed:', error.message);
      sendJson(res, 500, { error: error.message });
    }
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
});
