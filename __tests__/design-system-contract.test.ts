import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const designSystemPath = resolve(process.cwd(), "DESIGN.md")
const rootLayoutPath = resolve(process.cwd(), "app/layout.tsx")
const packageJsonPath = resolve(process.cwd(), "package.json")

describe("design-system contract", () => {
  it("documents the shared brand, responsive, accessibility, and logo rules", () => {
    const designSystem = readFileSync(designSystemPath, "utf8")

    expect(designSystem).toContain("# Gia Phả OS Design System")
    expect(designSystem).toContain("Warm stone / amber")
    expect(designSystem).toContain("#d97706")
    expect(designSystem).toContain("Inter")
    expect(designSystem).toContain("Playfair Display")
    expect(designSystem).toContain("320px")
    expect(designSystem).toContain("375px")
    expect(designSystem).toContain("768px")
    expect(designSystem).toContain("1280px")
    expect(designSystem).toContain("44px")
    expect(designSystem).toContain("prefers-reduced-motion")
    expect(designSystem).toContain("/icon.png")
    expect(designSystem).toContain("### Header states")
    expect(designSystem).toContain("### Button states")
    expect(designSystem).toContain("### Menu states")
    expect(designSystem).toContain("### Loading states")
    expect(designSystem).toContain("### Error states")
    expect(designSystem).toContain("All `BrandLogo` variants honor dark mode.")
    expect(designSystem).toContain("`public`")
    expect(designSystem).toContain("`dashboard`")
    expect(designSystem).toContain("`compact`")
  })

  it("keeps developer audit tooling out of production markup and dependencies", () => {
    const rootLayout = readFileSync(rootLayoutPath, "utf8")
    const packageJson = readFileSync(packageJsonPath, "utf8")

    // Production markup must NOT inject react-scan / react-grab dev overlays
    expect(rootLayout).not.toContain("react-scan")
    expect(rootLayout).not.toContain("react-grab")
    // Optional dev-only audit script is fine to keep as a script entry
    expect(packageJson).toContain('"audit:react-doctor"')
  })
})
