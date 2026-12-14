/**
 * 계정 정책 ③: 게스트 → 첫 로그인 시 로컬 기록을 지우지 않는다.
 * 실계정 A → 실계정 B 전환은 기존대로 지운다(공유 기기 노출 방지).
 */
import { describe, it, expect, beforeEach, vi } from "vitest";

function createLocalStorageMock() {
  let store: Record<string, string> = {};
  return {
    getItem: (k: string) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
    key: (i: number) => Object.keys(store)[i] ?? null,
    get length() {
      return Object.keys(store).length;
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("window", {
    localStorage: createLocalStorageMock(),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal("navigator", {});
  vi.stubEnv("NEXT_PUBLIC_DEV_EMAIL", "");
});

async function fresh() {
  vi.resetModules();
  const store = await import("./recordsStore");
  const session = await import("./session");
  return { store, session };
}

describe("loginAs — 게스트 기록 보존", () => {
  it("게스트로 쓴 기록은 첫 로그인 후에도 남는다", async () => {
    const { store, session } = await fresh();
    session.ensureIdentityConsistency(); // 앱 첫 실행 — 게스트 마커
    await store.saveRecord({ text: "게스트 기록" });
    session.loginAs("me@example.com");
    store.invalidateRecordsCache();
    expect(store.getRecords().map((r) => r.text)).toEqual(["게스트 기록"]);
    expect(session.getSignedInEmail()).toBe("me@example.com");
  });

  it("다른 실계정으로 바꾸면 이전 계정 기록은 지운다", async () => {
    const { store, session } = await fresh();
    session.loginAs("a@example.com");
    await store.saveRecord({ text: "A의 기록" });
    session.loginAs("b@example.com");
    store.invalidateRecordsCache();
    expect(store.getRecords()).toEqual([]);
  });
});
