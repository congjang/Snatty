"use client";

import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppFrame } from "../components/AppFrame";
import { AppleSignInButton } from "../components/AppleSignInButton";
import { Button } from "../components/Button";
import { Checkbox } from "../components/Checkbox";
import { GoogleSignInButton } from "../components/GoogleSignInButton";
import { TopNavBar } from "../components/TopNavBar";
import { TextField } from "../components/TextField";
import {
  FULL_CONSENT,
  isAuthAvailable,
  linkSocialAccount,
  loginWithEmail,
  loginWithSocial,
  signupWithEmail,
  type AuthResult,
  type LinkRequirement,
  type SocialProvider,
} from "../lib/authApi";
import { restoreStashedRecords } from "../lib/recordsStore";
import { syncPendingRecords } from "../lib/snattyApi";

type Mode = "login" | "signup";

/** 가입 필수 동의 체크 상태(와이어프레임 C3·E1) */
interface ConsentState {
  age14: boolean;
  terms: boolean;
  privacy: boolean;
}
const NO_CONSENT: ConsentState = { age14: false, terms: false, privacy: false };
const allAgreed = (c: ConsentState) => c.age14 && c.terms && c.privacy;

/**
 * 소셜 로그인 후속 단계.
 * - consent: 신규 사용자 → 필수 동의 후 같은 토큰으로 재요청(C3)
 * - link: 같은 이메일 계정 있음 → 기존 계정으로 본인 확인 후 연결(C6·C7). linkToken은 메모리에만 둔다.
 * - restore: 이 기기에 남겨 둔 이 계정의 기록을 불러올지 확인(F5)
 */
type Step =
  | { kind: "consent"; provider: SocialProvider; idToken: string }
  | { kind: "link"; provider: SocialProvider; link: LinkRequirement }
  | { kind: "restore"; email: string; total: number; unsynced: number };

