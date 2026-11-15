import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent, Track, createLocalAudioTrack, type LocalAudioTrack } from 'livekit-client';
import { LIVEKIT_SERVER_URL, BACKEND_URL } from './config';

export default function App() {
  const [avatarId, setAvatarId] = useState('');
  const [status, setStatus] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roomRef = useRef<Room | null>(null);
  const microphoneRef = useRef<LocalAudioTrack | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const handleConnect = async () => {
    setIsConnecting(true);
    setError(null);

    try {
      // 1. Open the microphone first. The browser may ask for permission here, and the
      //    avatar greets you as soon as it hears the microphone.
      setStatus('Opening microphone...');
      const microphone = await createLocalAudioTrack();
      microphoneRef.current = microphone;

      // 2. Ask the backend to start a conversation. It creates the room and returns
      //    a token to join it with. The avatar takes a little while to get ready.
      setStatus('Starting avatar...');
      const response = await fetch(`${BACKEND_URL}/api/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar_id: avatarId }),
      });
      const session = await response.json();
      if (!response.ok) {
        throw new Error(session.error || 'Failed to start the session');
      }

      // 3. Join the room and show the avatar's video and audio as they arrive.
      setStatus('Connecting...');
      const room = new Room();
      roomRef.current = room;
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Video && videoRef.current) {
          track.attach(videoRef.current);
        }
        if (track.kind === Track.Kind.Audio && audioRef.current) {
          track.attach(audioRef.current);
        }
      });
      room.on(RoomEvent.Disconnected, handleDisconnect);
      await room.connect(LIVEKIT_SERVER_URL, session.token);

      // 4. Publish the microphone. The avatar starts listening, greets you and
      //    answers what you say.
      await room.localParticipant.publishTrack(microphone);

      setIsConnected(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
      handleDisconnect();
    } finally {
      setIsConnecting(false);
      setStatus('');
    }
  };

  // Leaving the room ends the conversation. Also runs when the room is closed from
  // the server side; the ref is cleared first because disconnecting fires this again.
  function handleDisconnect() {
    const room = roomRef.current;
    roomRef.current = null;
    room?.disconnect();
    microphoneRef.current?.stop();
    microphoneRef.current = null;
    setIsConnected(false);
  }

  // Leave the room when the page is closed
  useEffect(() => handleDisconnect, []);

  return (
    <div style={{ padding: '40px', maxWidth: '640px', margin: '0 auto', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ marginBottom: '24px' }}>Quick Start</h1>

      {!isConnected && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '400px' }}>
          <div>
            <label htmlFor="avatarId" style={{ display: 'block', marginBottom: '4px', fontSize: '14px', fontWeight: '500' }}>
              Avatar ID *
            </label>
            <input
              id="avatarId"
              type="text"
              placeholder="Avatar ID"
              value={avatarId}
              onChange={(e) => setAvatarId(e.target.value)}
              disabled={isConnecting}
              style={{ width: '100%', padding: '8px', fontSize: '14px', border: '1px solid #ccc', borderRadius: '4px', boxSizing: 'border-box' }}
            />
          </div>

          <button
            onClick={handleConnect}
            disabled={isConnecting || !avatarId.trim()}
            style={{
              marginTop: '8px',
              padding: '12px',
              fontSize: '16px',
              fontWeight: '500',
              backgroundColor: isConnecting || !avatarId.trim() ? '#ccc' : '#007bff',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: isConnecting || !avatarId.trim() ? 'not-allowed' : 'pointer',
            }}
          >
            {isConnecting ? status : 'Start Session'}
          </button>

          {error && (
            <div style={{ marginTop: '8px', padding: '8px', backgroundColor: '#ffe7e7', color: '#d00', borderRadius: '4px', fontSize: '14px' }}>
              {error}
            </div>
          )}
        </div>
      )}

      {/* The avatar. The elements stay mounted so that tracks can be attached as soon as they arrive. */}
      <div style={{ display: isConnected ? 'block' : 'none' }}>
        <video ref={videoRef} autoPlay playsInline style={{ width: '100%', borderRadius: '8px', background: '#000' }} />
        <audio ref={audioRef} autoPlay />
        <button onClick={handleDisconnect} style={{ marginTop: '12px', padding: '8px 16px', fontSize: '14px', cursor: 'pointer' }}>
          Disconnect
        </button>
      </div>
    </div>
  );
}
