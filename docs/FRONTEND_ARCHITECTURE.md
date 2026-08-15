# Giapha OS — Frontend Architecture & Changes

**Version:** v2.4.1
**Technology:** React 19 + Next.js 16 + TypeScript + Tailwind CSS 4
**Last Updated:** August 2026

---

## 🎨 Frontend Stack

### Core Technologies
- **Framework:** Next.js 16 (App Router, Server Components)
- **UI Framework:** React 19 + Hooks
- **Styling:** Tailwind CSS 4 with dark mode
- **Visualization:** D3.js (tree), Leaflet (map)
- **Internationalization:** next-intl (Vietnamese, English, Chinese)
- **State Management:** Context API + useCallback
- **Forms:** React Hook Form + Zod validation

### Navigation and profile controls

`AppShell` loads the authenticated profile then wraps `TopNav` in `UserProvider`; all components calling `useUser()` must remain inside that provider.

- `TopNav.tsx` is the orchestration layer. It contains the brand link, desktop `FamilySelector`, search controls, `DashboardOverflowMenu`, one `HeaderMenu`, and one `AIChatModal` state owner.
- `HeaderMenu.tsx` is the authenticated profile dropdown. It owns primary navigation links, account actions, theme toggle, AI assistant trigger, `LanguageSwitcher`, mobile-only `FamilySelector`, and logout. It closes on outside click/Escape, restores trigger focus, and traps Tab navigation while open.
- `DashboardOverflowMenu.tsx` holds narrow-layout actions: family switcher, global search, and advanced search. It is kept separate from the profile menu so search remains discoverable on a small display.
- `FamilySelector.tsx` is visible beside the logo from `sm` upward. It renders in `TopNav` for desktop and `DashboardOverflowMenu` for mobile layouts.
- `ThemeProvider.tsx` and `LanguageSwitcher.tsx` centralize user preferences; controls should not be duplicated in `TopNav`.

