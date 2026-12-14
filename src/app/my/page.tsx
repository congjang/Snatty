"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { TopNavBar } from "../components/TopNavBar";
import { Fab } from "../components/Fab";
import { signOut } from "../lib/authApi";
import { getUnsyncedRecords } from "../lib/recordsStore";
import { getSignedInEmail } from "../lib/session";
import { syncPendingRecords } from "../lib/snattyApi";

export default function MyPage() {
  const router = useRouter();
  // localStorage는 브라우저에서만 읽을 수 있어 마운트 후 반영(하이드레이션 불일치 방지)
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  /** 로그아웃하면 지워질 미동기화 기록 수 — 있으면 한 번 더 눌러야 로그아웃 */
  const [pendingLogoutCount, setPendingLogoutCount] = useState<number | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    setSignedInEmail(getSignedInEmail());
  }, []);

  const onLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      if (pendingLogoutCount === null) {
        // 로그아웃은 이 기기의 기록을 지운다(session.logout) — 서버에 못 올린 기록이 있으면 먼저 알린다
        await syncPendingRecords().catch(() => undefined);
        const unsynced = getUnsyncedRecords().length;
        if (unsynced > 0) {
          setPendingLogoutCount(unsynced);
          return;
        }
      }
      await signOut();
      setSignedInEmail(null);
      setPendingLogoutCount(null);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <main className="relative flex min-h-0 h-[100dvh] max-h-[844px] md:max-h-[1024px] w-full max-w-[390px] md:max-w-[744px] flex-col overflow-hidden rounded-3xl bg-[var(--colorBackgroundBase2Default,#f2f2f3)] shadow-xl">
        {/* 상단 TopNav — 마이페이지 */}
        <TopNavBar type="Sub" headline="마이페이지" showButtons={false} />

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 py-4 pb-24">
          {/* 계정 — TODO: 시안 확인. MyProfileCard 시안이 나오면 그 안으로 옮긴다(임시 배치) */}
          <Card>
            {signedInEmail ? (
              <div className="flex flex-col gap-[var(--gridGapM,8px)]">
                <p className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelM,16px)] font-semibold text-[color:var(--colorElementBase1Default,#35363b)]">
                  {signedInEmail}
                </p>
                {pendingLogoutCount !== null && (
                  <p
                    role="alert"
                    className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorSystemDangerDefault,#ff0000)]"
                  >
                    서버에 아직 올라가지 않은 기록 {pendingLogoutCount}개가 이 기기에서 지워져요. 그래도 로그아웃하려면 한 번 더 눌러 주세요.
                  </p>
                )}
                <Button variant="outlined" level="secondary" size="M" fullWidth loading={isSigningOut} onClick={onLogout}>
                  {pendingLogoutCount !== null ? "그래도 로그아웃" : "로그아웃"}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-[var(--gridGapM,8px)]">
                <p className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.4] text-[color:var(--colorElementBase2Default,#5e6068)]">
                  지금은 기록이 이 기기에만 저장돼요. 로그인하면 안전하게 보관돼요.
                </p>
                <Button size="M" fullWidth onClick={() => router.push("/login")}>
                  로그인 · 가입하기
                </Button>
              </div>
            )}
          </Card>

          {/* 프로필 카드 영역 — 아직 전용 컴포넌트 없음 → red static 컨테이너 */}
          <div className="rounded-2xl bg-red-200 p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-red-300" />
              <div>
                <p className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeHeadlineXS,20px)] font-bold text-[var(--colorElementBase1Default,#35363b)]">
                  협업이
                </p>
                <p className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeCaptionM,10px)] text-[var(--colorElementBase2Default,#5e6068)]">
                  figmastudy@mail.com
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button className="h-12 rounded-lg bg-red-300 text-sm font-semibold text-[var(--colorElementBase1Default,#35363b)]">
                프로필 편집
              </button>
              <button className="h-12 rounded-lg bg-red-300 text-sm font-semibold text-[var(--colorElementBase1Default,#35363b)]">
                내 활동 보기
              </button>
            </div>
          </div>

          {/* 설정 리스트 — List 컴포넌트로 대체 가능하지만, 아직 전용 구조 없으므로 red 컨테이너로 표시 */}
          <Card className="bg-red-200">
            <div className="space-y-2 text-[length:var(--typographyFontSizeLabelM,16px)] font-semibold text-[var(--colorElementBase1Default,#35363b)]">
              <div>나의 활동</div>
              <div>기록하기 설정</div>
              <div>목표 설정</div>
              <div>모아보기 설정</div>
              <div>개인정보 설정</div>
            </div>
          </Card>

          <Card className="bg-red-200">
            <div className="space-y-2 text-[length:var(--typographyFontSizeLabelM,16px)] font-semibold text-[var(--colorElementBase3Default,#8f9099)]">
              <div>앱 설정</div>
              <div>문의하기</div>
              <div>정보 수정 제안</div>
            </div>
          </Card>
        </div>

        {/* FAB — 새 기록 추가 */}
        <div className="pointer-events-none absolute inset-0 z-20">
          <Fab
            variant="primary"
            size="L"
            className="pointer-events-auto absolute bottom-6 right-6"
            aria-label="새 기록 추가"
            onClick={() => router.push("/")}
          />
        </div>
      </main>
    </div>
  );
}

