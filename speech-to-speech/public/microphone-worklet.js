// Turns the microphone's audio into 16-bit PCM and hands it to the page in pieces of 20 ms.
class MicrophoneProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // 20 ms at the audio context's sample rate
    this.piece = new Int16Array(Math.round(sampleRate / 50));
    this.filled = 0;
  }

  process(inputs) {
    const samples = inputs[0][0];
    if (!samples) return true;
    for (const sample of samples) {
      this.piece[this.filled++] = Math.max(-1, Math.min(1, sample)) * 32767;
      if (this.filled === this.piece.length) {
        this.port.postMessage(this.piece.slice().buffer);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor('microphone', MicrophoneProcessor);
