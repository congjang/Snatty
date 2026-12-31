"use client";

import { useMemo, useState } from "react";
import type { WeatherIconName } from "../../icons";
import {
  calendarDayTitle,
  dayKey,
  movePeriod,
  switchMode,
  type CalendarMode,
  type CalendarPosition,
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
  const [position, setPosition] = useState<CalendarPosition>({ anchor: today, selected: today });
  const { anchor, selected } = position;

  const byDay = useMemo(() => new Map(days.map((day) => [day.key, day.items])), [days]);
  const recordedDays = useMemo(() => new Set(byDay.keys()), [byDay]);
  const items = selected ? (byDay.get(dayKey(selected)) ?? []) : [];

  const toggleMode = () => {
    const next = mode === "month" ? "week" : "month";
    setPosition(switchMode(next, position, today, recordedDays));
    onModeChange(next);
  };

  return (
    <div className="flex flex-col gap-[var(--gridGapXL,16px)]">
      <div className="px-[var(--gridPaddingXL,24px)]">
        <RecordCalendar
          mode={mode}
          anchor={anchor}
          selected={selected}
          today={today}
          recordedDays={recordedDays}
          onSelect={(day) => setPosition({ anchor: day, selected: day })}
          onMove={(direction) => setPosition(movePeriod(mode, position, direction, today, recordedDays))}
          onToggleMode={toggleMode}
        />
      </div>

      {selected && items.length > 0 ? (
        <DayRecordPager key={dayKey(selected)} title={calendarDayTitle(selected, today)} items={items} />
      ) : (
        <div className="px-[var(--gridPaddingXL,24px)]">
          {!selected ? (
            mode === "month" ? (
              <EmptyNotice
                title={`${anchor.getMonth() + 1}월에는 남긴 기록이 없어요`}
                description="다른 달을 보려면 위에서 달을 바꿔 보세요."
              />
            ) : (
              <EmptyNotice
                title="이 주에는 남긴 기록이 없어요"
                description="다른 주를 보려면 위에서 주를 바꿔 보세요."
              />
            )
          ) : dayKey(selected) === dayKey(today) ? (
            <EmptyNotice title="오늘은 아직 기록이 없어요">
              <Button fullWidth onClick={onWrite}>
                기록하기
              </Button>
            </EmptyNotice>
          ) : (
            <EmptyNotice title={`${selected.getMonth() + 1}월 ${selected.getDate()}일에는 남긴 기록이 없어요`} />
          )}
        </div>
      )}
    </div>
  );
}
