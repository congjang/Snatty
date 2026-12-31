/** 기록을 날짜 단위로 묶고, 달력(월·주)에 필요한 날짜를 계산한다. 모든 날짜는 기기의 시간대 기준. */

export type CalendarMode = "month" | "week";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** `2026-12-14` 형태의 날짜 키 */
export function dayKey(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

/** 리스트의 날짜 제목 — `2026.12.13 일요일`, 오늘이면 앞에 `오늘 · ` */
export function listDayTitle(day: Date, today: Date): string {
  const label = `${dayKey(day).replaceAll("-", ".")} ${WEEKDAYS[day.getDay()]}요일`;
  return dayKey(day) === dayKey(today) ? `오늘 · ${label}` : label;
}

/** 달력 아래의 날짜 제목 — `12월 12일 토요일`, 오늘이면 앞에 `오늘 · ` */
export function calendarDayTitle(day: Date, today: Date): string {
  const label = `${day.getMonth() + 1}월 ${day.getDate()}일 ${WEEKDAYS[day.getDay()]}요일`;
  return dayKey(day) === dayKey(today) ? `오늘 · ${label}` : label;
}

export interface DayGroup<T> {
  key: string;
  day: Date;
  records: T[];
}

/** 최신 날짜가 먼저, 같은 날 안에서도 최신 기록이 먼저 오도록 묶는다. 날짜를 읽을 수 없는 기록은 뺀다. */
export function groupRecordsByDay<T extends { createdAt: string }>(records: readonly T[]): DayGroup<T>[] {
  const dated = records
    .map((record) => ({ record, at: new Date(record.createdAt) }))
    .filter(({ at }) => !Number.isNaN(at.getTime()))
    .sort((a, b) => b.at.getTime() - a.at.getTime());

  const groups = new Map<string, DayGroup<T>>();
  for (const { record, at } of dated) {
    const key = dayKey(at);
    const group = groups.get(key);
    if (group) group.records.push(record);
    else groups.set(key, { key, day: startOfDay(at), records: [record] });
  }
  return Array.from(groups.values());
}

/** 일요일부터 시작하는 한 주 */
export function weekDays(anchor: Date): Date[] {
  return Array.from(
    { length: 7 },
    (_, i) => new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay() + i),
  );
}

/** 그 달에 필요한 주만큼의 행. 다른 달의 날짜 자리는 null */
export function monthWeeks(anchor: Date): (Date | null)[][] {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const lead = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((lead + count) / 7) }, (_, row) =>
    Array.from({ length: 7 }, (_, col) => {
      const date = row * 7 + col - lead + 1;
      return date >= 1 && date <= count ? new Date(year, month, date) : null;
    }),
  );
}

function periodDays(mode: CalendarMode, anchor: Date): Date[] {
  return mode === "week" ? weekDays(anchor) : monthWeeks(anchor).flat().filter((day) => day !== null);
}

/** 보여 주는 달·주에 오늘이 들어 있는지 — 다음 기간으로 넘길 수 없는 조건 */
export function isCurrentPeriod(mode: CalendarMode, anchor: Date, today: Date): boolean {
  const key = dayKey(today);
  return periodDays(mode, anchor).some((day) => dayKey(day) === key);
}

/** 보여 주는 달·주에 기록이 하나라도 있는지 */
export function hasRecordInPeriod(mode: CalendarMode, anchor: Date, recordedDays: ReadonlySet<string>): boolean {
  return periodDays(mode, anchor).some((day) => recordedDays.has(dayKey(day)));
}

/**
 * 이전(-1)·다음(1) 달 또는 주로 넘겼을 때 선택할 날. 기록 유무와 관계없이 같은 날짜(월)·같은 요일(주)을 고른다.
 * 그 달에 같은 날짜가 없으면 말일, 오늘보다 뒤면 오늘. 오늘이 들어 있는 기간 뒤로는 가지 않는다.
 */
export function movePeriod(mode: CalendarMode, selected: Date, direction: -1 | 1, today: Date): Date {
  if (direction === 1 && isCurrentPeriod(mode, selected, today)) return selected;
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const date = selected.getDate();
  if (mode === "week") return capAtToday(new Date(year, month, date + direction * 7), today);
  const lastDate = new Date(year, month + direction + 1, 0).getDate();
  return capAtToday(new Date(year, month + direction, Math.min(date, lastDate)), today);
}

function capAtToday(day: Date, today: Date): Date {
  return dayKey(day) > dayKey(today) ? startOfDay(today) : day;
}
