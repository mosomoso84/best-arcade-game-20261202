// Synthesised sound: no audio files, every blip is built from oscillators and noise
// buffers at call time. The context is created lazily on the first launch (a user
// gesture), so a headless screenshot run never touches WebAudio.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone({ type = 'square', from, to, duration, volume = 0.2, delay = 0 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise({ duration, volume = 0.25, filterFrom = 1200, filterTo = 80 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterTo), t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(t0);
  }

  // A two-bar loop under play: pulsing bass plus a sparse arp that lifts on the
  // bar the wave number is on. Started on launch, stopped on game over.
  const BASS = [55, 55, 82.4, 61.7];
  const ARP = [440, 523.3, 659.3, 784, 659.3, 523.3];

  function startMusic() {
    if (!ctx || musicTimer) return;
    musicStep = 0;
    musicTimer = setInterval(() => {
      if (!ctx) return;
      const bar = Math.floor(musicStep / 4) % BASS.length;
      tone({ type: 'triangle', from: BASS[bar], duration: 0.22, volume: 0.12 });
      const note = ARP[musicStep % ARP.length];
      if (musicStep % 2 === 0) tone({ type: 'square', from: note, duration: 0.09, volume: 0.035 });
      if (musicStep % 4 === 2) noise({ duration: 0.05, volume: 0.05, filterFrom: 6000, filterTo: 2000 });
      musicStep += 1;
    }, 160);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    /** Called from the launch gesture: opens the context and starts the loop. */
    unlock() {
      if (ensure()) startMusic();
    },
    shoot() {
      tone({ type: 'square', from: 880, to: 220, duration: 0.08, volume: 0.06 });
    },
    explode() {
      noise({ duration: 0.35, volume: 0.3 });
      tone({ type: 'sawtooth', from: 160, to: 40, duration: 0.3, volume: 0.12 });
    },
    bigExplode() {
      noise({ duration: 0.8, volume: 0.45 });
      tone({ type: 'sawtooth', from: 110, to: 28, duration: 0.7, volume: 0.2 });
    },
    /** Pitch climbs with the combo so a long chain audibly lifts. */
    pickup(combo) {
      const base = 660 * Math.pow(1.06, Math.min(combo, 10));
      tone({ type: 'sine', from: base, to: base * 1.5, duration: 0.12, volume: 0.14 });
    },
    hit() {
      noise({ duration: 0.5, volume: 0.4 });
      tone({ type: 'sawtooth', from: 220, to: 55, duration: 0.45, volume: 0.25 });
    },
    waveStart(wave) {
      const root = 330 + (wave % 5) * 30;
      tone({ type: 'triangle', from: root, duration: 0.12, volume: 0.12 });
      tone({ type: 'triangle', from: root * 1.25, duration: 0.12, volume: 0.12, delay: 0.13 });
      tone({ type: 'triangle', from: root * 1.5, duration: 0.2, volume: 0.12, delay: 0.26 });
    },
    gameOver() {
      stopMusic();
      tone({ type: 'sawtooth', from: 330, to: 55, duration: 1.1, volume: 0.2 });
      tone({ type: 'square', from: 165, to: 41, duration: 1.1, volume: 0.1, delay: 0.15 });
    },
  };
}
