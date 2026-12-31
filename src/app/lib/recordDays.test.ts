import { describe, expect, it } from "vitest";
import {
  calendarDayTitle,
  dayKey,
  groupRecordsByDay,
  hasRecordInPeriod,
  isCurrentPeriod,
  listDayTitle,
  monthWeeks,
  movePeriod,
  weekDays,
} from "./recordDays";

const today = new Date(2026, 11, 14);
const at = (...args: [number, number, number, number?]) => ({
  createdAt: new Date(args[0], args[1], args[2], args[3] ?? 0).toISOString(),
});
describe("groupRecordsByDay", () => {
  it("입력 순서와 관계없이 최신 날짜, 같은 날은 최신 기록이 먼저 온다", () => {
    const groups = groupRecordsByDay([
      { id: "a", ...at(2026, 11, 12, 10) },
      { id: "b", ...at(2026, 11, 14, 8) },
      { id: "c", ...at(2026, 11, 14, 15) },
    ]);
    expect(groups.map((g) => [g.key, g.records.map((r) => r.id)])).toEqual([
      ["2026-12-14", ["c", "b"]],
      ["2026-12-12", ["a"]],
    ]);
  });

  it("자정 직전과 직후의 기록은 다른 날로 나눈다", () => {
    const groups = groupRecordsByDay([
      { createdAt: new Date(2026, 11, 13, 23, 59).toISOString() },
      { createdAt: new Date(2026, 11, 14, 0, 0).toISOString() },
    ]);
    expect(groups.map((g) => g.key)).toEqual(["2026-12-14", "2026-12-13"]);
  });

  it("날짜를 읽을 수 없는 기록이 있어도 나머지는 보여 준다", () => {
    expect(groupRecordsByDay([{ createdAt: "?" }, at(2026, 11, 14)])).toHaveLength(1);
  });
});

describe("날짜 제목", () => {
  it("오늘에만 '오늘'을 붙인다", () => {
    expect(listDayTitle(today, today)).toBe("오늘 · 2026.12.14 월요일");
    expect(listDayTitle(new Date(2026, 11, 7), today)).toBe("2026.12.07 월요일");
    expect(calendarDayTitle(today, today)).toBe("오늘 · 12월 14일 월요일");
    expect(calendarDayTitle(new Date(2026, 11, 12), today)).toBe("12월 12일 토요일");
  });
});

describe("달력 날짜", () => {
  it("월은 필요한 주만 만들고 다른 달 자리는 비운다", () => {
    const december = monthWeeks(today);
    expect(december).toHaveLength(5);
    expect(december[0].map((d) => d?.getDate() ?? null)).toEqual([null, null, 1, 2, 3, 4, 5]);
    expect(monthWeeks(new Date(2026, 1, 1))).toHaveLength(4);
    expect(monthWeeks(new Date(2026, 7, 1))).toHaveLength(6);
  });

  it("주는 일요일부터 시작하고 달이 바뀌어도 이어진다", () => {
    expect(weekDays(new Date(2026, 11, 2)).map((d) => d.getDate())).toEqual([29, 30, 1, 2, 3, 4, 5]);
  });

  it("오늘이 들어 있는 달과 주를 구분한다", () => {
    expect(isCurrentPeriod("month", new Date(2026, 11, 1), today)).toBe(true);
    expect(isCurrentPeriod("week", new Date(2026, 11, 1), today)).toBe(false);
  });
});

describe("기간 이동", () => {
  const move = (mode: "month" | "week", from: Date, direction: -1 | 1, now = today) =>
    dayKey(movePeriod(mode, from, direction, now));

  it("지난달은 같은 날짜, 지난주는 같은 요일을 선택한다", () => {
    expect(move("month", today, -1)).toBe("2026-11-14");
    expect(move("week", today, -1)).toBe("2026-12-07");
    expect(move("week", new Date(2026, 11, 2), -1)).toBe("2026-11-25");
    expect(move("month", new Date(2026, 0, 14), -1)).toBe("2025-12-14");
  });

  it("같은 날짜가 없는 달은 말일을 선택한다", () => {
    const end = new Date(2026, 11, 31);
    expect(move("month", end, -1, end)).toBe("2026-11-30");
    expect(move("month", new Date(2026, 0, 31), 1)).toBe("2026-02-28");
  });

  it("다음으로 넘겨도 오늘보다 뒤는 선택하지 않는다", () => {
    expect(move("month", new Date(2026, 10, 10), 1)).toBe("2026-12-10");
    expect(move("month", new Date(2026, 10, 20), 1)).toBe("2026-12-14");
    expect(move("week", new Date(2026, 11, 12), 1)).toBe("2026-12-14");
  });

  it("이번 달·이번 주에서는 다음으로 넘어가지 않는다", () => {
    const day = new Date(2026, 11, 13);
    expect(movePeriod("month", day, 1, today)).toBe(day);
    expect(movePeriod("week", day, 1, today)).toBe(day);
  });
});

describe("기간 안의 기록", () => {
  it("보여 주는 달·주에 기록이 있는지 구분한다", () => {
    const recorded = new Set(["2026-12-07"]);
    expect(hasRecordInPeriod("month", today, recorded)).toBe(true);
    expect(hasRecordInPeriod("week", today, recorded)).toBe(false);
    expect(hasRecordInPeriod("week", new Date(2026, 11, 12), recorded)).toBe(true);
  });
});
