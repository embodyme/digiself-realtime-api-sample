# Digiself Realtime API Sample - LiveKit Integration

A sample application demonstrating real-time avatar interaction using LiveKit and the Digiself Realtime API.

## Overview

This application consists of two components:

- **Frontend**: A React application that provides a web interface for video conferencing with LiveKit
- **Backend**: A Node.js server that creates rooms and issues tokens. In Text, Audio and File modes with Browser Direct off, it also bridges LiveKit audio streams to AI services (OpenAI Realtime API, gpt-realtime-2.1) and the Digiself Stream API

## Modes

The **Stream Mode** on the start screen selects who runs the conversation.

| Mode | Description | Needs |
|------|-------------|-------|
| **Default** | DigiSelf listens to you, generates the replies and makes the avatar speak (`conversation` in room creation). The browser only joins the room and publishes the microphone | Digiself API Key |
| **Text** | OpenAI generates text-only responses (`output_modalities: ['text']`) that DigiSelf speaks with its TTS | OpenAI API Key |
| **Audio** | Direct audio-to-audio conversation with OpenAI; the generated audio is streamed to DigiSelf | OpenAI API Key |
| **File** | Plays pre-recorded audio from a URL | Audio file URL |

Default is selected when the page opens. Use Text, Audio or File to see how to bring your own LLM, speech recognition or voice.

### Default mode options

- **Instructions**: who the avatar is and how it should answer (`conversation.instructions`)
- **Greeting**: what the avatar says first (`conversation.greeting`). Without it, the avatar waits to be spoken to
- **Voice ID**: the avatar's voice (`conversation.voice_id`). Without it, the avatar's default voice is used
- **Backchannel**: short listening responses such as "mm-hm" while you are speaking (`conversation.backchannel`). On by default
- **Proactive Speech**: the avatar speaks up by itself when nobody has spoken for a while (`conversation.proactive_speech`): Off, Patient or Eager (the default)

While you talk, what you and the avatar say is shown on the screen. It is received through `conversation_url`, a WebSocket returned when the room is created.

### Connection options for Text, Audio and File modes

The **Browser Direct** toggle selects how audio and text flow. It is off by default.

| Option | Flow | ngrok |
|------|------|-------|
| **Browser Direct** | The browser sends the microphone to OpenAI over WebRTC and forwards OpenAI's output to the Digiself Stream API with the room's temporary token. The microphone is also published to LiveKit so that, with Interrupt Speech on, the avatar stops speaking when you talk. The backend only issues the OpenAI ephemeral token and the LiveKit participant token. | Not needed |
| **Server** (Browser Direct off) | The Digiself LiveKit agent sends the room audio to the backend (`OUTPUT_WEBSOCKET_URL`). The backend talks to OpenAI and forwards its output to the Digiself Stream API. | Required |

The **Interrupt Speech** toggle, also off by default, makes the avatar stop speaking at once when you start talking (`interrupt_speech` in room creation). With it off, the avatar ends its reply at a natural point in Text mode, because the sample sends `speech_stop` to the Digiself Stream API when OpenAI detects your speech, and keeps talking in Audio and File modes. In Default mode the avatar always stops at a natural point when you start talking.

## Prerequisites

- Docker
- Digiself API Key
- OpenAI API Key with access to gpt-realtime-2.1 (only for Text and Audio modes)
- [ngrok](https://ngrok.com/) account and CLI (only for Text, Audio and File modes with Browser Direct off)

## Quick Start with Docker

1. Copy the environment file and configure it:

   ```bash
   cp .env.example .env
   ```

2. Edit `.env` with your credentials:

   ```
   DIGISELF_API_KEY=your-digiself-api-key
   OPENAI_API_KEY=your-openai-api-key
   OUTPUT_WEBSOCKET_URL=wss://your-ngrok-domain
   ```

   Default mode only needs `DIGISELF_API_KEY`. `OPENAI_API_KEY` and `OUTPUT_WEBSOCKET_URL` can be left empty if you only use Default mode.

3. Start the application:

   ```bash
   docker-compose up
   ```

4. Open your browser and navigate to `http://localhost:5173`

## ngrok Setup

In Text, Audio and File modes with Browser Direct off, the application requires ngrok to expose your local backend server to the internet. The Digiself LiveKit agent needs to connect to your backend via WebSocket. Skip this section if you only use Default mode or Browser Direct.

1. Create an ngrok account at https://ngrok.com/

2. Install ngrok CLI and authenticate:

   ```bash
   ngrok config add-authtoken YOUR_AUTH_TOKEN
   ```

3. Start ngrok to expose port 3000:

   ```bash
   ngrok http 3000
   ```

4. Copy the forwarding URL (e.g., `https://xxxx-xx-xx-xx-xx.ngrok-free.app`) and use it for `OUTPUT_WEBSOCKET_URL`:

   ```
   OUTPUT_WEBSOCKET_URL=wss://xxxx-xx-xx-xx-xx.ngrok-free.app
   ```

   Note: Replace `https://` with `wss://` for WebSocket connections.

## License

MIT
