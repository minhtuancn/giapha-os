# Manual Test Checklist

## Prerequisites
- App running (`pnpm dev`)
- At least one admin user registered
- Test data: minimum 5 persons, 3 relationships across 2 generations

## Core Features

### Authentication
- [ ] Register new account → first user becomes admin
- [ ] Login with email/password
- [ ] Logout and verify redirect to login
- [ ] Protected routes redirect to login when not authenticated
- [ ] Role-based access: member cannot edit, editor can edit, admin has full access

### Members (Persons)
- [ ] View member list (table/tree/list modes)
- [ ] Create new member with all required fields
- [ ] Edit member details (name, dates, gender, etc.)
- [ ] Delete member (admin only)
- [ ] Upload/change avatar photo
- [ ] View member detail page with all information

### Family Tree (D3)
- [ ] Tree renders correctly with parent-child relationships
- [ ] Zoom/pan works
- [ ] Click on node opens member detail
- [ ] Vertical and horizontal layout modes
- [ ] Export branch as subtree

### Relationships
- [ ] Create marriage relationship
- [ ] Create parent-child relationship
- [ ] View relationships on member detail page
- [ ] Delete relationship

### Kinship Calculation
- [ ] Select two persons → displays Vietnamese kinship term
- [ ] Test ancestor levels (up to 9)
- [ ] Test descendant levels (up to 8)
- [ ] Test collateral relationships (siblings, cousins)

### Events
- [ ] View death anniversary calendar (next 30 days)
- [ ] Create custom event
- [ ] View family events list
- [ ] Create family event (giỗ họ, wedding, etc.)

### Settings (Admin)
- [ ] Toggle public share
- [ ] Configure API key
- [ ] Manage branches
- [ ] Create invitation link
- [ ] Configure notification email (Resend)

### Public Pages
- [ ] Access public tree via share token
- [ ] Access public kinship lookup via token
- [ ] Memorial page for deceased person with public_memorial=true
- [ ] Join via invitation link

### Map
- [ ] Map displays persons with place_of_birth
- [ ] Cemetery map shows grave markers
- [ ] GPS coordinates link to OpenStreetMap

### Data Management
- [ ] Export JSON backup
- [ ] Import JSON backup
- [ ] Audit log shows recent changes

### i18n
- [ ] Switch to English — all text displays in English
- [ ] Switch to Chinese — all text displays in Chinese
- [ ] Switch back to Vietnamese — all text displays in Vietnamese

### Mobile Responsive
- [ ] 320px viewport — no horizontal scroll
- [ ] 768px viewport — sidebar collapses
- [ ] 1024px viewport — full layout

### Bot Integration
- [ ] Telegram bot /start returns welcome message
- [ ] /lichgio returns upcoming death anniversaries
- [ ] /giapha [name] searches members
- [ ] AI chat (if configured) responds to free-form questions
