"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "../components/AppFrame";
import { AppleSignInButton } from "../components/AppleSignInButton";
import { Button } from "../components/Button";
import { GoogleSignInButton } from "../components/GoogleSignInButton";
import { TopNavBar } from "../components/TopNavBar";
import { TextField } from "../components/TextField";
import {
  isAuthAvailable,
  loginWithEmail,
  loginWithSocial,
  signupWithEmail,
  type AuthResult,
  type SocialProvider,
} from "../lib/authApi";

type Mode = "login" | "signup";

/** 서버 가입 규칙(server/src/app.ts authSignupSchema)과 같은 최소 길이 */
const PASSWORD_MIN = 8;

/**
 * 로그인·가입 화면 첫 버전.
 *
 * TODO: 시안 확인 — Figma에 로그인·가입 시안이 아직 없다(2026-12-14 확인). 아래는 기존
 * 디자인시스템 컴포넌트(Button, TopNavBar, textarea 스타일 기반 TextField)와 토큰만으로 만든
 * 임시 배치이며, 문구·순서·간격은 모두 추측이다. 시안이 나오면 배치만 교체한다.
 *
 * 계정 정책(docs/PROGRESS_CHECKLIST.md § 계정 정책): 로그인은 강제하지 않는다. 게스트 기록은
 * 로그인·가입 시 지우지 않고 서버로 이관된다(authApi → session.loginAs → syncPendingRecords).
 */
export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const available = isAuthAvailable();
  const isSignup = mode === "signup";

  const goBack = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.replace("/");
  }, [router]);

  const handleResult = useCallback(
    (result: AuthResult) => {
      if (result.ok) {
        router.replace("/");
        return;
      }
      if (result.kind === "alreadyExists") setMode("login");
      setFormError(result.message);
    },
    [router]
  );

  const switchMode = () => {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setFieldErrors({});
    setFormError(null);
    setPasswordConfirm("");
  };

  const validate = () => {
    const errors: typeof fieldErrors = {};
    // 형식 최종 판단은 서버(zod email) — 여기선 빈 값·명백한 오타만 거른다
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "이메일 주소를 확인해 주세요.";
    if (isSignup && password.length < PASSWORD_MIN) errors.password = `비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요.`;
    if (!isSignup && password.length === 0) errors.password = "비밀번호를 입력해 주세요.";
    if (isSignup && password !== passwordConfirm) errors.confirm = "비밀번호가 서로 달라요.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return; // 중복 제출 방지
    setFormError(null);
    if (!validate()) return;
    setIsSubmitting(true);
    try {
      const result = isSignup
        ? await signupWithEmail(email, password)
        : await loginWithEmail(email, password);
      handleResult(result);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onSocialCredential = useCallback(
    async (provider: SocialProvider, idToken: string) => {
      setFormError(null);
      setIsSubmitting(true);
      try {
        handleResult(await loginWithSocial(provider, idToken));
      } finally {
        setIsSubmitting(false);
      }
    },
    [handleResult]
  );

  const onGoogle = useCallback((t: string) => void onSocialCredential("google", t), [onSocialCredential]);
  const onApple = useCallback((t: string) => void onSocialCredential("apple", t), [onSocialCredential]);

  return (
    <AppFrame tone="base2">
      <TopNavBar
        type="Sub"
        headline={isSignup ? "가입하기" : "로그인"}
        showButtons={false}
        onLeadingClick={goBack}
        className="shrink-0 pt-[env(safe-area-inset-top)]"
      />

      <div className="flex min-h-0 flex-1 flex-col gap-[var(--gridGapXL,16px)] overflow-y-auto overscroll-contain px-[var(--gridPadding2XL,24px)] pb-[calc(24px+env(safe-area-inset-bottom))] pt-[var(--gridPaddingXL,16px)]">
        {/* TODO: 시안 확인 — 안내 문구 임시(계정 정책 ② 가치 제안 문구 참고) */}
        <p className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeHeadlineS,24px)] font-bold leading-[1.3] whitespace-pre-line text-[color:var(--colorElementBase1Default,#35363b)]">
          {isSignup ? "계정을 만들면\n기록이 안전하게 보관돼요" : "다시 만나서 반가워요"}
        </p>

        {!available && (
          <p
            role="status"
            className="rounded-[var(--radiusL,12px)] bg-[color:var(--colorSurfaceBase1Default,#ffffff)] p-[var(--gridPaddingL,12px)] font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorElementBase2Default,#5e6068)]"
          >
            지금은 서버에 연결할 수 없어 로그인할 수 없어요. 기록은 이 기기에 계속 저장돼요.
          </p>
        )}

        {/* 소셜 로그인 — 1-Tap 전환이 주 경로(계정 정책 ③) */}
        <div className="flex flex-col gap-[var(--gridGapM,8px)]">
          <AppleSignInButton onCredential={onApple} disabled={!available || isSubmitting} />
          <GoogleSignInButton onCredential={onGoogle} disabled={!available || isSubmitting} />
        </div>

        <div className="flex items-center gap-[var(--gridGapM,8px)]" aria-hidden>
          <span className="h-px flex-1 bg-[color:var(--colorElementBase1Disabled,#00000033)]" />
          <span className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] text-[color:var(--colorElementBase3Default,#8f9099)]">
            또는 이메일로
          </span>
          <span className="h-px flex-1 bg-[color:var(--colorElementBase1Disabled,#00000033)]" />
        </div>

        <form className="flex flex-col gap-[var(--gridGapL,12px)]" onSubmit={onSubmit} noValidate>
          <TextField
            label="이메일"
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            errorMessage={fieldErrors.email}
            disabled={!available}
          />
          <TextField
            label="비밀번호"
            type="password"
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            placeholder={isSignup ? `${PASSWORD_MIN}자 이상` : "비밀번호"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            errorMessage={fieldErrors.password}
            disabled={!available}
          />
          {isSignup && (
            <TextField
              label="비밀번호 확인"
              type="password"
              name="passwordConfirm"
              autoComplete="new-password"
              placeholder="한 번 더 입력"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              errorMessage={fieldErrors.confirm}
              disabled={!available}
            />
          )}

          {formError && (
            <p
              role="alert"
              className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorSystemDangerDefault,#ff0000)]"
            >
              {formError}
            </p>
          )}

          <Button type="submit" size="XL" fullWidth loading={isSubmitting} disabled={!available}>
            {isSubmitting ? "잠시만요…" : isSignup ? "가입하기" : "로그인"}
          </Button>
        </form>

        <Button variant="container" level="secondary" size="M" fullWidth onClick={switchMode}>
          {isSignup ? "이미 계정이 있어요 · 로그인" : "처음이에요 · 이메일로 가입하기"}
        </Button>

        {/* 계정 정책 ④ 투명한 로컬 모드 고지 — TODO: 시안 확인(문구·위치 임시) */}
        <div className="mt-auto flex flex-col items-center gap-[var(--gridGapM,8px)]">
          <Button variant="container" level="tertiary" size="S" onClick={() => router.replace("/")}>
            로그인 없이 계속 쓰기
          </Button>
          <p className="text-center font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorElementBase3Default,#8f9099)]">
            로그인하지 않으면 기록은 이 기기에만 저장되고,
            <br />
            앱 삭제나 기기 변경 시 사라질 수 있어요.
          </p>
        </div>
      </div>
    </AppFrame>
  );
}
