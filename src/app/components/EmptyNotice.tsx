import type { ReactNode } from "react";

export interface EmptyNoticeProps {
  title: string;
  description?: string;
  /** 안내 아래에 놓는 버튼 */
  children?: ReactNode;
}

/** 기록이 없을 때의 안내 문구 — 와이어프레임 ES5~ES7, CA3 */
export function EmptyNotice({ title, description, children }: EmptyNoticeProps) {
  return (
    <div className="flex w-full flex-col gap-[var(--gridGapXL,16px)] py-[var(--gridPaddingXL,24px)] text-center font-[family-name:var(--typographyFontFamily)]">
      <div className="flex flex-col gap-[var(--gridGapM,8px)]">
        <p className="text-[length:var(--typographyFontSizeTitleL,18px)] font-[number:var(--typographyFontWeightTitleL,600)] leading-[var(--typographyLineHeightTitleL,1.6)] text-[color:var(--colorElementBase1Default,#35363b)]">
          {title}
        </p>
        {description && (
          <p className="text-[length:var(--typographyFontSizeBodyS,14px)] font-[number:var(--typographyFontWeightBodyS,500)] leading-[var(--typographyLineHeightBodyS,1.6)] text-[color:var(--colorElementBase2Default,#5e6068)]">
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
