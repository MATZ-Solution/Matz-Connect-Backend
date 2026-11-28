/**
 * A short, soft "ting" for a saved entry (DEC-064). Made in the browser from two tones, so there is
 * no sound file to load or license. Sound is a nicety: if the browser has none, or refuses it,
 * nothing else is affected.
 */
let context: AudioContext | null = null;

/** Two partials an octave and a fifth apart ring like a small bell. */
const PARTIALS = [
  { frequency: 1318.5, volume: 0.09, seconds: 0.55 },
  { frequency: 1975.5, volume: 0.045, seconds: 0.35 },
] as const;
const ATTACK_SECONDS = 0.006;
/** An exponential ramp cannot end at zero. */
const SILENCE = 0.0001;

/**
 * Call from the tap or key press that saves: browsers, iPhones especially, only let a page make
 * sound once the person has done something.
 */
export function primeChime(): void {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  if (context.state === 'suspended') {
    // Refused is fine: the chime is then simply silent.
    context.resume().catch(() => undefined);
  }
}

export function playChime(): void {
  if (!context || context.state !== 'running') return;
  const now = context.currentTime;
  for (const { frequency, volume, seconds } of PARTIALS) {
    const tone = context.createOscillator();
    const level = context.createGain();
    tone.type = 'sine';
    tone.frequency.value = frequency;
    level.gain.setValueAtTime(SILENCE, now);
    level.gain.exponentialRampToValueAtTime(volume, now + ATTACK_SECONDS);
    level.gain.exponentialRampToValueAtTime(SILENCE, now + seconds);
    tone.connect(level).connect(context.destination);
    tone.start(now);
    tone.stop(now + seconds);
  }
}
