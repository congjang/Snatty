import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { RecordCalendarView } from "../app/components/RecordCalendarView";

const meta: Meta<typeof RecordCalendarView> = {
  title: "Components/RecordCalendarView",
  component: RecordCalendarView,
  tags: ["autodocs"],
  args: {
    today: new Date(2026, 11, 14),
    mode: "month",
    days: [
      {
        key: "2026-12-14",
        items: [
          { id: "1", timeLabel: "오후 3:12", body: "퇴근길에 한 정거장 먼저 내려서 걸었다. 바람이 차가웠는데 이상하게 기분이 좋았다." },
          { id: "2", timeLabel: "오전 8:05", body: "아침 공기가 맑다." },
        ],
      },
      { key: "2026-12-12", items: [{ id: "3", timeLabel: "오후 7:20", body: "오랜만에 만난 친구와 한참 걸었다." }] },
    ],
  },
  decorators: [
    (Story) => (
      <div className="w-[390px]">
        <Story />
      </div>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof RecordCalendarView>;

export const Month: Story = {};
export const Week: Story = { args: { mode: "week" } };
export const NoRecordToday: Story = { args: { days: [] } };
