// Simple frontend-only records store backed by localStorage.
// Intentionally minimal so it can be replaced by a real API later.

/**
 * 스키마 버전 관리
 * - 필드 추가/제거/타입 변경 시 CURRENT_SCHEMA_VERSION 을 올리고
 *   migrateRecords() 에 해당 버전 처리를 추가하세요.
 *
 * 버전 히스토리:
 *   1 — 최초 (id, text, createdAt, isTodo?, dueDate?, emotion?, weather?)
 *   2 — synced?: boolean 추가 (서버 동기화 재시도용). 기존 레코드는 재시도 폭주를
 *       막기 위해 synced: true로 간주(서버 동기화 여부는 실제로 불명확하나,
 *       과거엔 재시도 자체가 없었으므로 안전한 기본값).
 */
/** 테스트에서 실제 값과 어긋나지 않게 직접 참조할 수 있도록 export. */
export const CURRENT_SCHEMA_VERSION = 2;
export const META_KEY = "snatty-records-meta-v1";

type StoreMeta = {
  schemaVersion: number;
};

function readMeta(): StoreMeta {
  if (!isBrowser()) return { schemaVersion: CURRENT_SCHEMA_VERSION };
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return { schemaVersion: CURRENT_SCHEMA_VERSION };
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as Record<string, unknown>).schemaVersion === "number"
    ) {
      return { schemaVersion: (parsed as { schemaVersion: number }).schemaVersion };
    }
  } catch {
    // ignore
  }
  return { schemaVersion: CURRENT_SCHEMA_VERSION };
}

function writeMeta(meta: StoreMeta) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

/**
 * 구버전 데이터를 현재 스키마로 마이그레이션합니다.
 * 새 버전 추가 시: switch 문에 case 를 추가하고 CURRENT_SCHEMA_VERSION 을 올리세요.
 */
export function migrateRecords(records: unknown[], fromVersion: number): StoredRecord[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data = records as any[];
  let version = fromVersion;

  // fromVersion이 CURRENT_SCHEMA_VERSION보다 크면(손상된 meta, 또는 이 앱보다 최신
  // 스키마로 쓰인 데이터를 구버전 앱이 여는 롤백 시나리오) 아래 while 루프 조건
  // (version < CURRENT_SCHEMA_VERSION)이 처음부터 거짓이라 한 번도 안 돌고 그대로
  // 통과해버린다 — "알 수 없는 버전은 안전하게 초기화"라는 이 함수의 목적과 정반대로
  // 검증 없이 그대로 반환되던 실제 버그. "낮은 버전 도중 처리 안 된 case를 만나는"
  // 시나리오는 아래 while 루프가 이미 잡아내므로, 여기서는 그 반대 방향만 보강한다.
  if (version > CURRENT_SCHEMA_VERSION) {
    console.warn(
      `[recordsStore] Unknown schema version ${version} (현재 ${CURRENT_SCHEMA_VERSION}보다 높음), resetting records.`,
    );
    return [];
  }

  while (version < CURRENT_SCHEMA_VERSION) {
    switch (version) {
      case 1:
        data = data.map((r) => ({ ...r, synced: true }));
        break;
      default:
        // 알 수 없는 버전: 안전하게 초기화 (데이터 손실 방지보다 무결성 우선)
        console.warn(`[recordsStore] Unknown schema version ${version}, resetting records.`);
        return [];
    }
    version++;
  }

  return data as StoredRecord[];
}

/** 기록 저장 시점 상단 날씨 블록 스냅샷 (OpenWeatherMap + 역지오코딩 결과). */
export type StoredWeatherSnapshot = {
  location: string;
  temp: string;
  extra: string;
  icon: string;
  weatherId?: number;
};

function isStoredWeatherSnapshot(w: unknown): w is StoredWeatherSnapshot {
  if (typeof w !== "object" || w === null) return false;
  const o = w as Record<string, unknown>;
  if (
    typeof o.location !== "string" ||
    typeof o.temp !== "string" ||
    typeof o.extra !== "string" ||
    typeof o.icon !== "string"
  ) {
    return false;
  }
  if (o.weatherId !== undefined && typeof o.weatherId !== "number") return false;
  return true;
}

