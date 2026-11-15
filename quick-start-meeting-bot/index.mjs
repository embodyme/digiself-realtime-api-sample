// Sends a DigiSelf avatar into a meeting and lets it talk with the participants.
//
//   node index.mjs <meeting-url> <avatar-id>
//
// DigiSelf listens to the participants, generates the replies and makes the avatar speak,
// so there is no speech recognition, LLM or text-to-speech to set up here.
// Requires Node.js 22 or later (no dependencies).

try {
  process.loadEnvFile(new URL('.env', import.meta.url));
} catch {
  // No .env file: the variables come from the environment
}

const API_KEY = process.env.DIGISELF_API_KEY;
const API_BASE_URL = process.env.DIGISELF_API_BASE_URL || 'https://realtime-api.digiself.tech';
const [meetingUrl, avatarId] = process.argv.slice(2);

// What the avatar is told and how it opens the conversation. Change these to fit your use case.
const CONVERSATION = {
  instructions: 'You are a friendly assistant taking part in a meeting. Keep your answers short and conversational.',
  greeting: 'Hi everyone! Thanks for having me.',
};

if (!API_KEY) {
  console.error('DIGISELF_API_KEY is required');
  process.exit(1);
}
if (!meetingUrl || !avatarId) {
  console.error('Usage: node index.mjs <meeting-url> <avatar-id>');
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
  return text ? JSON.parse(text) : {};
}

// 1. Create a bot. `conversation` is what makes the avatar talk with the participants.
const { job_id } = await callApi('/api/bots', {
  method: 'POST',
  body: {
    meeting_url: meetingUrl,
    avatar_id: avatarId,
    bot_name: 'Avatar',
    conversation: CONVERSATION,
  },
});
console.log('Starting the avatar...');

// 2. Wait until the bot is ready. Each request waits up to 120 seconds.
let job;
do {
  job = await callApi(`/api/bots/wait/${job_id}?timeout=120`);
} while (job.status === 'pending' || job.status === 'in_progress');
if (job.status !== 'completed') {
  console.error('Bot creation failed:', job.error);
  process.exit(1);
}
const { bot_id, conversation_url } = job.result;
console.log(`The avatar is joining the meeting (bot ${bot_id}). Admit "Avatar" when the meeting asks.`);
console.log('Press Ctrl-C to make it leave.\n');

// 3. Optional: follow the conversation. The avatar talks whether or not anything is connected here.
const ws = new WebSocket(conversation_url);
// The text printed for each utterance. An utterance's final text can arrive again as a
// correction, so it is printed only when it differs from what was printed.
const printed = new Map();
ws.addEventListener('message', (event) => {
  const { type, payload } = JSON.parse(event.data);
  if (type === 'user.transcript' && payload.final && printed.get(payload.turn_id) !== payload.text) {
    printed.set(payload.turn_id, payload.text);
    // `speaker` is a number that tells the speakers apart, when the meeting provides it
    const who = payload.speaker != null ? `Participant ${payload.speaker}` : 'Participant';
    console.log(`${who}: ${payload.text}`);
  }
  if (type === 'avatar.reply.completed') {
    console.log(`Avatar: ${payload.text}`);
  }
  if (type === 'session.ended') {
    console.log(`\nThe conversation ended (${payload.reason}).`);
    process.exit(0);
  }
});

// The bot leaves by itself when the meeting ends. Ctrl-C makes it leave right away.
process.on('SIGINT', async () => {
  console.log('\nRemoving the avatar from the meeting...');
  await callApi(`/api/bots/${bot_id}`, { method: 'DELETE' }).catch((error) => console.error(error.message));
  process.exit(0);
});
