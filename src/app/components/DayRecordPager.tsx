"use client";

import { useRef, useState } from "react";
import type { WeatherIconName } from "../../icons";
import { useFreeScroll } from "../lib/useFreeScroll";
import { FeedRecordCard } from "./FeedRecordCard";

export interface DayRecordPagerProps {
  /** 예: `오늘 · 12월 14일 월요일` */
  title: string;
  /** 최신 기록이 맨 앞 */
  items: { id: string; timeLabel: string; body: string; weatherIcon?: WeatherIconName | null }[];
}

const CARD_SELECTOR = "[data-pager-card]";

/** 왼쪽에 가장 가까운 카드의 순번. 끝까지 넘겼으면 마지막 카드 */
function currentIndex(scroller: HTMLElement): number {
  const cards = Array.from(scroller.querySelectorAll<HTMLElement>(CARD_SELECTOR));
  const max = scroller.scrollWidth - scroller.clientWidth;
  if (max > 0 && scroller.scrollLeft >= max - 1) return cards.length - 1;
  const first = cards[0]?.offsetLeft ?? 0;
  const distance = cards.map((card) => Math.abs(card.offsetLeft - first - scroller.scrollLeft));
  return distance.indexOf(Math.min(...distance));
}

/** 달력에서 고른 날의 기록을 가로로 넘겨 보는 목록 — 와이어프레임 `선택한 날의 기록`(1864:2791) */
export function DayRecordPager({ title, items }: DayRecordPagerProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // 세로 휠은 화면 스크롤에 써야 하므로 가로 이동으로 바꾸지 않는다
  const scrollHandlers = useFreeScroll(scrollerRef, CARD_SELECTOR, { wheelToHorizontal: false });

  return (
    <section aria-label={title} className="flex flex-col gap-[var(--gridGapM,8px)]">
      <div className="flex items-center justify-between px-[var(--gridPaddingXL,24px)] font-[family-name:var(--typographyFontFamily)] text-[length:var(--typographyFontSizeLabelS,14px)] font-[number:var(--typographyFontWeightLabelS,500)] leading-[var(--typographyLineHeightLabelS,1.2)] text-[color:var(--colorElementBase2Default,#5e6068)]">
        <h2>{title}</h2>
        {items.length > 1 && (
          <p>
            <span aria-hidden data-pager-count>
              {Math.min(index + 1, items.length)}/{items.length}
            </span>
            <span className="sr-only">{`${items.length}개 중 ${Math.min(index + 1, items.length)}번째 기록`}</span>
          </p>
        )}
      </div>
      <div
        ref={scrollerRef}
        role="group"
        aria-label={`${title} 기록 목록`}
        tabIndex={0}
        onScroll={(e) => setIndex(currentIndex(e.currentTarget))}
        className="no-scrollbar relative w-full cursor-grab select-none touch-pan-y overflow-x-auto overflow-y-hidden overscroll-x-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--colorOutlinePrimaryDefault,#03584d)] active:cursor-grabbing"
        {...scrollHandlers}
      >
        <ul className="flex w-max gap-[var(--gridGapM,8px)] px-[var(--gridPaddingXL,24px)]">
          {items.map((item) => (
            <li key={item.id} data-pager-card className="flex w-[300px]">
              <FeedRecordCard
                timeLabel={item.timeLabel}
                weatherIcon={item.weatherIcon}
                body={item.body}
                maxLines={4}
                className="min-h-[150px]"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
