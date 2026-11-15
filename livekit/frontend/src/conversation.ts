// Follows a conversation that DigiSelf runs (Default mode) through `conversation_url`,
// the WebSocket returned when a room or bot is created with `conversation`.
// Connecting is optional: the avatar talks whether or not anything is connected.

export interface TranscriptLine {
  id: string;
  role: 'user' | 'avatar';
  text: string;
  /** Whether the text is settled. Lines in progress are still being rewritten. */
  final: boolean;
  /** A number that tells meeting participants apart, when the meeting provides it */
  speaker?: number;
}

interface ConversationEvent {
  type: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: Record<string, any>;
}

/** Applies one conversation event to the transcript and returns the new transcript. */
export function applyConversationEvent(lines: TranscriptLine[], event: ConversationEvent): TranscriptLine[] {
  const { type, payload } = event;
  const upsert = (line: TranscriptLine) =>
    lines.some((l) => l.id === line.id) ? lines.map((l) => (l.id === line.id ? line : l)) : [...lines, line];

  switch (type) {
    // What a participant said. Until `final` is true the text replaces the turn's text so far.
    // A correction of a final text arrives the same way and may not repeat the speaker.
    case 'user.transcript': {
      const speaker = payload.speaker ?? lines.find((l) => l.id === payload.turn_id)?.speaker;
      return upsert({ id: payload.turn_id, role: 'user', text: payload.text, final: payload.final, speaker });
    }
    // Words that turned out not to be speech
    case 'user.transcript.discarded':
      return lines.filter((l) => l.id !== payload.turn_id);

    // The avatar's reply arrives piece by piece, then as a whole
    case 'avatar.reply.started':
      return upsert({ id: payload.reply_id, role: 'avatar', text: '', final: false });
    case 'avatar.reply.delta':
      return lines.map((l) => (l.id === payload.reply_id ? { ...l, text: l.text + payload.text } : l));
    case 'avatar.reply.completed':
      return upsert({ id: payload.reply_id, role: 'avatar', text: payload.text, final: true });
    // A reply taken back before it was said
    case 'avatar.reply.discarded':
      return lines.filter((l) => l.id !== payload.reply_id);

    default:
      return lines;
  }
}

/**
 * Connects to `conversation_url` and reports the transcript whenever it changes.
 * Returns a function that closes the connection.
 */
export function followConversation(
  conversationUrl: string,
  onTranscript: (lines: TranscriptLine[]) => void,
): () => void {
  let lines: TranscriptLine[] = [];
  const ws = new WebSocket(conversationUrl);

  ws.onmessage = (message) => {
    const event: ConversationEvent = JSON.parse(message.data);
    if (event.type === 'error') {
      console.error('[Conversation]', event.payload.code, event.payload.message);
      return;
    }
    const next = applyConversationEvent(lines, event);
    if (next !== lines) {
      lines = next;
      onTranscript(lines);
    }
  };
  ws.onerror = () => console.error('[Conversation] WebSocket error');

  return () => ws.close();
}
