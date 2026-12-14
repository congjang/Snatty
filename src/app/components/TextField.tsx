"use client";

import { useId, type InputHTMLAttributes } from "react";
import clsx from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...args: Parameters<typeof clsx>) => twMerge(clsx(...args));

/**
 * 한 줄 입력창(이메일·비밀번호 등).
 *
 * Figma `Snatty_components` › textfield 페이지에는 여러 줄 `textarea`(type=filled|container,
 * state=placeholder|enable|error, size=XL~S)만 있고 한 줄 입력창은 없다. 그래서 textarea의
 * filled 타입 스타일(node 3273:1393 enable / 3273:1391 placeholder / 3273:1395 error)을 그대로
 * 가져오고, 높이는 Button L(48px)에 맞췄다.
 * TODO: 시안 확인 — 한 줄 입력창 컴포넌트·라벨·포커스 표시가 Figma에 추가되면 교체(높이·라벨 위치는 추측).
 */
export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** 입력창 위 라벨(스크린리더에도 연결됨) */
  label: string;
  /** 오류 문구 — 있으면 error 상태(Figma state=error)로 표시 */
  errorMessage?: string;
  /** 입력창 아래 도움말(오류가 없을 때만 표시) */
  helperText?: string;
}

export function TextField({
  label,
  errorMessage,
  helperText,
  className,
  id,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const message = errorMessage || helperText;

  return (
    <div className={cn("flex w-full flex-col gap-[var(--gridGapM,8px)]", className)}>
      <label
        htmlFor={inputId}
        className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] font-semibold leading-[1.2] text-[color:var(--colorElementBase2Default,#5e6068)]"
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={errorMessage ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          // Figma textarea filled: surface base1 배경, radius L, padding L/S, Label L Bold
          "h-[48px] w-full rounded-[var(--radiusL,12px)] bg-[color:var(--colorSurfaceBase1Default,#ffffff)] px-[var(--gridPaddingL,12px)] py-[var(--gridPaddingS,6px)]",
          "font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelL,18px)] font-bold leading-[1.2] text-[color:var(--colorElementBase1Default,#35363b)]",
          "placeholder:text-[color:var(--colorElementBase1Disabled,#00000033)]",
          // TODO: 시안 확인 — 포커스 링은 Button과 같은 규칙으로 임시 적용
          "outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--colorOutlinePrimaryDefault,#03584d)]",
          errorMessage && "ring-2 ring-[color:var(--colorSystemDangerDefault,#ff0000)] focus-visible:ring-[color:var(--colorSystemDangerDefault,#ff0000)]",
          "disabled:cursor-not-allowed disabled:opacity-50"
        )}
        {...rest}
      />
      {message && (
        <p
          id={messageId}
          role={errorMessage ? "alert" : undefined}
          className={cn(
            "font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] leading-[1.2]",
            errorMessage
              ? "text-[color:var(--colorSystemDangerDefault,#ff0000)]"
              : "text-[color:var(--colorElementBase3Default,#8f9099)]"
          )}
        >
          {message}
        </p>
      )}
    </div>
  );
}
