import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolveLocale } from "@/i18n/routing";

describe("locale selection", () => {
  it.each([
    ["vi", "vi"],
    ["en", "en"],
    ["zh", "zh"],
    [undefined, "vi"],
    ["fr", "vi"],
  ] as const)("resolves %s to %s", (cookieValue, expectedLocale) => {
    expect(resolveLocale(cookieValue)).toBe(expectedLocale);
  });

  it("uses request-bound translations for document metadata and the PWA manifest", () => {
    const layout = readFileSync(resolve(process.cwd(), "app/layout.tsx"), "utf8");
    const manifest = readFileSync(resolve(process.cwd(), "app/manifest.ts"), "utf8");
    const requestConfig = readFileSync(resolve(process.cwd(), "i18n/request.ts"), "utf8");
    const switcher = readFileSync(resolve(process.cwd(), "components/LanguageSwitcher.tsx"), "utf8");
    const loading = readFileSync(resolve(process.cwd(), "app/loading.tsx"), "utf8");
    const errorBoundary = readFileSync(resolve(process.cwd(), "components/ErrorBoundaryUI.tsx"), "utf8");

    expect(layout).toContain("export async function generateMetadata");
    expect(layout).toContain('getTranslations("metadata")');
    expect(layout).toContain("<html lang={locale}");
    expect(manifest).toContain('getTranslations("metadata")');
    expect(requestConfig).toContain('cookieStore.get("NEXT_LOCALE")');
    expect(requestConfig).toContain("resolveLocale(raw)");
    expect(switcher).toContain("useLocale()");
    expect(switcher).not.toContain("document.cookie\n    .split");
    expect(loading).toContain("LoadingComponent");
    expect(errorBoundary).toContain('useTranslations("public")');
  });
});
