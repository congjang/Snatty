/**
 * Apple·Google 웹 로그인 SDK 로더. UI는 없고, 스크립트 로드와 SDK 호출 타입만 담당한다.
 *
 * 공식 문서:
 * - Google: https://developers.google.com/identity/gsi/web/guides/display-button
 *           https://developers.google.com/identity/gsi/web/reference/js-reference
 * - Apple:  https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple
 *           https://developer.apple.com/documentation/signinwithapplejs
 *
 * 필요한 값(모두 공개 식별자라 NEXT_PUBLIC_ 사용 가능 — 시크릿 아님):
 * - NEXT_PUBLIC_GOOGLE_CLIENT_ID: Google Cloud 콘솔 OAuth 웹 클라이언트 ID(서버 GOOGLE_CLIENT_ID와 같은 값)
 * - NEXT_PUBLIC_APPLE_SERVICES_ID: Apple Developer의 Services ID(서버 APPLE_CLIENT_ID와 같은 값)
 * - NEXT_PUBLIC_APPLE_REDIRECT_URI: Services ID에 등록한 Return URL(팝업 방식이어도 필수)
 * Apple .p8 키 같은 시크릿은 웹 로그인에 필요 없고, 절대 커밋하지 않는다.
 */

const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";
const APPLE_SCRIPT =
  "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/ko_KR/appleid.auth.js";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleButtonOptions {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  width?: number;
  locale?: string;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
  }): void;
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
}

interface AppleIdAuth {
  init(config: {
    clientId: string;
    scope: string;
    redirectURI: string;
    usePopup: boolean;
    state?: string;
  }): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
    AppleID?: { auth?: AppleIdAuth };
  }
}

export function getGoogleClientId(): string {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? "";
}

export function getAppleServicesId(): string {
  return process.env.NEXT_PUBLIC_APPLE_SERVICES_ID?.trim() ?? "";
}

export function getAppleRedirectUri(): string {
  return process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI?.trim() ?? "";
}

const scriptPromises = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  const cached = scriptPromises.get(src);
  if (cached) return cached;
  const p = new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      scriptPromises.delete(src);
      reject(new Error(`script load failed: ${src}`));
    };
    document.head.appendChild(el);
  });
  scriptPromises.set(src, p);
  return p;
}

export async function loadGoogleIdentity(): Promise<GoogleAccountsId> {
  await loadScript(GOOGLE_SCRIPT);
  const id = window.google?.accounts?.id;
  if (!id) throw new Error("Google Identity Services unavailable");
  return id;
}

export async function loadAppleIdAuth(): Promise<AppleIdAuth> {
  await loadScript(APPLE_SCRIPT);
  const auth = window.AppleID?.auth;
  if (!auth) throw new Error("Sign in with Apple JS unavailable");
  return auth;
}

/**
 * Apple 공식 버튼을 `#appleid-signin` 요소에 그리도록 초기화(팝업 방식).
 * 결과는 document 이벤트 `AppleIDSignInOnSuccess` / `AppleIDSignInOnFailure`로 온다 — parseAppleSuccess 참고.
 */
export async function initAppleButton(): Promise<void> {
  const auth = await loadAppleIdAuth();
  auth.init({
    clientId: getAppleServicesId(),
    scope: "email",
    redirectURI: getAppleRedirectUri(),
    usePopup: true,
  });
}

/** `AppleIDSignInOnSuccess` 이벤트의 detail에서 id_token을 꺼낸다(검증 후). */
export function parseAppleSuccess(event: Event): string | null {
  if (!(event instanceof CustomEvent)) return null;
  const detail: unknown = event.detail;
  if (typeof detail !== "object" || detail === null || !("authorization" in detail)) return null;
  const authorization: unknown = detail.authorization;
  if (typeof authorization !== "object" || authorization === null || !("id_token" in authorization)) {
    return null;
  }
  const token: unknown = authorization.id_token;
  return typeof token === "string" && token ? token : null;
}