### Project Structure
```
components/
├── TopNav.tsx                   # Authenticated navigation orchestrator
├── HeaderMenu.tsx               # Profile menu: navigation + preferences + logout
├── DashboardOverflowMenu.tsx    # Mobile search/action overflow
├── FamilySelector.tsx           # Family/branch switcher
├── LanguageSwitcher.tsx         # vi/en/zh selector
├── AIChatModal.tsx              # AI assistant modal
├── ThemeProvider.tsx            # Dark/light theme context
├── UserProvider.tsx             # Authenticated user context
├── Dashboard/
│   ├── DashboardContext.tsx     # Global state (views, filters)
│   ├── DashboardViews.tsx       # Main dashboard container
│   ├── DashboardMemberList.tsx  # Member list, family groups, compact mobile filter panel
│   ├── DashboardHeader.tsx      # Top bar with theme/filter
│   └── TreeToolbar.tsx          # Tree controls (zoom, print, etc.)
│
├── Tree/
│   ├── FamilyTree.tsx           # D3 tree visualization
│   ├── FamilyNodeCard.tsx       # Single node card (NEW: vertical name)
│   ├── MindmapTree.tsx          # Radial mindmap view
│   └── MindmapNode.tsx          # Mindmap node component
│
├── Forms/
│   ├── MemberForm.tsx           # Create/edit member
│   ├── CustomEventModal.tsx     # Add event (NEW: lunar dates v1.7.1)
│   ├── GraveEventForm.tsx       # Grave maintenance event
│   └── RelationshipManager.tsx  # Add/edit relationships
│
├── Admin/
│   ├── AdminUserList.tsx        # User management
│   ├── ResendEmailSettings.tsx  # Email notification config
│   └── [other admin components]
│
├── Public/
│   ├── PublicHeader.tsx         # Public page header
│   ├── PublicTreeView.tsx       # Public family tree (NEW v1.5)
│   └── Footer.tsx               # Footer with version
│
├── Map/
│   ├── CemeteryMap.tsx          # Cemetery map with markers
│   ├── FamilyMap.tsx            # Member birthplace map
│   └── MapToolbar.tsx           # Map controls
│
├── Export/
│   ├── FamilyBookExport.tsx     # PDF export by branch (ENHANCED v1.7)
│   └── [other export components]
│
└── [other shared components]

## 📁 App Router Structure (Next.js 16)

```
app/
├── layout.tsx                   # Root layout: providers (Theme, i18n)
├── providers.tsx                # Client providers: ThemeProvider, UserProvider
├── globals.css                  # Tailwind v4 + global styles
├── page.tsx                     # Landing page (public)
├── about/page.tsx               # About page
├── login/page.tsx               # Sign-in (public)
├── setup/page.tsx               # First-run setup
├── families/                    # Multi-family hub
├── community/                   # Community page
├── memorial/[id]/page.tsx       # Public memorial
├── f/[slug]/                    # Public family branch routes
├── dashboard/                   # Protected dashboard
│   ├── layout.tsx               # Auth guard + TopNav + Sidebar
│   ├── page.tsx                 # Dashboard overview
│   ├── members/                 # Member list/detail/edit
│   ├── lineage/                 # Family tree D3
│   ├── kinship/                 # Kinship calculator
│   ├── events/                  # Event calendar
│   ├── map/                     # Member birthplace map
│   ├── cemetery-map/            # Cemetery map
│   ├── gallery/                 # Photo gallery
│   ├── timeline/                # Timeline view
│   ├── stats/                   # Statistics
│   ├── settings/                # User + family settings
│   ├── history/                 # Audit log
│   ├── preferences/             # User preferences
│   ├── branches/                # Branch management
│   ├── family-events/           # Family events
│   ├── tuvi/                    # Astrology
│   ├── fengshui/                # Fengshui
│   ├── data/                    # Import/export
│   ├── invitations/             # Invitations
│   └── users/                   # Admin user management
├── admin/                       # Platform admin
│   ├── users/
│   ├── sessions/
│   ├── families/
│   ├── kinship-terms/
│   ├── ai-settings/
│   ├── analytics/
│   ├── system-settings/
│   └── [other admin pages]
└── api/
    ├── v1/                      # REST API (persons, families, events, ...)
    ├── cron/                    # Vercel cron endpoints
    └── telegram/, zalo/         # Bot webhooks
```

---

## 🎯 v2.4.1 Recent Frontend Changes

### 1. Navigation & Profile Menu Redesign (v2.4.1)
**Components:** `HeaderMenu.tsx`, `TopNav.tsx`, `DashboardOverflowMenu.tsx`, `FamilySelector.tsx`

**What changed:**
- **HeaderMenu** becomes the single hub for authenticated actions:
  - Main navigation links (Dashboard, Timeline, Map, Cemetery Map, Gallery, Astrology, Fengshui, Calendar, History, Settings, Preferences, About)
  - Theme toggle (dark/light) with `useTheme`
  - AI Assistant trigger (`onOpenAiChat`)
  - `LanguageSwitcher` (vi/en/zh)
  - `FamilySelector` — mobile only (`sm:hidden`)
  - Logout
- **TopNav** simplified:
  - BrandLogo + desktop `FamilySelector` (`hidden sm:block`)
  - Search cluster: `GlobalSearch`, `AdvancedSearch`
  - `DashboardOverflowMenu` (mobile actions)
  - `HeaderMenu`
  - `AIChatModal` state owner (single mount)
- **DashboardOverflowMenu** holds mobile-only actions: family switcher, global search, advanced search. Theme toggle and language remain in HeaderMenu.
- **Accessibility:** Focus trap, Escape closes, Tab cycling, ARIA roles, focus restoration on close.

```tsx
// HeaderMenu signature
export default function HeaderMenu({ onOpenAiChat }: { onOpenAiChat: () => void }) {
  const { theme, toggle } = useTheme();
  const { user, isAdmin } = useUser();
  // ... renders theme, AI, language, family (mobile), nav links, logout
}
```

### 2. Compact Mobile Member Filters (v2.4.1)
**Component:** `DashboardMemberList.tsx`

**What changed:**
- Added `filtersOpen` state controlling advanced filter panel visibility.
- Mobile toggle button (`lg:hidden`, `min-h-[44px]`, `aria-controls`, `aria-expanded`) shows "Bộ lọc" + badge with active filter count.
- Badge derives from 5 filter sources: search, filter type, generation, branch, birth-year range.
- Advanced panel wrapper `#member-advanced-filters` toggles `hidden` / `flex`.
- Sort dropdown + result count + reset button always visible.

