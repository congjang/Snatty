"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
/** 이번에 고른 값. 저장에 실패해도(용량 초과·프라이빗 모드 등) 선택이 바로 반영되도록 저장소보다 먼저 읽는다 */
const memory = new Map<string, string>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function storageOf(area: "local" | "session"): Storage {
  return area === "local" ? window.localStorage : window.sessionStorage;
}

function read(area: "local" | "session", key: string): string | null {
  const chosen = memory.get(key);
  if (chosen !== undefined) return chosen;
  try {
    return storageOf(area).getItem(key);
  } catch {
    return null;
  }
}

/**
 * 마지막으로 고른 보기 방식을 기억한다. 저장된 값이 options에 없으면 기본값을 쓴다.
 * - `local`: 앱을 다시 열어도 유지
 * - `session`: 앱을 닫으면 기본값으로 돌아감
 */
export function useStoredChoice<T extends string>(
  area: "local" | "session",
  key: string,
  options: readonly T[],
  fallback: T,
): [T, (next: T) => void] {
  const stored = useSyncExternalStore(
    subscribe,
    () => read(area, key),
    () => null,
  );
  const value = options.find((option) => option === stored) ?? fallback;

  const setValue = useCallback(
    (next: T) => {
      memory.set(key, next);
      try {
        storageOf(area).setItem(key, next);
      } catch {
        // 저장하지 못해도 메모리 값으로 동작한다
      }
      listeners.forEach((notify) => notify());
    },
    [area, key],
  );

  return [value, setValue];
}
