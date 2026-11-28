/** The sound played with new-log pop-ups (DEC-069), supplied by the owner. */
const SOUND_PATH = '/sounds/new-log.wav';

let audio: HTMLAudioElement | null = null;

export function playNotificationSound(): void {
  if (typeof Audio === 'undefined') return;
  audio ??= new Audio(SOUND_PATH);
  audio.currentTime = 0;
  // Browsers refuse sound until the person has clicked or typed on the page since it loaded. The
  // pop-up still shows, so a refusal is left silent.
  audio.play()?.catch(() => undefined);
}