const PROVIDER_LABEL: Record<SocialProvider, string> = { apple: "Apple", google: "Google" };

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
  const [consent, setConsent] = useState<ConsentState>(NO_CONSENT);
  const [step, setStep] = useState<Step | null>(null);
  const [linkPassword, setLinkPassword] = useState("");

  const available = isAuthAvailable();
  const isSignup = mode === "signup";

  const goBack = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.replace("/");
  }, [router]);

  const finish = useCallback(() => router.replace("/"), [router]);

  /** 로그인 성공 처리 — 이 기기에 남겨 둔 이 계정의 기록이 있으면 불러올지 먼저 묻는다(F5). */
  const onSignedIn = useCallback(
    (email: string, total: number, unsynced: number) => {
      if (total > 0) {
        setStep({ kind: "restore", email, total, unsynced });
        return;
      }
      finish();
    },
    [finish]
  );

  const handleResult = useCallback(
    (result: AuthResult, provider?: SocialProvider, idToken?: string) => {
      if (result.ok) {
        onSignedIn(result.email, result.stashed.total, result.stashed.unsynced);
        return;
      }
      if (result.kind === "consentRequired" && provider && idToken) {
        setConsent(NO_CONSENT);
        setStep({ kind: "consent", provider, idToken });
        return;
      }
      if (result.kind === "linkRequired" && provider && result.link) {
        setLinkPassword("");
        setStep({ kind: "link", provider, link: result.link });
        return;
      }
      if (result.kind === "alreadyExists") setMode("login");
      setFormError(result.message);
    },
    [onSignedIn]
  );

  const switchMode = () => {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setFieldErrors({});
    setFormError(null);
    setPasswordConfirm("");
    setConsent(NO_CONSENT);
  };

  const validate = () => {
    const errors: typeof fieldErrors = {};
    // 형식 최종 판단은 서버(zod email) — 여기선 빈 값·명백한 오타만 거른다
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "이메일 주소를 확인해 주세요.";
    if (isSignup && password.length < PASSWORD_MIN) errors.password = `비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요.`;
    if (!isSignup && password.length === 0) errors.password = "비밀번호를 입력해 주세요.";
    if (isSignup && password !== passwordConfirm) errors.confirm = "비밀번호가 서로 달라요.";
    setFieldErrors(errors);
    if (isSignup && !allAgreed(consent)) {
      setFormError("필수 항목에 동의해 주세요.");
      return false;
    }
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
        ? await signupWithEmail(email, password, FULL_CONSENT)
        : await loginWithEmail(email, password);
      handleResult(result);
    } finally {
      setIsSubmitting(false);
    }
  };

  /** 연결 단계에서 기존 계정 본인 확인이 끝나면 소셜 로그인을 연결한다(C7 → C8). */
  const completeLink = useCallback(
    async (link: LinkRequirement, signedIn: AuthResult) => {
      if (!signedIn.ok) {
        setFormError(signedIn.message);
        return;
      }
      const linked = await linkSocialAccount(link.linkToken);
      if (!linked.ok) {
        // 기존 계정 로그인은 끝난 상태 — 연결만 실패했음을 알리고 로그인은 유지한다.
        setStep(null);
        setFormError(linked.message);
        return;
      }
      onSignedIn(signedIn.email, signedIn.stashed.total, signedIn.stashed.unsynced);
    },
    [onSignedIn]
  );

  const onSocialCredential = useCallback(
    async (provider: SocialProvider, idToken: string) => {
      if (isSubmitting) return; // 중복 제출 방지
      setFormError(null);
      setIsSubmitting(true);
      try {
        const result = await loginWithSocial(provider, idToken);
        // 연결 단계에서 기존 계정의 소셜 방법으로 본인 확인을 한 경우
        if (step?.kind === "link" && step.link.methods.includes(provider)) {
          await completeLink(step.link, result);
          return;
        }
        handleResult(result, provider, idToken);
      } finally {
        setIsSubmitting(false);
      }
    },
    [completeLink, handleResult, isSubmitting, step]
  );

  const onConsentSubmit = async () => {
    if (step?.kind !== "consent" || isSubmitting || !allAgreed(consent)) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      handleResult(await loginWithSocial(step.provider, step.idToken, FULL_CONSENT), step.provider, step.idToken);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onLinkWithPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step?.kind !== "link" || isSubmitting) return;
    if (linkPassword.length === 0) {
      setFormError("비밀번호를 입력해 주세요.");
      return;
    }
    setFormError(null);
    setIsSubmitting(true);
    try {
      await completeLink(step.link, await loginWithEmail(step.link.email, linkPassword));
    } finally {
      setIsSubmitting(false);
    }
  };

  const onRestore = async (load: boolean) => {
    if (step?.kind !== "restore" || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (load) {
        await restoreStashedRecords(step.email);
        void syncPendingRecords().catch((e: unknown) => {
          console.warn("[snatty] 불러온 기록 업로드 실패, 다음 기회에 재시도", e);
        });
      }
      finish();
    } finally {
      setIsSubmitting(false);
    }
  };

  const cancelStep = () => {
    setStep(null);
    setFormError(null);
    setLinkPassword("");
  };

  const onGoogle = useCallback((t: string) => void onSocialCredential("google", t), [onSocialCredential]);
  const onApple = useCallback((t: string) => void onSocialCredential("apple", t), [onSocialCredential]);

  // TODO: 시안 확인 — 아래 단계 화면(C3 동의·C6/C7 연결·F5 불러오기)은 와이어프레임 v2 기준 임시 배치.
  const titleClass =
    "font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeHeadlineS,24px)] font-bold leading-[1.3] whitespace-pre-line text-[color:var(--colorElementBase1Default,#35363b)]";
  const bodyClass =
    "font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorElementBase2Default,#5e6068)]";

  const updateConsent = (next: ConsentState) => {
    setConsent(next);
    setFormError(null); // 동의를 바꾸면 이전 "필수 항목에 동의해 주세요" 안내를 지운다
  };

  const consentChecks = (disabled: boolean): ReactNode => (
    <div className="flex flex-col gap-[var(--gridGapM,8px)]">
      <Checkbox
        name="consentAll"
        label="전체 동의"
        checked={allAgreed(consent)}
        disabled={disabled}
        onChange={(e) => {
          const v = e.target.checked;
          updateConsent({ age14: v, terms: v, privacy: v });
        }}
      />
      <Checkbox
        name="consentAge14"
        label="(필수) 만 14세 이상이에요"
        checked={consent.age14}
        disabled={disabled}
        onChange={(e) => updateConsent({ ...consent, age14: e.target.checked })}
      />
      {/* TODO: 약관·개인정보 처리방침 본문 링크 — 법률 검토 후 연결 */}
      <Checkbox
        name="consentTerms"
        label="(필수) 이용약관 동의"
        checked={consent.terms}
        disabled={disabled}
        onChange={(e) => updateConsent({ ...consent, terms: e.target.checked })}
      />
      <Checkbox
        name="consentPrivacy"
        label="(필수) 개인정보 수집·이용 동의"
        checked={consent.privacy}
        disabled={disabled}
        onChange={(e) => updateConsent({ ...consent, privacy: e.target.checked })}
      />
    </div>
  );

  const errorView = formError && (
    <p role="alert" className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorSystemDangerDefault,#ff0000)]">
      {formError}
    </p>
  );

  let stepView: ReactNode = null;
  if (step?.kind === "consent") {
    stepView = (
      <>
        <p className={titleClass}>{"시작하기 전에\n확인해 주세요"}</p>
        {consentChecks(isSubmitting)}
        {errorView}
        <Button size="XL" fullWidth loading={isSubmitting} disabled={!allAgreed(consent)} onClick={onConsentSubmit}>
          동의하고 시작하기
        </Button>
        <Button variant="container" level="tertiary" size="S" onClick={cancelStep}>
          취소
        </Button>
      </>
    );
  } else if (step?.kind === "link") {
    const { link, provider } = step;
    const socialMethods = link.methods.filter((m): m is SocialProvider => m !== "password");
    stepView = (
      <>
        <p className={titleClass}>이미 가입한 계정이 있어요</p>
        <p className={bodyClass}>
          {link.email}으로 가입한 계정이 있어요. 그동안 쓴 기록은 그 계정에 보관돼 있어요. 기존 계정으로 한 번 더
          로그인하면 앞으로 {PROVIDER_LABEL[provider]}로도 같은 기록을 볼 수 있어요.
        </p>
        {link.methods.includes("password") && (
          <form className="flex flex-col gap-[var(--gridGapL,12px)]" onSubmit={onLinkWithPassword} noValidate>
            <TextField label="이메일" type="email" name="linkEmail" value={link.email} readOnly />
            <TextField
              label="비밀번호"
              type="password"
              name="linkPassword"
              autoComplete="current-password"
              placeholder="비밀번호"
              value={linkPassword}
              onChange={(e) => setLinkPassword(e.target.value)}
            />
            {errorView}
            <Button type="submit" size="XL" fullWidth loading={isSubmitting}>
              확인하고 연결하기
            </Button>
          </form>
        )}
        {socialMethods.length > 0 && (
          <div className="flex flex-col gap-[var(--gridGapM,8px)]">
            <p className={bodyClass}>기존 계정의 로그인 방법으로 확인해 주세요.</p>
            {socialMethods.includes("apple") && <AppleSignInButton onCredential={onApple} disabled={isSubmitting} />}
            {socialMethods.includes("google") && <GoogleSignInButton onCredential={onGoogle} disabled={isSubmitting} />}
            {!link.methods.includes("password") && errorView}
          </div>
        )}
        <Button variant="container" level="tertiary" size="S" onClick={cancelStep}>
          연결하지 않기
        </Button>
      </>
    );
  } else if (step?.kind === "restore") {
    stepView = (
      <>
        <p className={titleClass}>이 휴대폰에 남아 있는 기록이 있어요</p>
        <p className={bodyClass}>
          지난번 로그아웃할 때 남겨 둔 기록 {step.total}개를 불러올까요?
          {step.unsynced > 0 && ` 아직 계정에 올리지 못한 ${step.unsynced}개도 함께 올려요.`}
        </p>
        <Button size="XL" fullWidth loading={isSubmitting} onClick={() => void onRestore(true)}>
          불러오기
        </Button>
        <Button variant="container" level="tertiary" size="S" disabled={isSubmitting} onClick={() => void onRestore(false)}>
          불러오지 않기
        </Button>
      </>
    );
  }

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
        {step ? (
          stepView
        ) : (
          <>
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

          {isSignup && consentChecks(!available)}

          {errorView}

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
          </>
        )}
      </div>
    </AppFrame>
  );
}
