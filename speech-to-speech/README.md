# Speech to Speech - Voice Conversation Demo

A minimal implementation of a voice conversation with a DigiSelf voice in the browser, using the Speech to Speech API.

The page sends the microphone's audio and plays the reply's audio that comes back, over one WebSocket. There is no avatar video and no LiveKit room. The API key stays on the server: the page connects to the server, and the server relays the connection to the Speech to Speech API.

## Prerequisites

- Node.js 22 or later
- Digiself API Key
- Voice ID (from the Digiself dashboard)

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file:

```bash
DIGISELF_API_KEY=your-digiself-api-key
DIGISELF_SPEECH_TO_SPEECH_URL=wss://realtime-agent.digiself.tech/v1/realtime
```

> **Note**: You can use the `.env.example` file as a template.

## Running the Application

```bash
npm start
```

The server will start on `http://localhost:3000`.

## Usage

1. Open your browser to `http://localhost:3000`
2. Enter your **Voice ID** in the form
3. Click **Start Session**
4. Grant microphone permission when prompted
5. The voice greets you first
6. Speak into your microphone to talk with the voice. What you and the voice said is shown on the page
7. Click **Disconnect** to end the session

The form also sets the session. Everything except the voice is optional:

- **Instructions**: who the voice is and how it should answer (`instructions`)
- **Greeting**: what the voice says first (`greeting`). Without it, the voice waits to be spoken to
- **Name**: the name the voice calls itself (`name`)
- **Backchannel**: short listening responses such as "mm-hm" while you are speaking (`backchannel`). Off by default
- **Proactive Speech**: the voice speaks up by itself when nobody has spoken for a while (`proactive_speech`): Off (default), Patient or Eager

## How It Works

1. The page opens the microphone, connects to the server (`/session`, a WebSocket) and sends the session's settings from the form
2. The server connects to the Speech to Speech API with the API key and sends the settings in `session.update`
3. The page sends the microphone's audio as 16-bit PCM in binary messages, and the server passes it on to the API
4. The server passes the API's events on to the page. The page plays the audio of `response.output_audio.delta` as it arrives and shows the text of the user's words and of the replies
5. Closing the connection ends the session

The settings are put together in `sessionSettings` in `public/app.js`.

## License

This is a sample/demo application. Please refer to the main project license.
