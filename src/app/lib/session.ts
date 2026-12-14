// 로그인 identity 추적 + 계정 전환/로그아웃 시 로컬 데이터 무효화 정책.
//
// 서버 라우트는 JWT 인증으로 전환됐지만(snattyApi.ts), 로그인 UI가 아직 없어
// `snatty-dev-email`이 여전히 클라이언트 로컬 전용 identity 소스다.
// 이 모듈이 그 identity가 바뀌는 모든 경로(로그아웃, 다른 계정 재로그인)를
// 감지해 화면의 기록을 내리는 단일 진입점 역할을 한다 — 공유 기기에서 이전 계정의
// 기록이 다른 계정·게스트 화면에 노출되는 것을 막기 위함. 계정 기록은 지우지 않고
// 이 기기의 계정별 보관 영역으로 옮긴다(2026-12-14 PO 결정 7, recordsStore 참고).
// 로그인 UI 도입 이후에도 getCurrentIdentity()의 소스만 실제 세션 값으로 바꾸면
// 무효화 정책(ensureIdentityConsistency/logout/loginAs)은 그대로 재사용 가능.

import { clearAllRecords, invalidateRecordsCache, stashRecordsForAccount } from "./recordsStore";
import { setAccessToken } from "./snattyApi";

const DEV_EMAIL_KEY = "snatty-dev-email";
const LAST_IDENTITY_KEY = "snatty-last-identity-v1";
const FALLBACK_IDENTITY = "dev@local.invalid";

function isBrowser() {
  return typeof window !== "undefined";
}

/** 현재 세션의 identity(이메일). 로그인 UI 도입 전까지는 로컬 전용 값. */
export function getCurrentIdentity(): string {
  const fromEnv = process.env.NEXT_PUBLIC_DEV_EMAIL?.trim();
  if (fromEnv) return fromEnv;
  if (isBrowser()) {
    try {
      const stored = window.localStorage.getItem(DEV_EMAIL_KEY);
      if (stored?.trim()) return stored.trim();
    } catch {
      // ignore
    }
  }
  return FALLBACK_IDENTITY;
}

function readLastIdentity(): string | null {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(LAST_IDENTITY_KEY);
  } catch {
    return null;
  }
}

function writeLastIdentity(identity: string | null) {
  if (!isBrowser()) return;
  try {
    if (identity === null) {
      window.localStorage.removeItem(LAST_IDENTITY_KEY);
    } else {
      window.localStorage.setItem(LAST_IDENTITY_KEY, identity);
    }
  } catch {
    // ignore
  }
}

/** 현재 화면의 기록 삭제 — memoryCache와 localStorage 모두. */
function purgeLocalData() {
  clearAllRecords(); // memoryCache=[] + localStorage 레코드 삭제
  invalidateRecordsCache(); // 다음 getRecords() 호출이 무조건 다시 읽도록 보장(빈 상태)
}

/**
 * 계정의 기록을 화면에서 내린다(2026-12-14 PO 결정 7). 지우지 않고 이 기기의 계정별 보관
 * 영역으로 옮겨, 같은 계정으로 다시 로그인하면 불러올 수 있게 한다. 게스트(로컬 전용
 * 기본값)는 계정이 없으므로 그대로 지운다. 보관에 실패하면 유실을 막기 위해 화면에서도
 * 지우지 않는다.
 */
function setAsideRecordsOf(account: string | null) {
  if (account && account !== FALLBACK_IDENTITY) {
    if (!stashRecordsForAccount(account)) return;
  }
  purgeLocalData();
}

/**
 * 앱 마운트 시(또는 identity 변경 가능 지점마다) 호출.
 * 마지막으로 로컬 데이터를 채웠던 identity와 현재 identity가 다르면
 * (다른 계정으로 재로그인 등) 로컬 데이터를 즉시 지운다.
 * 최초 실행(마커 없음)은 무효화하지 않고 현재 identity로 마커만 세팅한다 —
 * 로컬 전용으로 쌓아온 기존 사용자의 데이터를 첫 실행에 날리지 않기 위함.
 */
export function ensureIdentityConsistency(): void {
  const current = getCurrentIdentity();
  const last = readLastIdentity();

  if (last !== null && last !== current) {
    setAsideRecordsOf(last);
  }
  writeLastIdentity(current);
}

/**
 * 명시적 로그아웃 — 계정 기록을 이 기기의 계정별 보관 영역으로 옮기고(결정 7, 지우지 않음),
 * identity 마커·로그인 이메일·인증 토큰을 지운다. 로그아웃에 준하는 이벤트는 항상 이 함수를 거친다.
 */
export function logout(): void {
  setAsideRecordsOf(getSignedInEmail());
  writeLastIdentity(null);
  setAccessToken(null); // 메모리에 남아있을 수 있는 access token도 함께 무효화
  if (isBrowser()) {
    try {
      window.localStorage.removeItem(DEV_EMAIL_KEY);
    } catch {
      // ignore
    }
  }
}

/**
 * 명시적 (재)로그인 — identity를 저장한 뒤, 이전 identity와 다르면 로컬 데이터를 지운다.
 * AUTH(JWT) 도입 후에도 이 함수 시그니처만 유지하면 무효화 정책은 그대로 재사용된다.
 */
export function loginAs(email: string): void {
  const trimmed = email.trim();
  if (!trimmed) return;
  const last = readLastIdentity();
  if (isBrowser()) {
    try {
      window.localStorage.setItem(DEV_EMAIL_KEY, trimmed);
    } catch {
      // ignore
    }
  }
  // 계정 정책 ③(docs/PROGRESS_CHECKLIST.md § 계정 정책, 2026-08-14 승인): 게스트로 쌓은 기록은
  // 가입·첫 로그인 시 1건도 지우지 않고 서버 계정으로 이관한다. 이전 identity가 게스트
  // (마커 없음 또는 로컬 전용 기본값)였다면 "계정 전환"이 아니므로 지우지 않고 마커만 옮긴다 —
  // 남은 미동기화 기록은 호출부가 syncPendingRecords()로 올린다.
  // 다른 실계정에서 넘어온 경우에만 기존 무효화 정책(ensureIdentityConsistency)을 그대로 적용.
  if (last === null || last === FALLBACK_IDENTITY) {
    writeLastIdentity(getCurrentIdentity());
    return;
  }
  ensureIdentityConsistency();
}

/** 로그인한 계정 이메일. 게스트(로그인 기록 없음)면 null. */
export function getSignedInEmail(): string | null {
  if (!isBrowser()) return null;
  try {
    const stored = window.localStorage.getItem(DEV_EMAIL_KEY)?.trim();
    return stored ? stored : null;
  } catch {
    return null;
  }
}
