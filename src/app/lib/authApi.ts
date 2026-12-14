/**
 * 로그인·가입 API 클라이언트 — 서버 `/v1/auth/*`(server/src/app.ts) 호출.
 * @see ../../../docs/auth-token-strategy.md — access token은 메모리만, refresh token은 httpOnly 쿠키.
 *
 * 응답은 타입 assertion 없이 직접 검증한다(CLAUDE.md §2-4).
 */

import { getApiBaseUrl, setAccessToken, syncPendingRecords } from "./snattyApi";
import { loginAs, logout } from "./session";

export type SocialProvider = "apple" | "google";

export type AuthErrorKind =
  | "notConfigured" // API 주소 미설정
  | "invalidInput" // 400
  | "invalidCredentials" // 401
  | "alreadyExists" // 409
  | "rateLimited" // 429
  | "socialNotConfigured" // 503 (서버에 GOOGLE/APPLE_CLIENT_ID 없음)
  | "network"
  | "server";

export type AuthResult =
  | { ok: true; email: string }
  | { ok: false; kind: AuthErrorKind; message: string };

// TODO: 시안 확인 — 오류 문구는 임시(추측). 계정 존재 여부가 드러나지 않게 로그인 실패는 한 문구로 통일.
const MESSAGES: Record<AuthErrorKind, string> = {
  notConfigured: "지금은 서버에 연결할 수 없어요. 기록은 이 기기에 계속 저장돼요.",
  invalidInput: "이메일 형식과 비밀번호(8자 이상)를 확인해 주세요.",
  invalidCredentials: "이메일 또는 비밀번호가 올바르지 않아요.",
  alreadyExists: "이미 가입된 이메일이에요. 로그인해 주세요.",
  rateLimited: "시도가 너무 많아요. 1분 뒤에 다시 시도해 주세요.",
  socialNotConfigured: "이 로그인 방법은 아직 준비 중이에요.",
  network: "네트워크 연결을 확인하고 다시 시도해 주세요.",
  server: "잠시 후 다시 시도해 주세요.",
};

function fail(kind: AuthErrorKind): AuthResult {
  return { ok: false, kind, message: MESSAGES[kind] };
}

export function isAuthAvailable(): boolean {
  return getApiBaseUrl() !== "";
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/** 서버 성공 응답 `{ user: { email }, accessToken }` 검증. */
function parseAuthSuccess(data: unknown): { email: string; accessToken: string } | null {
  if (!isRecord(data)) return null;
  const { user, accessToken } = data;
  if (typeof accessToken !== "string" || !accessToken) return null;
  if (!isRecord(user) || typeof user.email !== "string" || !user.email) return null;
  return { email: user.email, accessToken };
}

function kindFromStatus(status: number, isLogin: boolean): AuthErrorKind {
  if (status === 400) return "invalidInput";
  if (status === 401) return "invalidCredentials";
  if (status === 409) return "alreadyExists";
  if (status === 429) return "rateLimited";
  if (status === 503 && !isLogin) return "socialNotConfigured";
  return "server";
}

async function postAuth(path: string, body: unknown, isLogin: boolean): Promise<AuthResult> {
  const base = getApiBaseUrl();
  if (!base) return fail("notConfigured");

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: "POST",
      credentials: "include", // refresh token httpOnly 쿠키를 받기 위해 필요
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return fail("network");
  }

  if (!res.ok) return fail(kindFromStatus(res.status, isLogin));

  let parsed: { email: string; accessToken: string } | null = null;
  try {
    parsed = parseAuthSuccess(await res.json());
  } catch {
    parsed = null;
  }
  if (!parsed) return fail("server");

  setAccessToken(parsed.accessToken);
  loginAs(parsed.email);
  // 계정 정책 ③: 게스트로 쌓인 미동기화 기록을 새 계정으로 이관. 실패해도 로그인은 유지하고
  // 다음 온라인 복귀 시점에 다시 시도된다(snattyApi.syncPendingRecords).
  void syncPendingRecords().catch((e: unknown) => {
    console.warn("[snatty] 로그인 직후 기록 이관 실패, 다음 기회에 재시도", e);
  });
  return { ok: true, email: parsed.email };
}

export function signupWithEmail(email: string, password: string): Promise<AuthResult> {
  return postAuth("/v1/auth/signup", { email: email.trim(), password }, false);
}

export function loginWithEmail(email: string, password: string): Promise<AuthResult> {
  return postAuth("/v1/auth/login", { email: email.trim(), password }, true);
}

/** Apple/Google SDK에서 받은 identityToken(JWT)을 서버에 넘긴다. 서버가 서명·aud·iss를 검증. */
export function loginWithSocial(provider: SocialProvider, identityToken: string): Promise<AuthResult> {
  return postAuth("/v1/auth/social", { provider, identityToken }, false);
}

/**
 * 로그아웃 — 서버 refresh token 폐기(실패해도 진행) 후 로컬 세션·기록 정리(session.logout).
 * 주의: 로컬 기록이 지워지므로, 호출 전에 미동기화 기록이 있는지 사용자에게 알려야 한다.
 */
export async function signOut(): Promise<void> {
  const base = getApiBaseUrl();
  if (base) {
    try {
      await fetch(`${base}/v1/auth/logout`, { method: "POST", credentials: "include" });
    } catch {
      // 네트워크 실패여도 로컬 로그아웃은 진행 — 쿠키는 만료 시 자연 소멸
    }
  }
  logout();
}