export type StoredRecord = {
  id: string;
  text: string;
  createdAt: string; // ISO string
  isTodo?: boolean;
  dueDate?: string | null; // YYYY-MM-DD
  /** Emotion icon id from 기록하기 (optional for older records). */
  emotion?: string;
  /** 저장 시점 날씨 (optional). */
  weather?: StoredWeatherSnapshot;
  /** 서버(Fastify) 동기화 성공 여부. false/undefined면 재시도 대상. */
  synced?: boolean;
};

export const STORAGE_KEY = "snatty-records-v1";

/**
 * 2026-08-14 서비스명 개편(remind → snatty)으로 localStorage 키가 바뀜.
 * 새 키가 비어있고 예전 키에 데이터가 남아있으면 1회 그대로 옮겨온 뒤 예전 키는 지운다 —
 * CLAUDE.md §5-2(localStorage 키 변경 시 마이그레이션 로직 필수) 준수. 실패해도 이후
 * readRaw()가 그냥 빈 배열로 안전하게 폴백하므로 데이터가 깨지지는 않는다.
 */
export const LEGACY_STORAGE_KEY = "remind-records-v1";
export const LEGACY_META_KEY = "remind-records-meta-v1";

function isBrowser() {
  return typeof window !== "undefined";
}

function migrateLegacyServiceNameKeys() {
  if (!isBrowser()) return;
  try {
    if (window.localStorage.getItem(STORAGE_KEY) !== null) return; // 이미 마이그레이션됨 또는 신규 사용자
    const legacyRecords = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRecords === null) return; // 옮길 예전 데이터 없음
    window.localStorage.setItem(STORAGE_KEY, legacyRecords);
    const legacyMeta = window.localStorage.getItem(LEGACY_META_KEY);
    if (legacyMeta !== null) window.localStorage.setItem(META_KEY, legacyMeta);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_META_KEY);
  } catch {
    // ignore
  }
}
migrateLegacyServiceNameKeys();

function validateRecord(item: unknown): item is StoredRecord {
  if (typeof item !== "object" || item === null) return false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const it = item as any;
  if (typeof it.id !== "string") return false;
  if (typeof it.text !== "string") return false;
  if (typeof it.createdAt !== "string") return false;
  if (typeof it.isTodo !== "undefined" && typeof it.isTodo !== "boolean") return false;
  if (
    typeof it.dueDate !== "undefined" &&
    it.dueDate !== null &&
    typeof it.dueDate !== "string"
  )
    return false;
  if (typeof it.emotion !== "undefined" && typeof it.emotion !== "string") return false;
  if (it.weather !== undefined && !isStoredWeatherSnapshot(it.weather)) return false;
  if (typeof it.synced !== "undefined" && typeof it.synced !== "boolean") return false;
  return true;
}

function readRaw(): StoredRecord[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    // 스키마 버전 확인 후 마이그레이션. `<`가 아니라 `!==`인 이유: 저장된 버전이
    // CURRENT_SCHEMA_VERSION보다 "높은" 경우(손상된 meta, 롤백 시나리오)도
    // migrateRecords()로 보내야 그 안의 안전한 초기화 분기가 실제로 실행된다 —
    // `<`만 쓰면 그 경로를 아예 안 타서 검증 없이 그대로 통과해버리는 실제 버그였음.
    const meta = readMeta();
    let records = parsed;
    if (meta.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      records = migrateRecords(parsed, meta.schemaVersion);
      writeRaw(records as StoredRecord[]);
      writeMeta({ schemaVersion: CURRENT_SCHEMA_VERSION });
    }

    return records.filter(validateRecord);
  } catch {
    return [];
  }
}

/**
 * localStorage 쓰기 시도. quota 초과·Safari 프라이빗 모드 등에서 예외가 나면
 * false를 반환한다 — 예전엔 여기서 그냥 삼켜서 호출부가 "저장된 줄" 알았지만,
 * 실제로는 새로고침하면 그 기록이 사라지는 무통보 유실이었다(SYNC-SAFETY).
 * 호출부(saveRecord)가 이 반환값을 보고 사용자에게 실패를 알릴 수 있게 한다.
 */
function writeRaw(records: StoredRecord[]): boolean {
  if (!isBrowser()) return true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch (e) {
    console.warn("[recordsStore] localStorage 쓰기 실패 — 저장 공간이 가득 찼거나 프라이빗 모드일 수 있습니다", e);
    return false;
  }
}

let memoryCache: StoredRecord[] | null = null;

