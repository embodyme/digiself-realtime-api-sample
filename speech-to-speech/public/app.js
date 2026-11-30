// Talks with a DigiSelf voice. The page sends the microphone's audio to the server in
// index.mjs and plays the reply's audio that comes back; the server relays both to the
// Speech to Speech API, whose events arrive here as they are.

// The audio's sample rate in both directions (16-bit PCM, mono): 16000 or 24000
const SAMPLE_RATE = 24000;

const form = document.getElementById('form');
const fields = form.querySelectorAll('input, textarea, select');
const voiceIdInput = document.getElementById('voiceId');
const startButton = document.getElementById('start');
const conversation = document.getElementById('conversation');
const transcript = document.getElementById('transcript');
const errorBox = document.getElementById('error');

let socket = null;
let microphone = null;
let audioContext = null;
// When the audio received so far ends, on the audio context's clock
let playbackEnd = 0;

// The session's settings, as the `session` of the API's `session.update`. Only the voice is
// required; what is left empty is left out.
function sessionSettings() {
  const text = (id) => document.getElementById(id).value.trim() || undefined;
  const format = { type: 'audio/pcm', rate: SAMPLE_RATE };
  return {
    // What the voice is told, how it opens the conversation, and the name it calls itself
    instructions: text('instructions'),
    greeting: text('greeting'),
    name: text('name'),
    // Short listening responses ("mm-hm") while the user is speaking
    backchannel: document.getElementById('backchannel').checked,
    // Speaking up when nobody has spoken for a while: 'off', 'patient' or 'eager'
    proactive_speech: document.getElementById('proactiveSpeech').value,
    audio: {
      input: { format },
      output: { format, voice: text('voiceId') },
    },
  };
}

async function start() {
  startButton.disabled = true;
  fields.forEach((field) => { field.disabled = true; });
  errorBox.hidden = true;
  transcript.replaceChildren();

  try {
    // 1. Open the microphone. The browser may ask for permission here.
    startButton.textContent = 'Opening microphone...';
    microphone = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    // An audio context at the API's sample rate: the browser converts the microphone's
    // audio and the speaker's to and from it
    audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    await audioContext.audioWorklet.addModule('microphone-worklet.js');

    // 2. Connect to the server and send the session's settings. The server starts a session
    //    with them.
    startButton.textContent = 'Connecting...';
    const url = new URL('/session', location.href);
    url.protocol = url.protocol.replace('http', 'ws');
    const settings = sessionSettings();
    socket = new WebSocket(url);
    socket.addEventListener('open', () => socket.send(JSON.stringify(settings)));
    socket.addEventListener('message', (message) => handleEvent(JSON.parse(message.data)));
    socket.addEventListener('close', stop);

    // 3. Send the microphone's audio as it is captured, silence included: the API finds
    //    where the user starts and stops speaking in the audio.
    const worklet = new AudioWorkletNode(audioContext, 'microphone');
    worklet.port.onmessage = ({ data }) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(data);
    };
    audioContext.createMediaStreamSource(microphone).connect(worklet);
    // The worklet outputs silence; connected so that every browser keeps it running
    worklet.connect(audioContext.destination);
  } catch (error) {
    showError(error instanceof Error ? error.message : 'Connection failed');
    stop();
  }
}

function handleEvent(event) {
  switch (event.type) {
    // The session is ready. The voice greets first.
    case 'session.updated':
      form.hidden = true;
      conversation.hidden = false;
      break;

    // The reply's audio, sent at the speed it is played: play each piece as it arrives.
    // When the user interrupts, the API stops the reply and the audio just stops coming.
    case 'response.output_audio.delta':
      play(event.delta);
      break;

    // The reply's text, piece by piece
    case 'response.output_audio_transcript.delta':
      line(`reply-${event.response_id}`, 'Voice').append(event.delta);
      break;

    // The reply is over. Of a reply that was stopped, the text is the part that was spoken.
    case 'response.done': {
      const text = event.response.output[0]?.content[0]?.transcript ?? '';
      const reply = line(`reply-${event.response.id}`, 'Voice');
      if (text) reply.textContent = text;
      else reply.parentElement.remove();
      break;
    }

    // The user's words that the reply answers. They can arrive again for the same item
    // with the final text.
    case 'conversation.item.input_audio_transcription.completed':
      line(`user-${event.item_id}`, 'You').textContent = event.transcript;
      break;

    // For example an unknown voice, a plan without Speech to Speech, or a session that
    // ended because nobody spoke for 3 minutes
    case 'error':
      showError(`${event.error.message} (${event.error.code})`);
      break;
  }
}

// Plays a piece of the reply's audio (base64 PCM) right after the pieces before it.
function play(base64) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
  const buffer = audioContext.createBuffer(1, samples.length, SAMPLE_RATE);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext.destination);
  // After a silence, start a little ahead of now, so that the pieces that follow join
  // without gaps even when they arrive unevenly
  playbackEnd = Math.max(playbackEnd, audioContext.currentTime + 0.05);
  source.start(playbackEnd);
  playbackEnd += buffer.duration;
}

// The transcript's line with this ID: the element that holds its text
function line(id, speaker) {
  let text = document.getElementById(id);
  if (!text) {
    const paragraph = document.createElement('p');
    const name = document.createElement('b');
    name.textContent = speaker;
    text = document.createElement('span');
    text.id = id;
    paragraph.append(name, text);
    transcript.append(paragraph);
  }
  transcript.scrollTop = transcript.scrollHeight;
  return text;
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

// Closing the connection ends the session. Also runs when the server closes it; the
// variable is cleared first because closing fires this again.
function stop() {
  const open = socket;
  socket = null;
  open?.close();
  microphone?.getTracks().forEach((track) => track.stop());
  microphone = null;
  audioContext?.close();
  audioContext = null;
  playbackEnd = 0;

  conversation.hidden = true;
  form.hidden = false;
  fields.forEach((field) => { field.disabled = false; });
  startButton.textContent = 'Start Session';
  startButton.disabled = !voiceIdInput.value.trim();
}

voiceIdInput.addEventListener('input', () => {
  startButton.disabled = !voiceIdInput.value.trim();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  start();
});
document.getElementById('disconnect').addEventListener('click', stop);