```tsx
const advancedFilterCount =
  (searchTerm !== "") +
  (filterOption !== "all") +
  (generationFilter !== "all") +
  (branchFilter !== "all") +
  (birthYearMin !== "" || birthYearMax !== "");

// Mobile toggle
<button
  type="button"
  onClick={() => setFiltersOpen(!filtersOpen)}
  aria-controls="member-advanced-filters"
  aria-expanded={filtersOpen}
  className="lg:hidden inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200"
>
  <SlidersHorizontal className="size-4" />
  <span>{t("filters")}</span>
  {advancedFilterCount > 0 && (
    <span className="flex min-w-[20px] items-center justify-center rounded-full bg-teal-600 px-1.5 text-[10px] font-bold text-white">
      {advancedFilterCount}
    </span>
  )}
</button>

// Panel
<div id="member-advanced-filters" className={`flex flex-col gap-4 ${filtersOpen ? "flex" : "hidden"}`}>
  {/* filter controls */}
</div>
```

---

## 🎯 v1.7.0 Recent Frontend Changes
**Component:** `CustomEventModal.tsx`

```typescript
export function CustomEventModal({
  isOpen,
  onClose,
  onSave,
  initialData,
}: Props) {
  const [eventDate, setEventDate] = useState<Date | null>(initialData?.event_date);
  const [lunarMonth, setLunarMonth] = useState(initialData?.lunar_month);
  const [lunarDay, setLunarDay] = useState(initialData?.lunar_day);
  const [isLunarOnly, setIsLunarOnly] = useState(!eventDate && lunarMonth);
  
  // Allow both solar date OR lunar date (or both)
  // If lunar_only, event_date is null
  
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <DatePicker
        selected={eventDate}
        onChange={setEventDate}
        disabled={isLunarOnly}
      />
      
      <Checkbox
        label="Lunar Date Only"
        checked={isLunarOnly}
        onChange={setIsLunarOnly}
      />
      
      {(isLunarOnly || lunarMonth) && (
        <LunarDatePicker
          month={lunarMonth}
          day={lunarDay}
          onMonthChange={setLunarMonth}
          onDayChange={setLunarDay}
        />
      )}
      
      <button onClick={() => onSave({
        event_date: isLunarOnly ? null : eventDate,
        lunar_month: lunarMonth,
        lunar_day: lunarDay,
      })}>Save</button>
    </Modal>
  );
}
```

**Database Flow:**
```
User selects "Lunar Only" + 1st lunar month, 15th day
  ↓
event_date = null
lunar_month = 1
lunar_day = 15
  ↓
Server computes next solar date annually: Lunar(current_year, 1, 15).toSolar()
  ↓
Cron job sends reminders on that solar date each year
```

### 2. PDF Export by Branch (v1.7)
**Component:** `FamilyBookExport.tsx`

