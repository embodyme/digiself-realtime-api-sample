# Quick Start - LiveKit Avatar Demo

A minimal implementation of a voice conversation with a DigiSelf avatar in the browser.

DigiSelf listens to the participant, generates the replies and makes the avatar speak. The backend only creates a room and a token, and the browser joins the room with the LiveKit client SDK. There is no speech recognition, LLM or text-to-speech to set up.

## Prerequisites

- Node.js 20.x or later
- npm or yarn
- Digiself API Key
- Avatar ID (from the Digiself dashboard)

## Setup

### 1. Install Dependencies

**Backend:**
```bash
cd backend
npm install
```

**Frontend:**
```bash
cd frontend
npm install
```

### 2. Configure Environment Variables

**Backend** - Create `backend/.env`:
```bash
DIGISELF_API_KEY=your-digiself-api-key
DIGISELF_API_BASE_URL=https://realtime-api.digiself.tech
```

**Frontend** - Create `frontend/.env`:
```bash
VITE_LIVEKIT_SERVER_URL=wss://digiself-production-uit7o53m.livekit.cloud
VITE_BACKEND_URL=http://localhost:3000
```

> **Note**: You can use the `.env.example` files as templates.

## Running the Application

### Start Backend Server

```bash
cd backend
npm start
```

The backend will start on `http://localhost:3000`.

### Start Frontend Development Server

In a separate terminal:

```bash
cd frontend
npm run dev
```

The frontend will start on `http://localhost:5173`.

## Usage

1. Open your browser to `http://localhost:5173`
2. Enter your **Avatar ID** in the form
3. Click **Start Session**
4. Grant microphone permission when prompted
5. Wait for the avatar to appear. It greets you first
6. Speak into your microphone to talk with the avatar
7. Click **Disconnect** to end the session

## How It Works

1. The backend creates a room with `POST /api/rooms`. The `conversation` object in the request is what makes the avatar talk with the participant
2. The backend waits for the room to be ready and creates a participant token
3. The browser joins the room with the token and publishes the microphone
4. The avatar listens to the microphone and answers. Its video and audio arrive through LiveKit

What the avatar is told (`instructions`) and how it opens the conversation (`greeting`) are set in `CONVERSATION` at the top of `backend/index.js`.

To use your own LLM, speech recognition or voice instead, see the [livekit](../livekit/) sample.

## License

This is a sample/demo application. Please refer to the main project license.
