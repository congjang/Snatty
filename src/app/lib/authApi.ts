/**
 * 로그인·가입 API 클라이언트 — 서버 `/v1/auth/*`(server/src/app.ts) 호출.
 * @see ../../../docs/auth-token-strategy.md — access token은 메모리만, refresh token은 httpOnly 쿠키.
 *
 * 응답은 타입 assertion 없이 직접 검증한다(CLAUDE.md §2-4).
 * 계정 연결·동의 규칙은 2026-12-14 PO 결정(서버 PR #3)을 따른다.
 */

import { getApiBaseUrl, getAccessToken, setAccessToken, syncPendingRecords } from "./snattyApi";
import { getStashedSummary, type StashedSummary } from "./recordsStore";
import { loginAs, logout } from "./session";

export type SocialProvider = "apple" | "google";

/** 기존 계정의 로그인 방법 — 연결 전 본인 확인 안내에 사용. */
export type LoginMethod = "password" | SocialProvider;

/** 가입 필수 동의(만 14세 이상·이용약관·개인정보 수집·이용). 서버는 셋 다 true일 때만 계정을 만든다. */
export interface SignupConsent {
  age14: true;
  terms: true;
  privacy: true;
}

export const FULL_CONSENT: SignupConsent = { age14: true, terms: true, privacy: true };

/** 요청 종류 — 같은 HTTP 상태라도 요청에 따라 의미와 안내 문구가 다르다. */
export type AuthRequest = "emailLogin" | "emailSignup" | "social" | "link";

export type AuthErrorKind =
  | "notConfigured" // API 주소 미설정
  | "invalidInput" // 400
  | "invalidCredentials" // 이메일 로그인 401
  | "alreadyExists" // 이메일 가입 409
  | "rateLimited" // 429
  | "socialNotConfigured" // 소셜 503 (서버에 GOOGLE/APPLE_CLIENT_ID 없음)
  | "socialFailed" // 소셜 401·400 (토큰 검증 실패)
  | "emailNotVerified" // 소셜 401 email_not_verified
  | "consentRequired" // 소셜 403 — 신규 사용자, 필수 동의 필요
  | "linkRequired" // 소셜 409 — 같은 이메일 계정 있음, 본인 확인 후 연결
  | "linkExpired" // 연결 401 — 연결 증표 만료·무효 또는 로그인 만료
  | "linkMismatch" // 연결 403 — 다른 이메일 계정으로 로그인함
  | "linkConflict" // 연결 409 — 이미 다른 계정에 연결됐거나 같은 방법이 이미 있음
  | "network"
  | "server";

/** 같은 이메일 계정에 연결할 때 필요한 정보. linkToken은 10분 유효, 메모리에만 보관한다. */
export interface LinkRequirement {
  email: string;
  methods: LoginMethod[];
  linkToken: string;
}

export type AuthFailure = {
  ok: false;
  kind: AuthErrorKind;
  message: string;
  link?: LinkRequirement;
};

export type AuthResult =
  | {
      ok: true;
      email: string;
      /** 지난번 로그아웃 때 이 기기에 남겨 둔 이 계정의 기록(결정 7, 와이어프레임 F5) */
      stashed: StashedSummary;
    }
  | AuthFailure;

export type LinkResult = { ok: true } | AuthFailure;

// TODO: 시안 확인 — 오류 문구는 와이어프레임 v2(D3·C5 등) 기준 임시 문구.
// 계정 존재 여부가 드러나지 않게 이메일 로그인 실패는 한 문구로 통일.
const MESSAGES: Record<AuthErrorKind, string> = {
  notConfigured: "지금은 서버에 연결할 수 없어요. 기록은 이 기기에 계속 저장돼요.",
  invalidInput: "이메일 형식과 비밀번호(8자 이상)를 확인해 주세요.",
  invalidCredentials: "이메일 또는 비밀번호가 올바르지 않아요.",
  alreadyExists: "이미 가입된 이메일이에요. 로그인해 주세요.",
  rateLimited: "시도가 너무 많아요. 1분 뒤에 다시 시도해 주세요.",
  socialNotConfigured: "이 로그인 방법은 아직 준비 중이에요.",
  socialFailed: "로그인하지 못했어요. 잠시 후 다시 시도해 주세요.",
  emailNotVerified: "이메일 인증이 끝나지 않은 계정이에요. 인증 후 다시 시도해 주세요.",
  consentRequired: "시작하기 전에 필수 항목에 동의해 주세요.",
  linkRequired: "이미 가입한 계정이 있어요.",
  linkExpired: "연결 시간이 지났어요. 처음부터 다시 시도해 주세요.",
  linkMismatch: "같은 이메일의 계정으로 로그인해야 연결할 수 있어요.",
  linkConflict: "이 로그인 방법은 연결할 수 없어요. 이미 다른 계정에 연결돼 있거나 같은 방법이 연결돼 있어요.",
  network: "네트워크 연결을 확인하고 다시 시도해 주세요.",
  server: "잠시 후 다시 시도해 주세요.",
};

function fail(kind: AuthErrorKind, link?: LinkRequirement): AuthFailure {
  return link ? { ok: false, kind, message: MESSAGES[kind], link } : { ok: false, kind, message: MESSAGES[kind] };
}

