/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import EventsList from "@/components/EventsList";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

jest.mock("@/components/DashboardContext", () => ({
  useDashboard: () => ({ setMemberModalId: jest.fn() }),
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
    jest.clearAllMocks();
    const { computeEvents } = jest.requireMock("@/utils/eventHelpers") as { computeEvents: jest.Mock };
    computeEvents.mockReturnValue(mockEvents);
  });

  it("renders upcoming events", () => {
    render(<EventsList persons={[]} />);
    expect(screen.getByText("Nguyễn Văn A")).toBeInTheDocument();
  });

  it("shows days until event", () => {
    render(<EventsList persons={[]} />);
    expect(screen.getByText(/5 ngày/i)).toBeInTheDocument();
  });

  it("filters out past events when showAll is false", () => {
    render(<EventsList persons={[]} />);
    expect(screen.queryByText("Nguyễn Văn B")).not.toBeInTheDocument();
  });
});
