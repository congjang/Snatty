/**
 * 서버 응답 → 화면 분기 매핑(2026-12-14 서버 계약, PR #3).
 * 동의 화면·계정 연결 안내 등 화면 흐름이 이 분류에 의존하므로 고정한다.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("./snattyApi", () => ({
  getApiBaseUrl: () => "",
  getAccessToken: () => null,
  setAccessToken: () => {},
  syncPendingRecords: async () => {},
}));

const { classifyAuthFailure } = await import("./authApi");

describe("classifyAuthFailure", () => {
  it("이메일 로그인 401은 계정 존재 여부를 드러내지 않는 통일 문구", () => {
    const r = classifyAuthFailure("emailLogin", 401, { error: "x" });
    expect(r.kind).toBe("invalidCredentials");
    expect(r.message).toBe("이메일 또는 비밀번호가 올바르지 않아요.");
  });

  it("이메일 가입 409는 이미 가입된 이메일", () => {
    expect(classifyAuthFailure("emailSignup", 409, {}).kind).toBe("alreadyExists");
  });

  it("소셜 403 consent_required는 동의 단계로", () => {
    expect(classifyAuthFailure("social", 403, { error: "consent_required" }).kind).toBe("consentRequired");
  });

  it("소셜 409 link_required는 연결 정보를 검증해 넘긴다(알 수 없는 방법은 제외)", () => {
    const r = classifyAuthFailure("social", 409, {
      error: "link_required",
      email: "me@example.com",
      methods: ["password", "kakao", "apple"],
      linkToken: "token",
    });
    expect(r.kind).toBe("linkRequired");
    expect(r.link).toEqual({ email: "me@example.com", methods: ["password", "apple"], linkToken: "token" });
  });

  it("소셜 409인데 연결 정보가 없으면 서버 오류로 처리(로그인 진행 안 함)", () => {
    expect(classifyAuthFailure("social", 409, { error: "link_required" }).kind).toBe("server");
  });

  it("소셜 401은 이메일·비밀번호 문구가 아니라 소셜 실패 문구", () => {
    const r = classifyAuthFailure("social", 401, { error: "유효하지 않은 로그인 정보입니다" });
    expect(r.kind).toBe("socialFailed");
    expect(r.message).not.toContain("비밀번호");
    expect(classifyAuthFailure("social", 401, { error: "email_not_verified" }).kind).toBe("emailNotVerified");
  });

  it("소셜 503은 준비 중, 429는 시도 초과", () => {
    expect(classifyAuthFailure("social", 503, null).kind).toBe("socialNotConfigured");
    expect(classifyAuthFailure("emailLogin", 429, null).kind).toBe("rateLimited");
  });

  it("연결 요청 실패 분류", () => {
    expect(classifyAuthFailure("link", 401, null).kind).toBe("linkExpired");
    expect(classifyAuthFailure("link", 403, null).kind).toBe("linkMismatch");
    expect(classifyAuthFailure("link", 409, null).kind).toBe("linkConflict");
  });
});
