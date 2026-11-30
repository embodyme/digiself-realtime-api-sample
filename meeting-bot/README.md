# Digiself Realtime API Sample - Meeting Bot Integration

A sample application demonstrating real-time avatar interaction in Google Meet using a meeting bot and the Digiself Realtime API.

## Overview

This application consists of two components:

- **Frontend**: A React application that provides a web interface to control the meeting bot
- **Backend**: A Node.js server that creates the meeting bot. In Text, Audio and File modes, it also bridges meeting bot audio streams to AI services (OpenAI Realtime API, gpt-realtime-2.1) and the Digiself streaming API

## Modes

The **Mode** on the start screen selects who runs the conversation.

| Mode | Description | Needs |
|------|-------------|-------|
| **Default** | DigiSelf listens to the meeting, generates the replies and makes the avatar speak (`conversation` in bot creation). Nothing else runs on your side | Digiself API Key |
| **Text** | OpenAI generates text-only responses (`output_modalities: ['text']`) that DigiSelf speaks with its TTS | OpenAI API Key, ngrok |
| **Audio** | Direct audio-to-audio conversation with OpenAI; the generated audio is streamed to DigiSelf | OpenAI API Key, ngrok |
| **File** | Plays pre-recorded audio from a URL | Audio file URL, ngrok |

Default is selected when the page opens. Use Text, Audio or File to see how to bring your own LLM, speech recognition or voice.

### Default mode options

- **Instructions**: who the avatar is and how it should answer (`conversation.instructions`)
- **Greeting**: what the avatar says after it joins the meeting (`conversation.greeting`). Without it, the avatar waits to be spoken to
- **Voice ID**: the avatar's voice (`conversation.voice_id`). Without it, the avatar's default voice is used
- **Backchannel**: short listening responses such as "mm-hm" while a participant is speaking (`conversation.backchannel`). Off by default
- **Proactive Speech**: the avatar speaks up by itself when nobody has spoken for a while (`conversation.proactive_speech`): Off (default), Patient or Eager

After the bot joins, what the participants and the avatar say is shown on the page. It is received through `conversation_url`, a WebSocket returned when the bot is created.

## Prerequisites

- Docker
- Digiself API Key
- OpenAI API Key with access to gpt-realtime-2.1 (only for Text and Audio modes)
- [ngrok](https://ngrok.com/) account and CLI (only for Text, Audio and File modes)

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

4. Open your browser and navigate to `http://localhost:5174`

## Usage

1. Start a new meeting in Google Meet

2. Access the application URL above, enter the meeting URL in the "Meeting URL" field and your avatar ID in the "Avatar ID" field, and click the "Start Bot" button

3. After a short while, a dialog will appear in Google Meet - click "Admit" to allow the avatar to join the meeting

## ngrok Setup

In Text, Audio and File modes, the application requires ngrok to expose your local backend server to the internet. The meeting bot needs to connect to your backend via WebSocket. Skip this section if you only use Default mode.

1. Create an ngrok account at https://ngrok.com/

2. Install ngrok CLI and authenticate:

   ```bash
   ngrok config add-authtoken YOUR_AUTH_TOKEN
   ```

3. Start ngrok to expose port 4000:

   ```bash
   ngrok http 4000
   ```

4. Copy the forwarding URL (e.g., `https://xxxx-xx-xx-xx-xx.ngrok-free.app`) and use it for `OUTPUT_WEBSOCKET_URL`:

   ```
   OUTPUT_WEBSOCKET_URL=wss://xxxx-xx-xx-xx-xx.ngrok-free.app
   ```

   Note: Replace `https://` with `wss://` for WebSocket connections.

## License

MIT
