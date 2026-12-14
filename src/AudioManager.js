export class AudioManager {
  constructor() {
    this.ctx = null; this.master = null; this.engineGain = null; this.engineOsc = null; this.hornGain = null; this.hornOsc = null; this.noiseGain = null;
    this.volume = 0.5; this.musicVolume = 0.16; this.started = false;
  }

  start() {
    if (this.started) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      const engineFilter = this.ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 380;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.035;
      this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(this.master); this.engineOsc.start();
      this.hornOsc = this.ctx.createOscillator(); this.hornOsc.type = 'square'; this.hornOsc.frequency.value = 320;
      this.hornGain = this.ctx.createGain(); this.hornGain.gain.value = 0; this.hornOsc.connect(this.hornGain).connect(this.master); this.hornOsc.start();
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const channel = buffer.getChannelData(0); for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * 0.35;
      const noise = this.ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      const low = this.ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 180;
      this.ambience = this.ctx.createGain(); this.ambience.gain.value = this.musicVolume * 0.035; noise.connect(low).connect(this.ambience).connect(this.master); noise.start();
      this.musicOut = this.ctx.createGain(); this.musicOut.gain.value = this.musicVolume * 0.018; this.musicOut.connect(this.master);
      this.musicOscillators = [110, 164.81, 220].map((frequency, index) => {
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = frequency; gain.gain.value = [0.42, 0.24, 0.14][index];
        osc.connect(gain).connect(this.musicOut); osc.start(); return osc;
      });
      this.tireGain = this.ctx.createGain(); this.tireGain.gain.value = 0;
      const tire = this.ctx.createBufferSource(); tire.buffer = buffer; tire.loop = true; const tireFilter = this.ctx.createBiquadFilter(); tireFilter.type = 'bandpass'; tireFilter.frequency.value = 1200; tireFilter.Q.value = 0.5; tire.connect(tireFilter).connect(this.tireGain).connect(this.master); tire.start();
      this.started = true;
    } catch { this.ctx = null; }
  }

  updateEngine(rpm, throttle, speed, skidding) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(40 + rpm / 12, now, 0.09);
    this.engineGain.gain.setTargetAtTime(0.018 + (throttle ? 0.048 : Math.min(speed / 1300, 0.02)), now, 0.12);
    this.tireGain.gain.setTargetAtTime(skidding ? Math.min(0.08, speed / 500) : 0, now, 0.08);
  }

  horn(on) { if (!this.ctx || !this.hornGain) return; this.hornGain.gain.setTargetAtTime(on ? 0.08 : 0, this.ctx.currentTime, 0.04); }
  gearShift() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(540, now); osc.frequency.exponentialRampToValueAtTime(260, now + 0.11);
    gain.gain.setValueAtTime(0.055, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14); osc.connect(gain).connect(this.master); osc.start(); osc.stop(now + 0.15);
  }
  collision() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain(); osc.type = 'triangle'; osc.frequency.setValueAtTime(180, this.ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(52, this.ctx.currentTime + 0.24);
    gain.gain.setValueAtTime(0.11, this.ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.28); osc.connect(gain).connect(this.master); osc.start(); osc.stop(this.ctx.currentTime + 0.3);
  }
  setVolume(value) { this.volume = value; if (this.master) this.master.gain.setTargetAtTime(value, this.ctx.currentTime, 0.08); }
  setMusic(value) {
    this.musicVolume = value;
    if (!this.ctx) return;
    if (this.ambience) this.ambience.gain.setTargetAtTime(value * 0.035, this.ctx.currentTime, 0.08);
    if (this.musicOut) this.musicOut.gain.setTargetAtTime(value * 0.018, this.ctx.currentTime, 0.08);
  }
}