/** 다음 getRecords()가 localStorage를 다시 읽도록 함(피드 새로고침 등). */
export function invalidateRecordsCache() {
  memoryCache = null;
}

if (isBrowser()) {
  // 다른 탭이 STORAGE_KEY를 쓰면 이 탭의 메모리 캐시가 그 즉시 낡은 상태가 된다 —
  // 다음 getRecords() 호출이 반드시 localStorage를 다시 읽도록 무효화한다.
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) invalidateRecordsCache();
  });
}

export function getRecords(): StoredRecord[] {
  if (memoryCache) return memoryCache;
  const fromStorage = readRaw();
  memoryCache = fromStorage.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return memoryCache;
}

/**
 * 읽기(현재 상태 확인) → 병합 → 쓰기를 탭 간에 원자적으로 실행한다.
 * localStorage는 탭마다 별도 JS 스레드에서 동작해 "읽고 쓰는 사이"에 다른 탭이 끼어들면
 * 배열 전체를 덮어쓰는 writeRaw() 특성상 그 탭의 기록이 사라질 수 있다 — snattyApi.ts의
 * refresh token 탭 경합과 같은 클래스의 문제라 같은 해법(Web Locks API)을 재사용한다.
 * 지원 안 하는 환경(구형 브라우저)에서는 락 없이 그대로 실행(기존 동작으로 폴백).
 */
async function withRecordsLock<T>(fn: () => T): Promise<T> {
  if (isBrowser() && "locks" in navigator) {
    return await navigator.locks.request("snatty-records-write", () => fn());
  }
  return fn();
}

export type SaveRecordResult = StoredRecord & {
  /** false면 이 기록이 실제로는 localStorage에 저장되지 못했다는 뜻 — 호출부가 사용자에게 알려야 함. */
  persisted: boolean;
};

export async function saveRecord(params: {
  text: string;
  isTodo?: boolean;
  dueDate?: string | null;
  emotion?: string;
  weather?: StoredWeatherSnapshot | null;
}): Promise<SaveRecordResult> {
  const now = new Date();
  const record: StoredRecord = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    text: params.text,
    createdAt: now.toISOString(),
    isTodo: params.isTodo,
    dueDate: params.dueDate ?? null,
    emotion: params.emotion,
    synced: false,
    ...(params.weather ? { weather: params.weather } : {}),
  };

  let persisted = true;
  await withRecordsLock(() => {
    // getRecords()의 메모리 캐시가 아니라 readRaw()로 락 안에서 최신 localStorage를 직접 읽는다.
    const current = readRaw();
    const next = [record, ...current];
    memoryCache = next; // 낙관적 갱신 — 아래에서 실패하면 되돌린다.
    persisted = writeRaw(next);
    if (persisted) {
      writeMeta({ schemaVersion: CURRENT_SCHEMA_VERSION });
    } else {
      // 쓰기가 실패했는데 memoryCache만 next로 남아있으면, 화면(예: "N개 쌓았어요")은
      // 마치 저장된 것처럼 보이지만 새로고침하면 사라지는 유령 기록이 생긴다 — 실제로
      // 저장에 성공한 상태(current)로 되돌려 getRecords()가 진실을 반환하게 한다.
      memoryCache = current;
    }
  });

  return { ...record, persisted };
}

/** 아직 서버 동기화에 성공하지 못한 레코드 목록 (재시도 대상). */
export function getUnsyncedRecords(): StoredRecord[] {
  return getRecords().filter((r) => r.synced !== true);
}

/** 서버 동기화 성공 시 호출 — 재시도 대상에서 제외. */
export async function markRecordSynced(id: string): Promise<void> {
  await withRecordsLock(() => {
    const current = readRaw();
    const next = current.map((r) => (r.id === id ? { ...r, synced: true } : r));
    memoryCache = next;
    writeRaw(next);
  });
}

