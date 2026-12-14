"use client";

import { useEffect, useRef, useState } from "react";
import { getGoogleClientId, loadGoogleIdentity } from "../lib/socialSdk";

/**
 * Google 공식 "Google로 계속하기" 버튼.
 * 버튼 모양은 Google이 그려 브랜드 가이드를 자동으로 지킨다 — 직접 그리지 않는다.
 * @see https://developers.google.com/identity/gsi/web/guides/display-button
 * @see https://developers.google.com/identity/branding-guidelines
 *
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID가 없으면 비활성 자리표시 버튼을 보여준다.
 */
export interface GoogleSignInButtonProps {
  /** 로그인 성공 시 Google이 준 ID 토큰(JWT) */
  onCredential: (idToken: string) => void;
  /** 버튼 폭(px). Google 버튼은 200~400px만 지원 */
  width?: number;
  disabled?: boolean;
}

export function GoogleSignInButton({ onCredential, width = 342, disabled }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [loadFailed, setLoadFailed] = useState(false);
  const clientId = getGoogleClientId();

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((gsi) => {
        if (cancelled || !containerRef.current) return;
        gsi.initialize({
          client_id: clientId,
          ux_mode: "popup",
          callback: (response) => {
            if (response.credential) callbackRef.current(response.credential);
          },
        });
        gsi.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width: Math.min(400, Math.max(200, width)),
          locale: "ko",
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId, width]);

  if (!clientId || loadFailed) {
    return <UnavailableButton label="Google로 계속하기 (준비 중)" />;
  }

  return (
    <div
      ref={containerRef}
      aria-disabled={disabled || undefined}
      className={disabled ? "pointer-events-none flex min-h-[44px] justify-center opacity-50" : "flex min-h-[44px] justify-center"}
    />
  );
}

function UnavailableButton({ label }: { label: string }) {
  // TODO: 시안 확인 — 클라이언트 ID 발급 전 임시 비활성 버튼(브랜드 로고 없음)
  return (
    <button
      type="button"
      disabled
      className="h-[44px] w-full cursor-not-allowed rounded-[var(--radiusL,12px)] bg-[color:var(--colorSurfaceBase1Default,#ffffff)] font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelM,16px)] font-semibold text-[color:var(--colorElementBase3Default,#8f9099)]"
    >
      {label}
    </button>
  );
}
