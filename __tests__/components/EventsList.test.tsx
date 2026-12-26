/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import EventsList from "@/components/EventsList";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

const mockSetMemberModalId = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

jest.mock("@/components/DashboardContext", () => ({
  useDashboard: () => ({ setMemberModalId: mockSetMemberModalId }),
}));

jest.mock("@/utils/eventHelpers", () => ({
  computeEvents: jest.fn(),
  CustomEventRecord: {},
  FamilyEvent: {},
}));

jest.mock("@/utils/dateHelpers", () => ({
  getZodiacSign: jest.fn(() => null),
}));

jest.mock("lunar-javascript", () => ({
  Solar: {
    fromYmd: jest.fn(() => ({
      getLunar: jest.fn(() => ({
        getMonth: jest.fn(() => 5),
        getDay: jest.fn(() => 15),
      })),
    })),
  },
}));

jest.mock("@/components/CustomEventModal", () => ({
  __esModule: true,
  default: () => React.createElement("div", { "data-testid": "custom-event-modal" }),
}));

jest.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.PropsWithChildren) =>
      React.createElement("div", props, children),
  },
}));

const mockEvents = [
  {
    id: "1",
    type: "birthday" as const,
    personId: "p1",
    personName: "Nguyễn Văn A",
    personGender: "male" as const,
    daysUntil: 5,
    nextOccurrence: new Date("2026-06-06"),
    eventDateLabel: "06/06",
    isDeceased: false,
  },
  {
    id: "2",
    type: "death_anniversary" as const,
    personId: "p2",
    personName: "Nguyễn Văn B",
    personGender: "male" as const,
    daysUntil: -2,
    nextOccurrence: new Date("2026-05-30"),
    eventDateLabel: "30/05",
    isDeceased: true,
  },
];

describe("EventsList", () => {
  beforeEach(() => {
    __setLocaleForTest("vi");
    jest.clearAllMocks();
    const { computeEvents } = jest.requireMock("@/utils/eventHelpers") as { computeEvents: jest.Mock };
    computeEvents.mockReturnValue(mockEvents);
  });

  it("renders upcoming events", () => {
    render(<EventsList onChanged={jest.fn()} persons={[]} />);
    expect(screen.getByText("Nguyễn Văn A")).toBeInTheDocument();
  });

  it.each([
    ["vi", "Mở Sinh nhật của Nguyễn Văn A"],
    ["en", "Open Birthday for Nguyễn Văn A"],
    ["zh", "打开Nguyễn Văn A的生日"],
  ] as const)("opens an upcoming event through its accessible keyboard control in %s", (locale, label) => {
    __setLocaleForTest(locale);
    render(<EventsList onChanged={jest.fn()} persons={[]} />);

    const eventControl = screen.getByRole("button", { name: label });
    fireEvent.keyDown(eventControl, { key: "Enter" });

    expect(mockSetMemberModalId).toHaveBeenCalledWith("p1");
  });

  it("shows days until event", () => {
    render(<EventsList onChanged={jest.fn()} persons={[]} />);
    expect(screen.getByText(/5 ngày/i)).toBeInTheDocument();
  });

  it("filters out past events when showAll is false", () => {
    render(<EventsList onChanged={jest.fn()} persons={[]} />);
    expect(screen.queryByText("Nguyễn Văn B")).not.toBeInTheDocument();
  });
});
