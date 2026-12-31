"use client";

import type { WeatherIconName } from "../../icons";
import { CardOneLineNewRecordButton } from "./CardOneLineNewRecordButton";
import { Button } from "./Button";
import { EmptyNotice } from "./EmptyNotice";
import { FeedRecordCard } from "./FeedRecordCard";

export interface RecordListGroup {
  key: string;
  /** 예: `오늘 · 2026.12.14 월요일` */
  title: string;
  items: { id: string; timeLabel: string; body: string; weatherIcon?: WeatherIconName | null }[];
}

export interface RecordListProps {
  /** 최신 날짜 → 오래된 날짜 순 */
  groups: RecordListGroup[];
  onWrite: () => void;
}

/** 리스트 보기 — 와이어프레임 LS1·LS2(1864:2584, 1864:2633), 기록 0건은 ES5(1842:2178) */
export function RecordList({ groups, onWrite }: RecordListProps) {
  if (groups.length === 0) {
    return (
      <div className="flex min-h-full flex-col justify-center px-[var(--gridPaddingXL,24px)]">
        <EmptyNotice title="아직 남긴 기록이 없어요" description="기록을 남기면 날짜별로 여기에 모여요.">
          <Button fullWidth onClick={onWrite}>
            첫 기록 남기기
          </Button>
        </EmptyNotice>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[var(--gridGapXL,16px)] px-[var(--gridPaddingXL,24px)]">
      <CardOneLineNewRecordButton onClick={onWrite} />
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`day-${group.key}`} className="flex flex-col gap-[var(--gridGapM,8px)]">
          <h2
            id={`day-${group.key}`}
            className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] font-[number:var(--typographyFontWeightLabelS,500)] leading-[var(--typographyLineHeightLabelS,1.2)] text-[color:var(--colorElementBase2Default,#5e6068)]"
          >
            {group.title}
          </h2>
          <ul className="flex flex-col gap-[var(--gridGapM,8px)]">
            {group.items.map((item) => (
              <li key={item.id}>
                <FeedRecordCard timeLabel={item.timeLabel} weatherIcon={item.weatherIcon} body={item.body} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
