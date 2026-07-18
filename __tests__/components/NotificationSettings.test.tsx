/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import NotificationSettings from "@/components/NotificationSettings";
import { __setLocaleForTest } from "@/__tests__/mocks/next-intl";

jest.mock("@/app/dashboard/settings/actions", () => ({
  saveNotificationSettings: jest.fn(),
  sendTestNotificationEmail: jest.fn(),
}));

const labels = {
  vi: { email: "Bật thông báo email", qingming: "Bật nhắc Tết Thanh Minh" },
  en: { email: "Enable email notifications", qingming: "Enable Qingming reminders" },
  zh: { email: "启用电子邮件通知", qingming: "启用清明提醒" },
} as const;

describe("NotificationSettings", () => {
  it.each(["vi", "en", "zh"] as const)("exposes named pressed switches in %s", (locale) => {
    __setLocaleForTest(locale);
    render(
      <NotificationSettings
        initialEnabled
        initialDaysBefore={[7]}
        initialEmailRecipients={[]}
      />,
    );

    const emailSwitch = screen.getByRole("button", { name: labels[locale].email });
    const qingmingSwitch = screen.getByRole("button", { name: labels[locale].qingming });
    expect(emailSwitch).toHaveAttribute("aria-pressed", "true");
    expect(qingmingSwitch).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(qingmingSwitch);
    expect(qingmingSwitch).toHaveAttribute("aria-pressed", "true");
  });
});
