/**
 * Alerts for orders placed on the storefront: finding the new ones between two
 * polls of the order list, and the chime that announces them.
 */

import type { Order } from "./orders";

/** The online orders of `current` that were not in `known`, oldest first. */
export function newOrders(current: readonly Order[], known: ReadonlySet<string>): Order[] {
  return current.filter((order) => !known.has(order.order_number)).reverse();
}

export const ALERT_SOUND_KEY = "techlium.orderAlerts.sound";

export function readSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(ALERT_SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(ALERT_SOUND_KEY, enabled ? "on" : "off");
  } catch {
    // the choice just does not outlive the tab
  }
}

let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) return null;
  context ??= new Constructor();
  return context;
}

/** Whether the browser lets the chime play right now (it does not before the first real click or tap). */
export function isAlertSoundReady(): boolean {
  return context?.state === "running";
}

/**
 * Browsers keep audio locked until the page has had a real click, tap or key press: call this from
 * one. A silent sound is played too, because iOS Safari only unlocks once something has been played
 * inside the gesture. Resolves to whether the sound is now allowed.
 */
export async function unlockAlertSound(): Promise<boolean> {
  const audio = audioContext();
  if (!audio) return false;

  try {
    if (audio.state === "suspended") await audio.resume();
    const source = audio.createBufferSource();
    source.buffer = audio.createBuffer(1, 1, 22050);
    source.connect(audio.destination);
    source.start(0);
  } catch {
    return false;
  }

  return audio.state === "running";
}

/** A short two-note chime, played twice so it is noticed from across the room. Resolves to whether it could play. */
export async function playAlertSound(): Promise<boolean> {
  const audio = audioContext();
  if (!audio) return false;

  try {
    if (audio.state === "suspended") await audio.resume();
  } catch {
    return false;
  }
  if (audio.state !== "running") return false;

  const notes: [number, number][] = [
    [880, 0],
    [1175, 0.18],
    [880, 0.7],
    [1175, 0.88],
  ];
  for (const [frequency, offset] of notes) {
    const start = audio.currentTime + offset;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.35);
  }

  return true;
}
