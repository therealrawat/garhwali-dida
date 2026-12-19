import type { NetworkPhase, SpeechBubble } from './types';

export interface NetworkSpeechSnapshot {
  text: string;
  xPct: number; // 0..100 inside game canvas frame
  yPct: number; // 0..100 inside game canvas frame
  accent: SpeechBubble['accent'];
}

export interface NetworkHudOverlayState {
  phase: NetworkPhase;
  stage: number;
  signalBars: 0 | 1 | 2 | 3;
  downloadPct: number; // integer 0..100
  batteryPct: number; // integer 0..100
  armRaised: boolean;
  fumbled: boolean;
  speech: NetworkSpeechSnapshot | null;
}

export interface NetworkControlActions {
  start: () => void;
  setMoveLeft: (active: boolean) => void;
  setMoveRight: (active: boolean) => void;
  setArmRaised: (active: boolean) => void;
}

type Listener = (state: NetworkHudOverlayState) => void;

const DEFAULT_STATE: NetworkHudOverlayState = {
  phase: 'idle',
  stage: 1,
  signalBars: 0,
  downloadPct: 0,
  batteryPct: 100,
  armRaised: false,
  fumbled: false,
  speech: null,
};

let currentState: NetworkHudOverlayState = DEFAULT_STATE;
let activeControls: NetworkControlActions | null = null;
const listeners = new Set<Listener>();

export function getNetworkHudState(): NetworkHudOverlayState {
  return currentState;
}

export function subscribeNetworkHud(listener: Listener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export function publishNetworkHud(next: NetworkHudOverlayState): void {
  currentState = next;
  for (const listener of listeners) {
    listener(next);
  }
}

export function registerNetworkControls(actions: NetworkControlActions | null): void {
  activeControls = actions;
}

export function getNetworkControls(): NetworkControlActions | null {
  return activeControls;
}

export function resetNetworkHud(): void {
  publishNetworkHud(DEFAULT_STATE);
}
