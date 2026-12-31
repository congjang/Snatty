"use client";

import { useEffect, useRef, useState } from "react";
import {
  getAppleRedirectUri,
  getAppleServicesId,
  initAppleButton,
  parseAppleSuccess,
} from "../lib/socialSdk";

/**
 * Apple 공식 "Apple로 계속하기" 버튼(Sign in with Apple JS가 그림 — HIG 버튼 규칙 자동 준수).
 * @see https://developer.apple.com/documentation/signinwithapple/configuring-your-webpage-for-sign-in-with-apple
 * @see https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple
 *
 * NEXT_PUBLIC_APPLE_SERVICES_ID·NEXT_PUBLIC_APPLE_REDIRECT_URI가 없으면 비활성 자리표시 버튼.
 * 사용자가 팝업을 닫으면(popup_closed_by_user) 아무 오류도 보여주지 않는다 — 게스트 그대로 유지.
 */
export interface AppleSignInButtonProps {
  /** 로그인 성공 시 Apple이 준 identity token(JWT) */
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}

export function AppleSignInButton({ onCredential, disabled }: AppleSignInButtonProps) {
  const callbackRef = useRef(onCredential);
  const [loadFailed, setLoadFailed] = useState(false);
  const configured = Boolean(getAppleServicesId() && getAppleRedirectUri());

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    const onSuccess = (event: Event) => {
      const token = parseAppleSuccess(event);
      if (token) callbackRef.current(token);
    };
    document.addEventListener("AppleIDSignInOnSuccess", onSuccess);
    initAppleButton().catch(() => {
      if (!cancelled) setLoadFailed(true);
    });
    return () => {
      cancelled = true;
      document.removeEventListener("AppleIDSignInOnSuccess", onSuccess);
    };
  }, [configured]);

  if (!configured || loadFailed) {
    // TODO: 시안 확인 — Services ID 발급 전 임시 비활성 버튼(브랜드 로고 없음)
    return (
      <button
        type="button"
        disabled
        className="h-[44px] w-full cursor-not-allowed rounded-[var(--radiusL,12px)] bg-[color:var(--colorSurfaceBase1Default,#ffffff)] font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelM,16px)] font-semibold text-[color:var(--colorElementBase3Default,#8f9099)]"
      >
        Apple로 계속하기 (준비 중)
      </button>
    );
  }

  return (
    <div
      id="appleid-signin"
      data-color="black"
      data-border="false"
      data-type="continue"
      data-mode="center-align"
      aria-disabled={disabled || undefined}
      className={disabled ? "pointer-events-none h-[44px] w-full cursor-pointer opacity-50" : "h-[44px] w-full cursor-pointer"}
    />
  );
}
