import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface MessageTree {
  [key: string]: string | MessageTree;
}

function leafKeys(messages: MessageTree, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "string"
      ? [`${prefix}${key}`]
      : leafKeys(value, `${prefix}${key}.`),
  );
}

function readMessages(locale: "vi" | "en" | "zh"): MessageTree {
  return JSON.parse(readFileSync(resolve(process.cwd(), `messages/${locale}.json`), "utf8")) as MessageTree;
}

describe("public i18n messages", () => {
  it("keeps public namespaces structurally identical in every supported locale", () => {
    const namespaces = ["landing", "auth", "join", "search", "public"] as const;
    const vietnamese = readMessages("vi");

    for (const locale of ["en", "zh"] as const) {
      const translated = readMessages(locale);
      for (const namespace of namespaces) {
        expect(leafKeys(translated[namespace] as MessageTree).sort()).toEqual(
          leafKeys(vietnamese[namespace] as MessageTree).sort(),
        );
      }
    }
  });

  it("routes the curated public UI through next-intl instead of Vietnamese literals", () => {
    const files = [
      "components/LandingPage.tsx",
      "components/Footer.tsx",
      "components/LoginPage.tsx",
      "app/join/[token]/page.tsx",
      "app/join/[token]/JoinForm.tsx",
      "app/public/[token]/page.tsx",
      "app/public/[token]/tree/page.tsx",
      "app/public/[token]/kinship/page.tsx",
      "app/offline/page.tsx",
      "app/not-found.tsx",
      "components/ErrorBoundaryUI.tsx",
    ];

    for (const file of files) {
      const source = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(source).toMatch(/Translations/);
    }

    const landing = readFileSync(resolve(process.cwd(), "components/LandingPage.tsx"), "utf8");
    expect(landing).not.toContain("10,000+");
    expect(landing).not.toContain("Nguyễn Văn A");
    expect(landing).not.toContain("Tính năng đang phát triển");
  });

  it("uses the nav namespace for the login about link", () => {
    const login = readFileSync(resolve(process.cwd(), "components/LoginPage.tsx"), "utf8");

    expect(login).toContain('const tNav = useTranslations("nav");');
    expect(login).toContain('{tNav("about")}');
    expect(login).not.toContain('{t("about")}');
  });
});