export function clearAllRecords() {
  memoryCache = [];
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
// ─── 로그아웃 후 이 기기 기록 보관(2026-12-14 PO 결정 7) ─────────────────────────
// 로그아웃해도 이 기기의 기록을 지우지 않는다. 대신 계정별 보관 영역으로 옮겨 게스트 화면에는
// 보이지 않게 하고(공유 기기 보호), 같은 계정으로 다시 로그인하면 불러올지 묻는다.
// 보관 영역도 기록 스키마 버전을 함께 저장해, 버전이 바뀌면 migrateRecords()로 옮긴다(CLAUDE.md §5-2).

export const DEVICE_STASH_KEY = "snatty-device-stash-v1";

type DeviceStash = Record<string, StoredRecord[]>;

function stashAccountKey(account: string): string {
  return account.trim().toLowerCase();
}

function readStash(): DeviceStash {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(DEVICE_STASH_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const version: unknown = "schemaVersion" in parsed ? parsed.schemaVersion : undefined;
    const accounts: unknown = "accounts" in parsed ? parsed.accounts : undefined;
    if (typeof version !== "number" || typeof accounts !== "object" || accounts === null) return {};
    const out: DeviceStash = {};
    for (const [account, list] of Object.entries(accounts)) {
      if (!Array.isArray(list)) continue;
      const migrated = version === CURRENT_SCHEMA_VERSION ? list : migrateRecords(list, version);
      const valid = migrated.filter(validateRecord);
      if (valid.length > 0) out[account] = valid;
    }
    return out;
  } catch {
    return {};
  }
}

function writeStash(stash: DeviceStash): boolean {
  if (!isBrowser()) return true;
  try {
    if (Object.keys(stash).length === 0) {
      window.localStorage.removeItem(DEVICE_STASH_KEY);
    } else {
      window.localStorage.setItem(
        DEVICE_STASH_KEY,
        JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION, accounts: stash }),
      );
    }
    return true;
  } catch (e) {
    console.warn("[recordsStore] 이 기기 기록 보관 실패 — 저장 공간이 가득 찼거나 프라이빗 모드일 수 있습니다", e);
    return false;
  }
}

/** id 기준 합치기 — primary 쪽 기록을 우선하고 최신순으로 정렬. */
function mergeById(primary: StoredRecord[], extra: StoredRecord[]): StoredRecord[] {
  const byId = new Map<string, StoredRecord>();
  for (const r of extra) byId.set(r.id, r);
  for (const r of primary) byId.set(r.id, r);
  return [...byId.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/**
 * 현재 화면의 기록을 계정 보관 영역으로 옮긴다(로그아웃·계정 전환 직전).
 * 보관에 실패하면 false — 호출부는 기록을 지우지 말아야 한다(유실 방지).
 */
export function stashRecordsForAccount(account: string): boolean {
  const current = readRaw();
  if (current.length === 0) return true;
  const key = stashAccountKey(account);
  const stash = readStash();
  stash[key] = mergeById(current, stash[key] ?? []);
  return writeStash(stash);
}

export interface StashedSummary {
  total: number;
  /** 아직 서버에 올리지 못한 기록 수 */
  unsynced: number;
}

/** 이 계정으로 이 기기에 보관된 기록 수(재로그인 시 불러올지 묻는 데 사용). */
export function getStashedSummary(account: string): StashedSummary {
  const list = readStash()[stashAccountKey(account)] ?? [];
  return { total: list.length, unsynced: list.filter((r) => r.synced !== true).length };
}

/** 보관된 기록을 현재 기록과 합쳐 다시 보이게 한다. 성공하면 보관 영역에서 지운다. 불러온 개수 반환. */
export async function restoreStashedRecords(account: string): Promise<number> {
  const key = stashAccountKey(account);
  return withRecordsLock(() => {
    const stash = readStash();
    const stashed = stash[key] ?? [];
    if (stashed.length === 0) return 0;
    const merged = mergeById(readRaw(), stashed);
    if (!writeRaw(merged)) return 0;
    writeMeta({ schemaVersion: CURRENT_SCHEMA_VERSION });
    memoryCache = merged;
    delete stash[key];
    writeStash(stash);
    return stashed.length;
  });
}

/** 이 기기에 있는 기록 전체(현재 화면 + 계정별 보관분) 요약 — 설정의 "이 기기 기록 삭제" 확인용. */
export function getDeviceRecordsSummary(): StashedSummary {
  const all = [...readRaw(), ...Object.values(readStash()).flat()];
  return { total: all.length, unsynced: all.filter((r) => r.synced !== true).length };
}

/** 이 기기에 저장된 기록을 모두 지운다(현재 화면 + 계정별 보관분). 서버 계정의 기록은 그대로. */
export function clearDeviceRecords(): void {
  clearAllRecords();
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(DEVICE_STASH_KEY);
  } catch {
    // ignore
  }
}
