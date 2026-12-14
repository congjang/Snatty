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

  it("다른 실계정으로 바꾸면 이전 계정 기록은 화면에서 내리고 A의 보관 영역에 남긴다", async () => {
    const { store, session } = await fresh();
    session.loginAs("a@example.com");
    await store.saveRecord({ text: "A의 기록" });
    session.loginAs("b@example.com");
    store.invalidateRecordsCache();
    expect(store.getRecords()).toEqual([]);
    expect(store.getStashedSummary("a@example.com").total).toBe(1);
    expect(store.getStashedSummary("b@example.com").total).toBe(0);
  });
});

describe("logout — 이 기기 기록 유지 (2026-12-14 PO 결정 7)", () => {
  it("로그아웃하면 기록을 지우지 않고 계정 보관 영역으로 옮겨 게스트 화면에는 보이지 않는다", async () => {
    const { store, session } = await fresh();
    session.loginAs("me@example.com");
    await store.saveRecord({ text: "올리지 못한 기록" });
    session.logout();
    store.invalidateRecordsCache();
    expect(store.getRecords()).toEqual([]);
    expect(session.getSignedInEmail()).toBeNull();
    expect(store.getStashedSummary("me@example.com")).toEqual({ total: 1, unsynced: 1 });
  });

  it("같은 계정으로 다시 로그인해 불러오면 기록이 돌아오고 보관 영역은 비워진다", async () => {
    const { store, session } = await fresh();
    session.loginAs("me@example.com");
    await store.saveRecord({ text: "어제 기록" });
    session.logout();
    session.loginAs("me@example.com");
    expect(await store.restoreStashedRecords("me@example.com")).toBe(1);
    store.invalidateRecordsCache();
    expect(store.getRecords().map((r) => r.text)).toEqual(["어제 기록"]);
    expect(store.getStashedSummary("me@example.com").total).toBe(0);
  });

  it("로그아웃 후 게스트로 쓴 기록과 불러온 기록이 합쳐지고 중복되지 않는다", async () => {
    const { store, session } = await fresh();
    session.loginAs("me@example.com");
    await store.saveRecord({ text: "계정 기록" });
    session.logout();
    await store.saveRecord({ text: "게스트 기록" });
    session.loginAs("me@example.com");
    await store.restoreStashedRecords("me@example.com");
    await store.restoreStashedRecords("me@example.com"); // 두 번 불러도 중복 없음
    store.invalidateRecordsCache();
    expect(store.getRecords().map((r) => r.text).sort()).toEqual(["게스트 기록", "계정 기록"]);
  });

  it("이 기기 기록 삭제는 현재 기록과 모든 보관분을 지운다", async () => {
    const { store, session } = await fresh();
    session.loginAs("me@example.com");
    await store.saveRecord({ text: "계정 기록" });
    session.logout();
    await store.saveRecord({ text: "게스트 기록" });
    expect(store.getDeviceRecordsSummary().total).toBe(2);
    store.clearDeviceRecords();
    store.invalidateRecordsCache();
    expect(store.getRecords()).toEqual([]);
    expect(store.getDeviceRecordsSummary()).toEqual({ total: 0, unsynced: 0 });
  });
});
