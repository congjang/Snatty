"use client";

import { useMemo, useState } from "react";
import type { WeatherIconName } from "../../icons";
import {
  calendarDayTitle,
  dayKey,
  hasRecordInPeriod,
  movePeriod,
  type CalendarMode,
} from "../lib/recordDays";
import { Button } from "./Button";
import { DayRecordPager } from "./DayRecordPager";
import { EmptyNotice } from "./EmptyNotice";
import { RecordCalendar } from "./RecordCalendar";

export interface RecordCalendarViewProps {
  /** 날짜 키(`2026-12-14`)별 기록, 최신 기록이 먼저 */
  days: { key: string; items: { id: string; timeLabel: string; body: string; weatherIcon?: WeatherIconName | null }[] }[];
  today: Date;
  mode: CalendarMode;
  onModeChange: (mode: CalendarMode) => void;
  onWrite: () => void;
}

/** 달력 보기 — 와이어프레임 CA1~CA3(1864:3077), 기록 없는 달·날은 ES6·ES7(1842:1943) */
export function RecordCalendarView({ days, today, mode, onModeChange, onWrite }: RecordCalendarViewProps) {
  // 달력을 열면 오늘이 선택된 상태로 시작한다
  const [selected, setSelected] = useState(today);

  const byDay = useMemo(() => new Map(days.map((day) => [day.key, day.items])), [days]);
  const recordedDays = useMemo(() => new Set(byDay.keys()), [byDay]);
  const items = byDay.get(dayKey(selected)) ?? [];

  return (
    <div className="flex flex-col gap-[var(--gridGapXL,16px)]">
      <div className="px-[var(--gridPaddingXL,24px)]">
        <RecordCalendar
          mode={mode}
          selected={selected}
          today={today}
          recordedDays={recordedDays}
          onSelect={setSelected}
          onMove={(direction) => setSelected(movePeriod(mode, selected, direction, today))}
          onToggleMode={() => onModeChange(mode === "month" ? "week" : "month")}
        />
      </div>

      {items.length > 0 ? (
        <DayRecordPager key={dayKey(selected)} title={calendarDayTitle(selected, today)} items={items} />
      ) : (
        <div className="px-[var(--gridPaddingXL,24px)]">
          {dayKey(selected) === dayKey(today) ? (
            <EmptyNotice title="오늘은 아직 기록이 없어요">
              <Button fullWidth onClick={onWrite}>
                기록하기
              </Button>
            </EmptyNotice>
          ) : hasRecordInPeriod(mode, selected, recordedDays) ? (
            <EmptyNotice title={`${selected.getMonth() + 1}월 ${selected.getDate()}일에는 남긴 기록이 없어요`} />
          ) : mode === "month" ? (
            <EmptyNotice
              title={`${selected.getMonth() + 1}월에는 남긴 기록이 없어요`}
              description="다른 달을 보려면 위에서 달을 바꿔 보세요."
            />
          ) : (
            <EmptyNotice
              title="이 주에는 남긴 기록이 없어요"
              description="다른 주를 보려면 위에서 주를 바꿔 보세요."
            />
          )}
        </div>
      )}
    </div>
  );
}
