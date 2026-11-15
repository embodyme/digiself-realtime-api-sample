# Quick Start - Meeting Bot

A minimal implementation that sends a DigiSelf avatar into a meeting (such as Google Meet) and lets it talk with the participants.

DigiSelf listens to the participants, generates the replies and makes the avatar speak. One API call creates the bot; there is no server to expose, and no speech recognition, LLM or text-to-speech to set up.

## Prerequisites

- Node.js 22 or later
- Digiself API key
- Avatar ID (from the Digiself dashboard)

## Configuration

Create a `.env` file (you can use `.env.example` as a template):

```
DIGISELF_API_KEY=your-digiself-api-key
```

## Usage

1. Start a Google Meet meeting and copy the meeting URL.

2. Run the script with the meeting URL and your avatar ID:

   ```bash
   node index.mjs https://meet.google.com/xxx-xxxx-xxx YOUR_AVATAR_ID
   ```

3. After a short while, a dialog appears in Google Meet. Click "Admit" to let the avatar join the meeting.

4. The avatar greets the participants and answers when someone talks to it. What was said is printed to the terminal:

   ```
   The avatar is joining the meeting (bot 0b6a...). Admit "Avatar" when the meeting asks.
   Press Ctrl-C to make it leave.

   Avatar: Hi everyone! Thanks for having me.
   Participant: What can you help us with?
   Avatar: I can answer questions and join the discussion.
   ```

5. Press Ctrl-C to make the avatar leave the meeting. It also leaves by itself when the meeting ends.

## How It Works

1. The script creates a bot with `POST /api/bots`. The `conversation` object in the request is what makes the avatar talk with the participants
2. It waits with `GET /api/bots/wait/{job_id}` until the bot is ready. The bot then asks to join the meeting
3. The avatar listens to everyone in the meeting and answers
4. Optionally, the script connects to `conversation_url` (a WebSocket) to receive what the participants and the avatar said
5. On Ctrl-C, it removes the bot with `DELETE /api/bots/{bot_id}`

What the avatar is told (`instructions`) and how it opens the conversation (`greeting`) are set in `CONVERSATION` at the top of `index.mjs`.

To use your own LLM, speech recognition or voice instead, see the [meeting-bot](../meeting-bot/) sample.