```typescript
export function FamilyBookExport({ familyId }: Props) {
  const [selectedAncestor, setSelectedAncestor] = useState<Person | null>(null);
  const [maxDepth, setMaxDepth] = useState(5);
  const [loading, setLoading] = useState(false);
  
  async function exportBranch() {
    // 1. Get all persons in family
    const allPersons = await getFamily Persons(familyId);
    
    // 2. Filter subtree from selectedAncestor using BFS
    const subtree = getSubtree(selectedAncestor, maxDepth, allPersons, relationships);
    
    // 3. Generate PDF with jsPDF + html2canvas
    const pdf = new jsPDF();
    const html = renderSubtreeHTML(subtree);
    html2canvas(html).then(canvas => {
      const image = canvas.toDataURL('image/png');
      pdf.addImage(image, 'PNG', 0, 0, 210, 297);  // A4 size
      pdf.save(`family-book-${selectedAncestor.full_name}.pdf`);
    });
  }
  
  return (
    <div>
      <select
        value={selectedAncestor?.id || ''}
        onChange={(e) => setSelectedAncestor(...)}
      >
        <option>Select ancestor to export...</option>
        {allPersons.map(p => <option key={p.id}>{p.full_name}</option>)}
      </select>
      
      <input
        type="number"
        value={maxDepth}
        onChange={(e) => setMaxDepth(Number(e.target.value))}
        max="10"
        min="1"
      />
      
      <button onClick={exportBranch} disabled={loading}>
        {loading ? 'Generating...' : 'Export PDF'}
      </button>
    </div>
  );
}
```

### 3. Family Group View (v1.7)
**Component:** `DashboardMemberList.tsx`

```typescript
export function DashboardMemberList({
  persons,
  relationships,
  showFamilyGroups,
}: Props) {
  if (!showFamilyGroups) {
    return <PersonGrid persons={persons} />;
  }
  
  // Group children under parents
  const grouped = groupByParent(persons, relationships);
  
  return (
    <div className="space-y-4">
      {grouped.map(({ parent, children }) => (
        <Collapsible key={parent.id}>
          <CollapsibleTrigger>
            <FamilyNodeCard person={parent} isHead />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="grid grid-cols-2 gap-2 ml-4">
              {children.map(child => (
                <FamilyNodeCard key={child.id} person={child} />
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}
```

**Toggle Button:**
```typescript
// In BaseToolbar.tsx
<button
  onClick={() => dispatch({ type: 'TOGGLE_FAMILY_GROUPS' })}
  className={showFamilyGroups ? 'bg-blue-500' : ''}
>
  👨‍👩‍👧‍👦 Theo gia đình
</button>
```

### 4. Vertical Name Display (v1.7)
**Component:** `FamilyNodeCard.tsx`

```typescript
export function FamilyNodeCard({
  person,
  verticalName = false,
  showAvatar = true,
}: Props) {
  return (
    <div className={verticalName ? 'writing-mode: vertical-rl' : ''}>
      {showAvatar && <img src={person.avatar_url} />}
      <span className="text-sm font-bold">{person.full_name}</span>
    </div>
  );
}
```

**Toggle in Toolbar:**
```typescript
// BaseToolbar.tsx
<button
  onClick={() => dispatch({ type: 'TOGGLE_VERTICAL_NAME' })}
  title="Tên dọc (Vertical Name)"
>
  ⬇️ Tên dọc
</button>
```

### 5. Print Mode (v1.7)
**CSS:** `globals.css`

```css
@media print {
  aside,
  .sidebar,
  .toolbar,
  footer {
    display: none;
  }
  
  .tree-container {
    overflow: visible;
    page-break-inside: avoid;
  }
  
  .family-node {
    page-break-inside: avoid;
  }
}
```

**Component:**
```typescript
// TreeToolbar.tsx
<button
  onClick={() => window.print()}
  title="Print tree (Ctrl+P)"
>
  🖨️ Print
</button>
```

---

## 🎛️ Global State Management

### DashboardContext
```typescript
interface DashboardContextType {
  // View mode
  viewMode: 'tree' | 'mindmap' | 'list' | 'admin' | 'map' | 'timeline' | 'kinship' | 'events';
  
  // Filters
  hideSpouses: boolean;
  hideFemales: boolean;
  hideMales: boolean;
  rootPersonId?: string;
  branchId?: string;
  
  // Display options
  showAvatars: boolean;
  verticalName: boolean;
  showFamilyGroups: boolean;
  
  // Theme
  darkMode: boolean;
  
  // Pagination
  currentPage: number;
  itemsPerPage: number;
}
```

