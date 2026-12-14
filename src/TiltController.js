export class TiltController {
  constructor(onChange = () => {}) {
    this.onChange = onChange; this.enabled = false; this.supported = 'DeviceOrientationEvent' in window; this.calibration = 0; this.gamma = 0; this.sensitivity = 1; this.listener = this.handle.bind(this);
  }

  async enable() {
    if (!this.supported) throw new Error('Motion sensors are not available on this device.');
    const api = window.DeviceOrientationEvent;
    if (typeof api.requestPermission === 'function') {
      const result = await api.requestPermission();
      if (result !== 'granted') throw new Error('Motion access was not allowed.');
    }
    this.enabled = true; this.gamma = 0; this.calibration = null;
    window.addEventListener('deviceorientation', this.listener, true);
    return true;
  }

  disable() { this.enabled = false; window.removeEventListener('deviceorientation', this.listener, true); this.onChange(0); }
  calibrate() { if (Number.isFinite(this.gamma)) this.calibration = this.gamma; }
  setSensitivity(value) { this.sensitivity = value; }

  handle(event) {
    if (!this.enabled || !Number.isFinite(event.gamma)) return;
    this.gamma = event.gamma;
    if (this.calibration === null) this.calibration = event.gamma;
    const orientation = screen.orientation?.angle || window.orientation || 0;
    const direction = Math.abs(orientation) === 90 ? -1 : 1;
    const value = Math.max(-1, Math.min(1, ((event.gamma - this.calibration) * direction / 27) * this.sensitivity));
    this.onChange(value);
  }
}
