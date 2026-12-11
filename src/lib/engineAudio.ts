import { getCylinderCount } from '../simulation/engineMath';
import type { EngineConfig } from '../store/useStudioStore';

class EngineAudioSynth {
  private ctx: AudioContext | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private turboGain: GainNode | null = null;
  private running = false;

  start() {
    if (this.running) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 340;
    this.filter.Q.value = 3.2;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.08;

    this.oscPrimary = this.ctx.createOscillator();
    this.oscPrimary.type = 'sawtooth';
    this.oscPrimary.frequency.value = 60;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 30;

    this.turboOsc = this.ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 1800;

    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0;

    this.oscPrimary.connect(this.filter);
    this.oscSub.connect(this.filter);
    this.filter.connect(this.masterGain);
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.oscPrimary.start();
    this.oscSub.start();
    this.turboOsc.start();
    this.running = true;
  }

  update(rpm: number, throttle: number, engine: EngineConfig, active: boolean) {
    if (!this.running || !this.ctx || !this.oscPrimary || !this.oscSub || !this.filter || !this.masterGain || !this.turboOsc || !this.turboGain) {
      return;
    }

    if (this.ctx.state === 'suspended' && active) {
      void this.ctx.resume();
    }

    const cyls = getCylinderCount(engine.layout);
    // 4-stroke firing frequency: (RPM / 60) * (cylinders / 2)
    const firingHz = Math.max(22, (rpm / 60) * (cyls / 2));
    const now = this.ctx.currentTime;

    this.oscPrimary.frequency.setTargetAtTime(firingHz, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(firingHz * 0.5, now, 0.03);

    const cutoff = 180 + (rpm / engine.redlineRpm) * 950 + throttle * 420;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.04);

    const targetGain = active ? 0.04 + throttle * 0.06 : 0;
    this.masterGain.gain.setTargetAtTime(targetGain, now, 0.05);

    // Subtle turbocharger spool whistle above 2500 RPM
    if (engine.aspiration !== 'na' && rpm > 2400 && active) {
      const spool = Math.min(1, (rpm - 2400) / 4500) * throttle;
      this.turboOsc.frequency.setTargetAtTime(1600 + spool * 2600, now, 0.05);
      this.turboGain.gain.setTargetAtTime(spool * 0.025, now, 0.06);
    } else {
      this.turboGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  stop() {
    if (!this.running) return;
    try {
      this.oscPrimary?.stop();
      this.oscSub?.stop();
      this.turboOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.oscPrimary = null;
    this.oscSub = null;
    this.turboOsc = null;
    this.filter = null;
    this.masterGain = null;
    this.turboGain = null;
    this.running = false;
  }
}

export const engineAudio = new EngineAudioSynth();
