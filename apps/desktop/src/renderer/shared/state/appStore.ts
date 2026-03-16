import { useSyncExternalStore } from "react";
import type { SetStateAction } from "react";

import type { AppState, DesktopUpdateState } from "@essaysaver/contracts";

import { initialAppState, initialDesktopUpdateState } from "./initialAppState";

type RendererStoreState = {
  persisted: AppState;
  desktopUpdate: DesktopUpdateState;
};

type Listener = () => void;

const listeners = new Set<Listener>();

let state: RendererStoreState = {
  persisted: initialAppState,
  desktopUpdate: initialDesktopUpdateState,
};

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function updateStore(nextState: RendererStoreState) {
  if (nextState === state) {
    return;
  }

  state = nextState;
  emitChange();
}

function resolveNextPersistedState(
  nextState: SetStateAction<AppState>,
  currentState: AppState,
): AppState {
  return typeof nextState === "function"
    ? (nextState as (currentState: AppState) => AppState)(currentState)
    : nextState;
}

function resolveNextDesktopUpdateState(
  nextState: SetStateAction<DesktopUpdateState>,
  currentState: DesktopUpdateState,
): DesktopUpdateState {
  return typeof nextState === "function"
    ? (nextState as (currentState: DesktopUpdateState) => DesktopUpdateState)(currentState)
    : nextState;
}

export function getPersistedState() {
  return state.persisted;
}

export function getDesktopUpdateState() {
  return state.desktopUpdate;
}

export function setPersistedState(nextState: SetStateAction<AppState>) {
  const nextPersistedState = resolveNextPersistedState(nextState, state.persisted);
  if (nextPersistedState === state.persisted) {
    return;
  }

  updateStore({
    ...state,
    persisted: nextPersistedState,
  });
}

export function replacePersistedState(nextState: AppState) {
  setPersistedState(nextState);
}

export function setDesktopUpdateState(nextState: SetStateAction<DesktopUpdateState>) {
  const nextDesktopUpdateState = resolveNextDesktopUpdateState(nextState, state.desktopUpdate);
  if (nextDesktopUpdateState === state.desktopUpdate) {
    return;
  }

  updateStore({
    ...state,
    desktopUpdate: nextDesktopUpdateState,
  });
}

export function replaceDesktopUpdateState(nextState: DesktopUpdateState) {
  setDesktopUpdateState(nextState);
}

export function resetRendererStore() {
  updateStore({
    persisted: initialAppState,
    desktopUpdate: initialDesktopUpdateState,
  });
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRendererStore<T>(selector: (storeState: RendererStoreState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}
