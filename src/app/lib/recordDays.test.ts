import { describe, expect, it } from "vitest";
import {
  calendarDayTitle,
  dayKey,
  groupRecordsByDay,
  isCurrentPeriod,
  listDayTitle,
  monthWeeks,
  movePeriod,
  switchMode,
  weekDays,
} from "./recordDays";

const today = new Date(2026, 11, 14);
const at = (...args: [number, number, number, number?]) => ({
  createdAt: new Date(args[0], args[1], args[2], args[3] ?? 0).toISOString(),
});
const keys = (position: { anchor: Date; selected: Date | null }) => [
  dayKey(position.anchor),
  position.selected && dayKey(position.selected),
];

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
  const recorded = new Set(["2026-10-05", "2026-10-20", "2026-12-07", "2026-12-12"]);
  const start = { anchor: today, selected: today };

  it("이전 달에 기록이 없으면 선택 없이, 있으면 가장 최근 기록일을 연다", () => {
    const november = movePeriod("month", start, -1, today, recorded);
    expect(keys(november)).toEqual(["2026-11-01", null]);
    expect(keys(movePeriod("month", november, -1, today, recorded))).toEqual(["2026-10-20", "2026-10-20"]);
    expect(keys(movePeriod("month", november, 1, today, recorded))).toEqual(["2026-12-14", "2026-12-14"]);
  });

  it("31일에서 이동해도 달을 건너뛰지 않는다", () => {
    const end = new Date(2026, 11, 31);
    expect(keys(movePeriod("month", { anchor: end, selected: end }, -1, end, new Set()))[0]).toBe("2026-11-01");
  });

  it("이번 달·이번 주에서는 다음으로 넘어가지 않는다", () => {
    expect(movePeriod("month", start, 1, today, recorded)).toBe(start);
    expect(movePeriod("week", start, 1, today, recorded)).toBe(start);
  });

  it("주 단위로 이동한다", () => {
    const lastWeek = movePeriod("week", start, -1, today, recorded);
    expect(keys(lastWeek)).toEqual(["2026-12-12", "2026-12-12"]);
    // 이번 주로 돌아오면 오늘을 선택한다
    expect(keys(movePeriod("week", lastWeek, 1, today, recorded))).toEqual(["2026-12-14", "2026-12-14"]);
  });
});

describe("월·주 전환", () => {
  it("선택한 날은 유지한다", () => {
    const position = { anchor: today, selected: today };
    expect(switchMode("week", position, today, new Set())).toBe(position);
  });

  it("기록 없는 주에서 한 달로 펼치면 그 달의 기록일을 다시 고른다", () => {
    const position = { anchor: new Date(2026, 9, 28), selected: null };
    expect(keys(switchMode("month", position, today, new Set(["2026-10-05"])))).toEqual(["2026-10-05", "2026-10-05"]);
  });
});
