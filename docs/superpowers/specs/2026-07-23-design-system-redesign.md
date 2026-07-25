# Design System & UI/UX Redesign Specification: Heritage Modern

## 1. Introduction & Context
This specification outlines the unified redesign of the Gia Phả OS design system and user interface, transitioning from the legacy multi-colored system to a structured **"Heritage Modern"** design language.

The target branding is a blend of **Elegant - Traditional** Vietnamese culture and **Modern - Minimalist** UI standards, optimized for production scalability, readability, and modern aesthetics.

## 2. Design Principles
1. **Vietnamese Heritage Core**: Teal/Jade as the singular brand primary, inspired by jade stones, bronze artifacts, and temple aesthetics.
2. **Elegant Highlights**: Gold/Amber used sparingly as an accent to drive focus and create premium contrast.
3. **Structured Simplicity**: Drop the legacy system of 12 distinct feature colors in favor of a single unified brand scale.
4. **Iconographic Unity**: Move from Lucide icons to Phosphor Icons in **Duotone** weight for all components.

---

## 3. Design Tokens

### 3.1 Color System

#### Primary (Teal/Jade)
- **Primary-50**: `#f0fdfa` (Subtle backgrounds, badges)
- **Primary-100**: `#ccfbf1` (Hover backgrounds, selected states)
- **Primary-200**: `#99f6e4`
- **Primary-300**: `#5eead4`
- **Primary-400**: `#2dd4bf` (Flares, dark mode primary text)
- **Primary-500**: `#14b8a6` (Active borders, secondary actions)
- **Primary-600**: `#0d9488` (Main brand color, primary buttons, text links)
- **Primary-700**: `#0f766e` (Hover states)
- **Primary-800**: `#115e59`
- **Primary-900**: `#134e4a` (Dark mode backgrounds)
- **Primary-950**: `#042f2e` (Dark mode deep backgrounds)

#### Accent (Gold/Amber)
- **Accent-400**: `#fbbf24` (Dark mode highlights)
- **Accent-500**: `#f59e0b` (CTA backgrounds)
- **Accent-600**: `#d97706` (Main highlights, stars, warnings)
- **Accent-700**: `#b45309` (CTA hover states)

#### Neutral (Stone Warm)
- **Stone-50**: `#fafaf9` (App base background)
- **Stone-100**: `#f5f5f4` (Card backgrounds light)
- **Stone-200**: `#e7e5e4` (Light borders)
- **Stone-300**: `#d6d3d1`
- **Stone-400**: `#a8a29e` (Muted borders, icons)
- **Stone-500**: `#78716c` (Muted text)
- **Stone-600**: `#57534e`
- **Stone-700**: `#44403c` (Dark mode borders)
- **Stone-800**: `#292524` (Card backgrounds dark)
- **Stone-900**: `#1c1917` (Dark mode panel background)
- **Stone-950**: `#0c0a09` (Dark mode app base background)

#### Semantic Colors
- **Success**: `emerald-600` (`#16a34a`) / Light: `emerald-50`
- **Warning**: `amber-600` (`#d97706`) / Light: `amber-50`
- **Error**: `rose-600` (`#e11d48`) / Light: `rose-50`
- **Info**: `teal-600` (`#0d9488`) / Light: `teal-50`

#### Gradients
- `brand-gradient`: `linear-gradient(135deg, #0d9488, #0f766e)`
- `brand-gradient-subtle`: `linear-gradient(135deg, #f0fdfa, #ccfbf1)`
- `accent-gradient`: `linear-gradient(135deg, #f59e0b, #d97706)`
- `hero-gradient`: `radial-gradient(ellipse at top, rgba(20, 184, 166, 0.15), transparent)`

---

### 3.2 Typography

- **Display**: Playfair Display (Serif) | 700/800 | fluid `clamp(2.5rem, 6vw, 4rem)` | Line-height: `1.1`
- **Heading 1**: Playfair Display (Serif) | 700 | `2.75rem` (desktop) / `2rem` (mobile) | Line-height: `1.15`
- **Heading 2**: Playfair Display (Serif) | 600 | `2rem` (desktop) / `1.5rem` (mobile) | Line-height: `1.2`
- **Heading 3**: Inter (Sans) | 600 | `1.25rem` (desktop) / `1.125rem` (mobile) | Line-height: `1.3`
- **Heading 4**: Inter (Sans) | 600 | `1rem` | Line-height: `1.4`
- **Body Large**: Inter (Sans) | 400 | `1.0625rem` | Line-height: `1.6`
- **Body**: Inter (Sans) | 400 | `0.875rem` | Line-height: `1.5`
- **Caption**: Inter (Sans) | 400 | `0.75rem` | Line-height: `1.4`
- **Badge**: Inter (Sans) | 700 | `0.6875rem` | uppercase, tracking-wider
- **Mono**: JetBrains Mono (Mono) | 400 | `0.75rem` | Line-height: `1.5`

---

### 3.3 Icon System (Phosphor Icons - Duotone Weight)

Moving all icons to `@phosphor-icons/react` using the `duotone` weight for premium visual depth.

