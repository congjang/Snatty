import type { Meta, StoryObj } from "@storybook/react-webpack5";
import { RecordList } from "../app/components/RecordList";

const meta: Meta<typeof RecordList> = {
  title: "Components/RecordList",
  component: RecordList,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="w-[390px]">
        <Story />
      </div>
    ),
  ],
};

export default meta;

type Story = StoryObj<typeof RecordList>;

export const Default: Story = {
  args: {
    groups: [
      { key: "2026-12-14", title: "오늘 · 2026.12.14 월요일", items: [{ id: "1", timeLabel: "오전 8:05", body: "아침 공기가 맑다." }] },
      { key: "2026-12-13", title: "2026.12.13 일요일", items: [{ id: "2", timeLabel: "오후 9:40", body: "눈이 올 것 같은 밤." }] },
    ],
  },
};
export const Empty: Story = { args: { groups: [] } };
