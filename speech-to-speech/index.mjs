// A voice conversation in the browser through the DigiSelf Speech to Speech API.
//
//   npm install
//   npm start        then open http://localhost:3000
//
// The API key must not reach the browser, so the page talks to this server, and this
// server relays the page's WebSocket to the Speech to Speech API.
// Requires Node.js 22 or later.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocket, WebSocketServer } from 'ws';

try {
  process.loadEnvFile(new URL('.env', import.meta.url));
} catch {
  // No .env file: the variables come from the environment
}

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.DIGISELF_API_KEY;
const API_URL = process.env.DIGISELF_SPEECH_TO_SPEECH_URL || 'wss://realtime-agent.digiself.tech/v1/realtime';

if (!API_KEY) {
  console.error('DIGISELF_API_KEY is required');
  process.exit(1);
}

// The page
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/microphone-worklet.js': ['microphone-worklet.js', 'text/javascript; charset=utf-8'],
};

const server = http.createServer(async (req, res) => {
  const file = FILES[new URL(req.url, 'http://localhost').pathname];
  if (!file || req.method !== 'GET') {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': file[1] });
  res.end(await readFile(new URL(`public/${file[0]}`, import.meta.url)));
});

// One conversation per connection of the page (/session). The page's first message holds the
// session's settings; everything after it is microphone audio.
const sessions = new WebSocketServer({ server, path: '/session' });

sessions.on('connection', (browser) => {
  let api = null;

  browser.on('message', (data, isBinary) => {
    if (api) {
      // 4. Pass the microphone audio from the page on to the API, as binary messages of raw PCM.
      if (isBinary && api.readyState === WebSocket.OPEN) api.send(data, { binary: true });
      return;
    }
    let session;
    try {
      session = JSON.parse(data.toString());
    } catch {
      session = null;
    }
    if (!session || typeof session !== 'object') {
      browser.close(1008);
      return;
    }

    // 1. Connect to the Speech to Speech API with the API key.
    api = new WebSocket(API_URL, { headers: { Authorization: `Bearer ${API_KEY}` } });

    // 2. Set the session with what the page chose: the voice, the instructions, the greeting,
    //    the name, backchannels, speaking up after a silence, and the audio format (see
    //    public/app.js). The API then gets the conversation ready and answers with
    //    `session.updated`.
    api.on('open', () => {
      console.log('[Session] Started');
      api.send(JSON.stringify({ type: 'session.update', session }));
    });

    // 3. Pass the API's events on to the page: the reply's audio and text, the user's words, errors.
    api.on('message', (event, binary) => {
      if (browser.readyState === WebSocket.OPEN) browser.send(event, { binary });
    });

    // 5. Closing either side ends the session. The API says why it closes in an `error` event
    //    before it does (for example a voice that cannot be used, or nobody speaking for 3 minutes).
    api.on('close', (code) => {
      console.log(`[Session] Ended (${code})`);
      // Only these codes may be sent on; anything else is a failure of the connection
      browser.close(code === 1000 || (code >= 3000 && code <= 4999) ? code : 1011);
    });
    api.on('error', (error) => console.error('[Session] Connection to the API failed:', error.message));
  });

  browser.on('close', () => api?.close());
  browser.on('error', () => api?.close());
});

server.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
});