#### Core Mapping:
- **Gia phả/Cây gia đình**: `FamilyTree` / `Tree`
- **Thành viên**: `UsersThree` / `UserCircle`
- **Tử vi/Lá số**: `StarFourPoint` / `Compass`
- **Lịch/Ngày tốt**: `Calendar` / `CalendarDots`
- **Phong thủy/La bàn**: `Compass` / `MapPin`
- **Ảnh/Thư viện**: `Images` / `Photo`
- **Bản đồ mộ**: `Map` / `LocationDot`
- **Thống kê**: `ChartBar` / `ChartPie`
- **Lịch giỗ/Nhắc**: `Bell` / `BellRing`
- **AI Chatbot**: `Robot` / `ChatTeardrop`
- **Tìm kiếm**: `MagnifyingGlass`
- **Đa ngôn ngữ**: `Globe` / `Translate`
- **Cài đặt**: `Gear` / `GearSix`
- **Menu/Hamburger**: `List` / `LinesThree`
- **Đăng nhập/Đăng xuất**: `SignIn` / `SignOut`
- **Theme toggle**: `Sun` / `Moon`
- **Chevron/Arrow**: `CaretDown` / `CaretRight`
- **Plus/Add**: `Plus` / `PlusCircle`
- **Edit**: `Pencil` / `PencilSimple`
- **Delete**: `Trash` / `TrashSimple`
- **Close/X**: `X` / `XCircle`
- **Check/Done**: `Check` / `CheckCircle`
- **Loading**: `Spinner` / `Loader`
- **Notification**: `Bell`
- **Avatar/User**: `User` / `UserCircle`
- **Lock/Auth**: `Lock` / `LockOpen`
- **Email**: `Envelope` / `EnvelopeOpen`
- **Download**: `Download` / `DownloadSimple`
- **Upload**: `Upload` / `UploadSimple`
- **Share**: `Share` / `ShareNetwork`
- **Print**: `Printer`
- **Zoom**: `MagnifyingGlassPlus` / `MagnifyingGlassMinus`
- **Filter**: `Funnel` / `FunnelSimple`

---

## 4. UI Components Refactoring

### 4.1 Buttons
- **Primary Button**: `bg-teal-600 text-white rounded-xl shadow-xs hover:bg-teal-700 hover:-translate-y-0.5 border border-teal-700/50 transition-all focus:ring-2 focus:ring-teal-500 focus:ring-offset-2`
- **Accent Button (CTA)**: `bg-amber-500 text-white rounded-xl shadow-xs hover:bg-amber-600 hover:-translate-y-0.5 border border-amber-600/50 transition-all font-bold px-6 py-3 focus:ring-2 focus:ring-amber-500 focus:ring-offset-2`
- **Secondary Button**: `bg-white dark:bg-stone-850 text-stone-700 dark:text-stone-300 rounded-xl px-4 py-2 border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800`

### 4.2 Form Controls
- **Input & Select**: `bg-white/50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3.5 py-2.5 shadow-2xs focus:border-teal-500 focus:bg-white dark:focus:bg-stone-750 focus:ring-2 focus:ring-teal-500/30 transition-all outline-none`
- **Checkboxes & Radios**: `rounded border-stone-300 text-teal-600 focus:ring-teal-500`

### 4.3 Cards & Containers
- **Standard Card**: `bg-white dark:bg-stone-800 border border-stone-100 dark:border-stone-750 rounded-2xl shadow-2xs p-6 hover:border-teal-500/30 hover:shadow-sm transition-all duration-300`
- **Glass Panel**: `bg-white/80 dark:bg-stone-900/80 backdrop-blur-md border border-stone-200/50 dark:border-stone-700/50 shadow-sm`
- **Modal Wrapper**: `rounded-3xl shadow-xl max-w-lg w-full relative overflow-hidden bg-white dark:bg-stone-850`

### 4.4 Member Cards (`FamilyNodeCard`)
- Move away from legacy multi-color gender borders.
- Border is kept neutral (`stone-200` or `stone-750`).
- Gender indicated by small colored status dots:
  - **Male**: Emerald (`#10b981`)
  - **Female**: Rose (`#f43f5e`)
  - **Deceased**: Muted Slate/Gray dot.

---

## 5. Screen Layout Changes

### 5.1 Landing Page
1. **Hero**: Center-aligned typography, Playfair Display titles, Amber accent text for hero CTA. Floating glass panels showcasing key stats.
2. **Features**: 4x3 masonry grid using unified primary cards, with custom Phosphor Duotone icon containers.
3. **How It Works**: Amber numbered badges (`size-16 rounded-2xl bg-amber-100`) acting as clear flow anchors.
4. **CTA Section**: High-contrast Teal gradient bg banner (`bg-gradient-to-br from-teal-600 to-teal-800`) with white contrast CTA.

### 5.2 Dashboard Layout
1. **Header**: Condensed `h-14` height, unified language & theme switches, integrated search box.
2. **Page Content**: Unified typography structure (Playfair titles + Inter body), clean stone dividers.
3. **Tree View Toolbar**: Clean glass container holding custom Phosphor icons for print, zoom, and display mode switches.

---

## 6. Migration & Rollout Plan

### Phase 1: CSS & Config updates
- Update `globals.css` to import Tailwind v4 theme options and assign the primary Teal/Gold system.

### Phase 2: Component Standardization
- Update core reusable elements: `Button`, `Input`, `Card` standard wrappers.
- Redesign `BrandLogo` and global header/footer templates.

### Phase 3: Icon Replacement
- Run replacement script or manually update import packages from `lucide-react` to `@phosphor-icons/react` using the duotone weight mapping.

### Phase 4: Screen Refactoring
1. Homepage (`LandingPage` / `MarketingHomepage`).
2. Login / Register templates.
3. Dashboard core screens (Tree, Members, Timeline, Fengshui/Tuvi).

### Phase 5: Verification & Quality Assurance
- Run lint, build checks, and verify cross-platform responsiveness on mobile and tablet.
