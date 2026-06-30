/*
 * I -- procedural chiptune audio engine.
 * Everything here is synthesized with oscillators/noise buffers,
 * no external sound files. Mirrors the "Adlib / Pro Audio Spectrum /
 * Roland Sound Canvas" bullet point the podcast hosts laughed about.
 */
(function (global) {
  const NOTE_BASE = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };

  function noteFreq(name) {
    if (!name) return 0;
    const m = /^([A-G]#?)(\d)$/.exec(name);
    if (!m) return 0;
    const semis = NOTE_BASE[m[1]] + (parseInt(m[2], 10) - 4) * 12;
    return 440 * Math.pow(2, semis / 12);
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.ready = false;
      this.currentSong = null;
      this.songTimer = null;
      this.noiseBuffer = null;
    }

    init() {
      if (this.ready) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.35;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.6;
      this.sfxGain.connect(this.master);

      this._buildNoiseBuffer();
      this.ready = true;
    }

    _buildNoiseBuffer() {
      const len = this.ctx.sampleRate * 1.0;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    }

    // ---- low level voices -------------------------------------------------
    _tone(freq, t0, dur, type, gainVal, dest, glideTo) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t0);
      if (glideTo) osc.frequency.linearRampToValueAtTime(glideTo, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainVal, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(dest || this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
      return osc;
    }

    _noise(t0, dur, gainVal, dest, filterFreq) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let node = src;
      if (filterFreq) {
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = filterFreq;
        src.connect(f);
        node = f;
      }
      node.connect(g);
      g.connect(dest || this.sfxGain);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    // ---- sound effects ------------------------------------------------
    sfx(name) {
      if (!this.ready) return;
      this.resume();
      const t = this.ctx.currentTime;
      switch (name) {
        case 'select':
          this._tone(660, t, 0.06, 'square', 0.18);
          this._tone(990, t + 0.05, 0.08, 'square', 0.16);
          break;
        case 'confirm':
          this._tone(440, t, 0.07, 'square', 0.2);
          this._tone(880, t + 0.06, 0.12, 'square', 0.2);
          break;
        case 'hit':
          this._noise(t, 0.08, 0.35, null, 1800);
          this._tone(180, t, 0.06, 'square', 0.2);
          break;
        case 'hurt':
          this._tone(220, t, 0.18, 'sawtooth', 0.25, null, 90);
          break;
        case 'pickup':
          this._tone(523, t, 0.06, 'square', 0.2);
          this._tone(659, t + 0.05, 0.06, 'square', 0.2);
          this._tone(784, t + 0.1, 0.1, 'square', 0.2);
          break;
        case 'drop':
          this._tone(300, t, 0.2, 'triangle', 0.18, null, 120);
          break;
        case 'timeblast':
          this._noise(t, 0.5, 0.3, null, 2200);
          this._tone(140, t, 0.5, 'sawtooth', 0.25, null, 1200);
          break;
        case 'shatter':
          this._noise(t, 0.18, 0.3, null, 3500);
          this._tone(800, t, 0.1, 'square', 0.15, null, 200);
          break;
        case 'glitch':
          for (let i = 0; i < 5; i++) {
            const tt = t + i * 0.035;
            this._tone(200 + Math.random() * 1600, tt, 0.03, 'square', 0.12);
          }
          break;
        case 'error':
          this._tone(160, t, 0.25, 'square', 0.22, null, 80);
          break;
        case 'door':
          this._tone(150, t, 0.3, 'sine', 0.15, null, 250);
          break;
        case 'death':
          this._tone(400, t, 0.6, 'sawtooth', 0.25, null, 40);
          this._noise(t + 0.1, 0.4, 0.2, null, 800);
          break;
        case 'win':
          [523, 659, 784, 1047].forEach((f, i) => this._tone(f, t + i * 0.12, 0.18, 'square', 0.2));
          break;
        case 'powerup':
          for (let i = 0; i < 8; i++) this._tone(300 + i * 90, t + i * 0.03, 0.06, 'square', 0.15);
          break;
        case 'jump':
          this._tone(300, t, 0.12, 'square', 0.18, null, 600);
          break;
        case 'tick':
          this._tone(1200, t, 0.03, 'square', 0.08);
          break;
        case 'dragon':
          this._tone(120, t, 0.5, 'sawtooth', 0.25, null, 500);
          this._noise(t, 0.5, 0.15, null, 600);
          break;
      }
    }

    // ---- step-sequenced chiptune music ---------------------------------
    // pattern: { tempo, lead:[note,len][], bass:[note,len][], wave, loop }
    playSong(pattern) {
      if (!this.ready) return;
      this.stopSong();
      this.currentSong = pattern;
      const ctx = this.ctx;
      let leadIdx = 0, bassIdx = 0;
      let nextLeadTime = ctx.currentTime + 0.05;
      let nextBassTime = ctx.currentTime + 0.05;
      const stepDur = 60 / pattern.tempo / 2; // 8th notes

      const scheduleAheadTime = 0.25;

      const tick = () => {
        if (this.currentSong !== pattern) return;
        const now = ctx.currentTime;
        while (nextLeadTime < now + scheduleAheadTime) {
          const step = pattern.lead[leadIdx % pattern.lead.length];
          const freq = noteFreq(step[0]);
          const dur = stepDur * step[1] * 0.92;
          if (freq) this._tone(freq, nextLeadTime, dur, pattern.wave || 'square', 0.16, this.musicGain);
          nextLeadTime += stepDur * step[1];
          leadIdx++;
        }
        if (pattern.bass) {
          while (nextBassTime < now + scheduleAheadTime) {
            const step = pattern.bass[bassIdx % pattern.bass.length];
            const freq = noteFreq(step[0]);
            const dur = stepDur * step[1] * 0.9;
            if (freq) this._tone(freq, nextBassTime, dur, 'triangle', 0.18, this.musicGain);
            nextBassTime += stepDur * step[1];
            bassIdx++;
          }
        }
        this.songTimer = setTimeout(tick, 60);
      };
      tick();
    }

    stopSong() {
      this.currentSong = null;
      if (this.songTimer) clearTimeout(this.songTimer);
      this.songTimer = null;
    }
  }

  global.AudioEngine = AudioEngine;
  global.I_AUDIO = new AudioEngine();

  // ---- Songs, named after in-game zones (callbacks to the transcript) ----
  global.SONGS = {
    title: {
      tempo: 140, wave: 'square',
      lead: [['E5',1],['G5',1],['B5',1],['E6',1],['D6',1],['B5',1],['G5',1],['D5',1],
             ['E5',1],['G5',1],['B5',1],['E6',1],['F#6',1],['E6',1],['B5',1],['G5',1]],
      bass: [['E3',2],['E3',2],['C3',2],['C3',2],['G2',2],['G2',2],['D3',2],['D3',2]]
    },
    cyberpunk: {
      tempo: 168, wave: 'sawtooth',
      lead: [['A4',1],['A4',1],['C5',1],['A4',1],['G4',1],['G4',1],['A4',1],['E4',1],
             ['A4',1],['A4',1],['C5',1],['E5',1],['D5',1],['C5',1],['A4',1],['G4',1]],
      bass: [['A2',1],['A2',1],['A2',1],['A2',1],['G2',1],['G2',1],['G2',1],['G2',1]]
    },
    fantasy: {
      tempo: 110, wave: 'triangle',
      lead: [['D4',2],['F4',1],['A4',1],['D5',2],['A4',1],['F4',1],
             ['C4',2],['E4',1],['G4',1],['C5',2],['G4',1],['E4',1]],
      bass: [['D3',2],['D3',2],['A2',2],['A2',2],['C3',2],['C3',2],['G2',2],['G2',2]]
    },
    antigrav: {
      tempo: 200, wave: 'square',
      lead: [['C5',1],['B4',1],['C5',1],['F#4',1],['C5',1],['B4',1],['C5',1],['F#4',1]],
      bass: [['F#2',1],['C3',1],['F#2',1],['C3',1],['F#2',1],['C3',1],['F#2',1],['C3',1]]
    },
    shrink: {
      tempo: 90, wave: 'sine',
      lead: [['C5',2],['E5',2],['G5',2],['C6',2],['G5',2],['E5',2]],
      bass: [['C3',4],['G2',4]]
    },
    boss: {
      tempo: 150, wave: 'sawtooth',
      lead: [['E4',1],['E4',1],['F4',1],['G4',1],['G4',1],['F4',1],['E4',1],['D4',1],
             ['C4',1],['C4',1],['D4',1],['E4',1],['D4',2],['C4',2]],
      bass: [['E2',1],['E2',1],['E2',1],['E2',1],['C2',1],['C2',1],['C2',1],['C2',1]]
    },
    dwarf: {
      tempo: 175, wave: 'square',
      lead: [['A3',1],['C4',1],['E4',1],['A4',1],['G4',1],['E4',1],['C4',1],['A3',1],
             ['A3',1],['C4',1],['E4',1],['G4',1],['F4',1],['E4',1],['D4',1],['C4',1]],
      bass: [['A2',2],['A2',2],['F2',2],['F2',2]]
    },
    ending: {
      tempo: 100, wave: 'triangle',
      lead: [['C5',2],['B4',1],['A4',1],['G4',2],['E4',2],['C5',4]],
      bass: [['C3',4],['G2',4],['A2',4],['E2',4]]
    }
  };
})(window);
