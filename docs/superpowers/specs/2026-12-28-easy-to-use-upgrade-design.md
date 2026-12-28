# Easier to use, in every browser

Approved by the owner on 2026-12-28.

**Why.** The genealogy holds its members but no link between them: the links
were lost in the incident of 2026-08-18 and no copy of them is left, so the
owner will enter them again. The app also hides its tree, has about 35 pages in
the menu, and uses small text and dense buttons.

**Goals.** Someone who is not used to computers can put the family together
again on a phone, see it as a tree, and find any page in two steps.
**Not goals.** A rewrite, new accounts or roles, removing any feature.
**Would be a failure.** Links that the app guessed by itself; a page that no
longer opens; old addresses that stop working.

## Approaches

1. **Upgrade in place, in five parts** (chosen): the site stays usable, each
   part can be checked by itself.
2. Rewrite the interface: cleaner, but months without the genealogy in order.
3. New colours only: quick, and leaves the actual difficulties.

## Parts, one pull request each

1. **Link relatives.** A page listing the people without links. For one person:
   father, mother, spouses, children, each picked from a list. Children are
   ticked together and can be given to both parents at once. Nothing is linked
   without the user choosing it; the lists are only sorted by age and shown
   with the difference. The server refuses a link that makes someone their own
   ancestor, at any depth.
2. **The tree first.** The menu opens the tree of the current family. A tap on a
   person shows a card with "+ parents / spouse / child". The ways of viewing
   the tree get their names on phones too.
3. **Five places in the menu.** Home, Tree, Members, Memorial days and events,
   More. Pages that overlap become tabs of one; old addresses keep working.
4. **Easy to read.** Larger text and buttons, one main action a screen, a
   large text setting, a short form for a new member with the rest folded.
5. **Every browser.** Browser tests in Firefox and WebKit next to Chromium, and
   a message for browsers that are too old. Full support from Chrome 111,
   Safari 16.4 and Firefox 128, which is what Tailwind CSS 4 needs.