export function isAuthAvailable(): boolean {
  return getApiBaseUrl() !== "";
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function isLoginMethod(v: unknown): v is LoginMethod {
  return v === "password" || v === "apple" || v === "google";
}

/** 서버 성공 응답 `{ user: { email }, accessToken }` 검증. */
function parseAuthSuccess(data: unknown): { email: string; accessToken: string } | null {
  if (!isRecord(data)) return null;
  const { user, accessToken } = data;
  if (typeof accessToken !== "string" || !accessToken) return null;
  if (!isRecord(user) || typeof user.email !== "string" || !user.email) return null;
  return { email: user.email, accessToken };
}

/** 409 link_required 응답 `{ email, methods, linkToken }` 검증. */
function parseLinkRequirement(body: unknown): LinkRequirement | null {
  if (!isRecord(body)) return null;
  const { email, methods, linkToken } = body;
  if (typeof email !== "string" || !email) return null;
  if (typeof linkToken !== "string" || !linkToken) return null;
  if (!Array.isArray(methods)) return null;
  return { email, linkToken, methods: methods.filter(isLoginMethod) };
}

/**
 * 실패 응답 분류 — 요청 종류·상태 코드·서버 오류 코드(`error`)로 안내할 상황을 정한다.
 * 화면 분기(동의 화면, 계정 연결 안내 등)가 이 결과에 의존하므로 단위 테스트로 고정한다.
 */
export function classifyAuthFailure(request: AuthRequest, status: number, body: unknown): AuthFailure {
  const code = isRecord(body) && typeof body.error === "string" ? body.error : null;
  if (status === 429) return fail("rateLimited");

  if (request === "social") {
    if (status === 403 && code === "consent_required") return fail("consentRequired");
    if (status === 409 && code === "link_required") {
      const link = parseLinkRequirement(body);
      return link ? fail("linkRequired", link) : fail("server");
    }
    if (status === 401 && code === "email_not_verified") return fail("emailNotVerified");
    if (status === 401 || status === 400) return fail("socialFailed");
    if (status === 503) return fail("socialNotConfigured");
    return fail("server");
  }

  if (request === "link") {
    if (status === 401) return fail("linkExpired");
    if (status === 403) return fail("linkMismatch");
    if (status === 409) return fail("linkConflict");
    if (status === 400) return fail("linkExpired");
    return fail("server");
  }

  if (status === 400) return fail("invalidInput");
  if (status === 401) return fail("invalidCredentials");
  if (status === 409 && request === "emailSignup") return fail("alreadyExists");
  return fail("server");
}

async function postJson(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<{ res: Response; data: unknown } | "network" | "notConfigured"> {
  const base = getApiBaseUrl();
  if (!base) return "notConfigured";
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: "POST",
      credentials: "include", // refresh token httpOnly 쿠키를 주고받기 위해 필요
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
  } catch {
    return "network";
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { res, data };
}

async function postAuth(request: AuthRequest, path: string, body: unknown): Promise<AuthResult> {
  const sent = await postJson(path, body);
  if (sent === "notConfigured" || sent === "network") return fail(sent);
  const { res, data } = sent;
  if (!res.ok) return classifyAuthFailure(request, res.status, data);

  const parsed = parseAuthSuccess(data);
  if (!parsed) return fail("server");

  setAccessToken(parsed.accessToken);
  loginAs(parsed.email);
  // 계정 정책 ③: 게스트로 쌓인 미동기화 기록을 새 계정으로 이관. 실패해도 로그인은 유지하고
  // 다음 온라인 복귀 시점에 다시 시도된다(snattyApi.syncPendingRecords).
  void syncPendingRecords().catch((e: unknown) => {
    console.warn("[snatty] 로그인 직후 기록 이관 실패, 다음 기회에 재시도", e);
  });
  return { ok: true, email: parsed.email, stashed: getStashedSummary(parsed.email) };
}

export function signupWithEmail(email: string, password: string, consent: SignupConsent): Promise<AuthResult> {
  return postAuth("emailSignup", "/v1/auth/signup", { email: email.trim(), password, consent });
}

export function loginWithEmail(email: string, password: string): Promise<AuthResult> {
  return postAuth("emailLogin", "/v1/auth/login", { email: email.trim(), password });
}

/**
 * Apple/Google SDK에서 받은 identityToken(JWT)을 서버에 넘긴다. 서버가 서명·aud·iss·email_verified를 검증.
 * 신규 사용자면 consent 없이 보내면 consentRequired가 오고, 동의 후 같은 토큰으로 다시 보낸다.
 * 같은 이메일 계정이 있으면 linkRequired(+link)가 오며, 이때는 로그인 상태가 되지 않는다.
 */
export function loginWithSocial(
  provider: SocialProvider,
  identityToken: string,
  consent?: SignupConsent,
): Promise<AuthResult> {
  return postAuth("social", "/v1/auth/social", consent ? { provider, identityToken, consent } : { provider, identityToken });
}

/** 기존 계정으로 로그인(본인 확인)한 뒤, linkRequired에서 받은 linkToken으로 소셜 로그인을 연결한다. */
export async function linkSocialAccount(linkToken: string): Promise<LinkResult> {
  const token = getAccessToken();
  if (!token) return fail("linkExpired");
  const sent = await postJson("/v1/auth/social/link", { linkToken }, { Authorization: `Bearer ${token}` });
  if (sent === "notConfigured" || sent === "network") return fail(sent);
  if (!sent.res.ok) return classifyAuthFailure("link", sent.res.status, sent.data);
  return { ok: true };
}

/**
 * 로그아웃 — 서버 refresh token 폐기(실패해도 진행) 후 로컬 세션 정리(session.logout).
 * 이 기기의 기록은 지우지 않고 계정별 보관 영역으로 옮긴다(결정 7). 삭제는 설정의 별도 기능.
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
