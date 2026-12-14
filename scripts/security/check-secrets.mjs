#!/usr/bin/env node
// 커밋 금지 파일과 시크릿 형식을 검사한다. 값 자체는 출력하지 않는다(CLAUDE.md §5-1).
//   node scripts/security/check-secrets.mjs --staged  → 커밋하려는 파일만 (Git pre-commit 훅)
//   node scripts/security/check-secrets.mjs --all     → Git이 추적하는 모든 파일 (CI)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const mode = process.argv.includes("--all") ? "all" : "staged";
const SELF = "scripts/security/check-secrets.mjs";

// 파일 이름만으로 막는 항목: 환경변수 파일, 서명 키·인증서, 모바일 서명·설정 파일
const FORBIDDEN_FILES = [
  { test: (p) => /(^|\/)\.env(\..+)?$/.test(p) && !/(^|\/)\.env\.example$/.test(p), why: "환경변수 파일(.env*)" },
  { test: (p) => /\.(pem|key|p8|p12|pfx|jks|keystore|mobileprovision)$/i.test(p), why: "서명 키·인증서" },
  { test: (p) => /(^|\/)(google-services\.json|GoogleService-Info\.plist)$/.test(p), why: "Firebase 설정 파일" },
  { test: (p) => /(^|\/)credentials\.json$/.test(p), why: "EAS·서비스 자격증명 파일" },
  { test: (p) => /(^|\/)\.claude\/settings\.local\.json$/.test(p), why: "Claude Code 개인 설정" },
  { test: (p) => /(^|\/)id_(rsa|ecdsa|ed25519)$/.test(p), why: "SSH 개인 키" },
];

// 내용으로 막는 항목: 알려진 키 형식. 이 파일이 스스로 걸리지 않도록 문자열을 나눠 만든다.
const B = "-----BEGIN";
const CONTENT_RULES = [
  { re: new RegExp(B + " (RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----"), why: "개인 키 블록" },
  { re: new RegExp("AKIA" + "[0-9A-Z]{16}"), why: "AWS 액세스 키" },
  { re: new RegExp("gh" + "[pousr]_[A-Za-z0-9]{36,}"), why: "GitHub 토큰" },
  { re: new RegExp("github" + "_pat_[A-Za-z0-9_]{40,}"), why: "GitHub 토큰" },
  { re: new RegExp("sk-" + "ant-[A-Za-z0-9_-]{20,}"), why: "Anthropic API 키" },
  { re: new RegExp("sk-" + "(proj-)?[A-Za-z0-9]{32,}"), why: "OpenAI API 키" },
  { re: new RegExp("AI" + "za[0-9A-Za-z_-]{35}"), why: "Google API 키" },
  { re: new RegExp("xox" + "[baprs]-[A-Za-z0-9-]{10,}"), why: "Slack 토큰" },
  { re: new RegExp("sntrys_" + "[A-Za-z0-9_=+/]{20,}"), why: "Sentry 인증 토큰" },
  // 비밀번호가 들어간 DB 접속 주소(로컬 개발 주소는 허용)
  {
    re: /postgres(ql)?:\/\/[^:\s"'/]+:[^@\s"']+@(?!(localhost|127\.0\.0\.1|postgres|db)[:/"'\s])/,
    why: "비밀번호가 포함된 DB 접속 주소",
  },
];

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

const files = (
  mode === "all"
    ? git(["ls-files", "-z"])
    : git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"])
)
  .split("\0")
  .filter(Boolean);

const problems = [];
for (const file of files) {
  const p = file.split(path.sep).join("/");
  const fileRule = FORBIDDEN_FILES.find((r) => r.test(p));
  if (fileRule) {
    problems.push(`${p}  ← ${fileRule.why}`);
    continue;
  }
  if (p === SELF) continue;

  let text;
  try {
    // staged 모드는 작업 폴더가 아니라 커밋될 내용(인덱스)을 읽는다
    text = mode === "staged" ? git(["show", `:${p}`]) : readFileSync(p, "utf8");
  } catch {
    continue;
  }
  if (text.includes("\0")) continue; // 바이너리 파일

  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const hit = CONTENT_RULES.find((r) => r.re.test(line));
    if (hit) problems.push(`${p}:${i + 1}  ← ${hit.why}`);
  });
}

if (problems.length > 0) {
  console.error("커밋 금지 항목이 발견됐습니다 (값은 출력하지 않습니다):");
  for (const line of problems) console.error(`  - ${line}`);
  console.error("");
  console.error("조치: git rm --cached <파일> 로 추적을 해제하고 .gitignore에 추가하세요.");
  console.error("이미 푸시된 키라면 저장소에서 지우는 것만으로는 부족합니다. 해당 키를 폐기하고 새로 발급하세요.");
  process.exit(1);
}
console.log(`시크릿 점검 통과 (${mode === "all" ? "추적 파일" : "커밋 대상"} ${files.length}개)`);