### Usage
```typescript
const { state, dispatch } = useContext(DashboardContext);

// Change view
dispatch({ type: 'SET_VIEW_MODE', payload: 'mindmap' });

// Toggle filter
dispatch({ type: 'TOGGLE_HIDE_SPOUSES' });

// Set root person
dispatch({ type: 'SET_ROOT_PERSON', payload: personId });
```

---

## 📱 Responsive Design

### Breakpoints (Tailwind)
```
sm: 640px   (phone)
md: 768px   (tablet)
lg: 1024px  (desktop)
xl: 1280px  (large desktop)
```

### Mobile-First Patterns
```typescript
// Stack vertically on mobile, side-by-side on desktop
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  {items.map(item => <Card key={item.id} {...item} />)}
</div>

// Hide on mobile
<aside className="hidden lg:block">
  <Sidebar />
</aside>

// Full width on mobile
<input className="w-full md:w-64" />
```

---

## 🌓 Dark Mode

### Implementation
```typescript
// app/layout.tsx
<html>
  <head>
    <script>
      const dark = localStorage.getItem('dark-mode') !== 'false';
      if (dark) document.documentElement.classList.add('dark');
    </script>
  </head>
  <body className="dark:bg-slate-900 dark:text-white">
    <ThemeProvider>
      {children}
    </ThemeProvider>
  </body>
</html>
```

### CSS
```css
/* Tailwind dark: modifier */
.card {
  @apply bg-white dark:bg-slate-800;
  @apply text-black dark:text-white;
}
```

---

## 🌍 Internationalization (i18n)

### Message Structure
```json
{
  "common": {
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete",
    "loading": "Loading..."
  },
  "members": {
    "title": "Danh sách thành viên",
    "add": "Thêm thành viên",
    "edit": "Chỉnh sửa"
  },
  "kinship": {
    "uncle": "Chú",
    "aunt": "Cô",
    "nephew": "Cháu trai"
  }
}
```

### Usage
```typescript
'use client';
import { useTranslations } from 'next-intl';

export function MemberForm() {
  const t = useTranslations('members');
  
  return (
    <form>
      <label>{t('title')}</label>
      <input placeholder={t('name')} />
      <button>{t('add')}</button>
    </form>
  );
}
```

### Language Switcher
```typescript
// components/LanguageSwitcher.tsx
export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  
  return (
    <select
      value={locale}
      onChange={(e) => router.push(`/${e.target.value}`)}
    >
      <option value="vi">Tiếng Việt</option>
      <option value="en">English</option>
      <option value="zh">中文</option>
    </select>
  );
}
```

---

## 📊 Data Visualization

### D3 Tree
```typescript
// FamilyTree.tsx
import * as d3 from 'd3';

const width = 800;
const height = 600;

const hierarchy = d3.hierarchy(root);
const tree = d3.tree().size([width, height]);
tree(hierarchy);

// Render nodes and links
```

### Leaflet Map
```typescript
// CemeteryMap.tsx
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';

<MapContainer center={[20.8, 106.7]} zoom={13}>
  <TileLayer
    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    attribution='© OpenStreetMap'
  />
  {graves.map(grave => (
    <Marker key={grave.id} position={[grave.lat, grave.lng]}>
      <Popup>{grave.person.full_name}</Popup>
    </Marker>
  ))}
</MapContainer>
```

---

## 📚 Related Documentation
- **DATABASE_ARCHITECTURE.md** — Backend database schema
- **BACKEND_ARCHITECTURE.md** — Backend APIs
- **MOBILE_APP_PLAN.md** — Mobile app architecture (upcoming)

