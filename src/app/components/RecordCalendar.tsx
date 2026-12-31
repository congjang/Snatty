"use client";

import { Button } from "./Button";
import { CalendarDateHeader } from "./CalendarDateHeader";
import { CalendarDay } from "./CalendarDay";
import { FunctionalIcon } from "./FunctionalIcon";
import {
  calendarDayTitle,
  dayKey,
  isCurrentPeriod,
  monthWeeks,
  weekDays,
  type CalendarMode,
} from "../lib/recordDays";

export interface RecordCalendarProps {
  mode: CalendarMode;
  /** 선택한 날. 이 날짜가 들어 있는 달·주를 보여 준다 */
  selected: Date;
  today: Date;
  /** 기록이 있는 날(`2026-12-14`) — 점으로 표시 */
  recordedDays: ReadonlySet<string>;
  onSelect: (day: Date) => void;
  onMove: (direction: -1 | 1) => void;
  onToggleMode: () => void;
}

const NAV_BUTTON =
  "flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[color:var(--colorElementBase1Default,#35363b)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--colorOutlinePrimaryDefault,#03584d)] aria-disabled:cursor-not-allowed aria-disabled:text-[color:var(--colorElementBase1Disabled,rgba(0,0,0,0.3))]";

/**
 * 기록 달력(월·주) — 와이어프레임 CA1·CA2(1864:2672, 1864:2799).
 * 아래 기록 목록을 가로로 넘기므로, 달력은 ‹ › 버튼으로만 넘겨 두 동작이 겹치지 않게 한다.
 */
export function RecordCalendar({
  mode,
  selected,
  today,
  recordedDays,
  onSelect,
  onMove,
  onToggleMode,
}: RecordCalendarProps) {
  const weeks = mode === "month" ? monthWeeks(selected) : [weekDays(selected)];
  const unit = mode === "month" ? "달" : "주";
  const isCurrent = isCurrentPeriod(mode, selected, today);
  const todayKey = dayKey(today);
  const selectedKey = dayKey(selected);
  const [weekStart, , , , , , weekEnd] = weekDays(selected);
  const weekRange = `${weekStart.getMonth() + 1}월 ${weekStart.getDate()}일부터 ${weekEnd.getMonth() + 1}월 ${weekEnd.getDate()}일까지`;
  const title = `${selected.getFullYear()}년 ${selected.getMonth() + 1}월`;

  return (
    <section
      aria-label="기록 달력"
      className="flex w-full flex-col rounded-[var(--gridRadiusXL,16px)] bg-[color:var(--colorBackgroundBase1Default,#ffffff)] p-[var(--gridPaddingS,8px)]"
    >
      <div className="flex items-center justify-between">
        <button type="button" aria-label={`이전 ${unit}`} onClick={() => onMove(-1)} className={NAV_BUTTON}>
          <FunctionalIcon name="Chevron left" size={20} />
        </button>
        <h2
          aria-live="polite"
          className="font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeTitleM,16px)] font-[number:var(--typographyFontWeightTitleM,600)] leading-[var(--typographyLineHeightTitleM,1.6)] text-[color:var(--colorElementBase1Default,#35363b)]"
        >
          {title}
          {/* 같은 달 안에서 주만 바뀌면 제목이 그대로라, 스크린리더에는 날짜 범위까지 알린다 */}
          {mode === "week" && (
            <span className="sr-only">
              {` ${weekRange}`}
            </span>
          )}
        </h2>
        <button
          type="button"
          aria-label={`다음 ${unit}`}
          onClick={() => {
            if (!isCurrent) onMove(1);
          }}
          // disabled를 쓰면 이번 달·주에 도착한 순간 키보드 포커스를 잃는다
          aria-disabled={isCurrent}
          className={NAV_BUTTON}
        >
          <FunctionalIcon name="Chevron right" size={20} />
        </button>
      </div>

      <div role="table" aria-label={title} className="flex flex-col gap-[var(--gridGapS,4px)]">
        <CalendarDateHeader />
        {weeks.map((week, row) => (
          <div key={row} role="row" className="flex">
            {week.map((day, col) => {
              if (!day) return <div key={col} role="cell" className="min-w-0 flex-1" />;
              const key = dayKey(day);
              const recorded = recordedDays.has(key);
              return (
                <div key={col} role="cell" className="flex min-w-0 flex-1 justify-center">
                  <CalendarDay
                    date={day}
                    state={
                      key > todayKey
                        ? "disabled"
                        : key === todayKey
                          ? "today"
                          : day.getDay() === 0
                            ? "holiday"
                            : "enable"
                    }
                    showRecorded={recorded}
                    isSelected={key === selectedKey}
                    ariaLabel={`${calendarDayTitle(day, today)}${recorded ? ", 기록 있음" : ""}`}
                    onClick={onSelect}
                    // 폭이 390px보다 좁은 휴대폰에서는 칸에 맞춰 원을 줄인다(최대 44px)
                    className="aspect-square h-auto w-full max-w-11 shrink"
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <Button variant="container" level="tertiary" size="S" fullWidth onClick={onToggleMode} className="mt-1 h-[36px]">
        {mode === "month" ? "접어서 한 주만 보기" : "펼쳐서 한 달 보기"}
      </Button>
    </section>
  );
}
