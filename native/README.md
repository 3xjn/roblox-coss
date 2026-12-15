# Native Coss gallery

This project contains React Roblox TypeScript controls. The registry compiler
captures upstream examples from their TSX and Tailwind styles at build time.
See `dist/coverage.json` after building for each example's compiled modes,
unsupported features and verification status. The gallery still includes
handwritten controls while migration is in progress.
The game loads React Roblox, the generated style tables and the native controls.
It does not load a DOM, CSS parser, Tailwind engine or web React runtime.

## Compiled toast examples

**Examples → Toasts** includes all 13 pinned examples. Chromium clicks
the original triggers inside the Coss provider and measures both collapsed
and expanded stacks. It captures the Undo result, both promise outcomes,
four message lengths and the success/error replay keyframes. The native
host shares a queue across the examples, pauses expiration while the pointer
is anywhere in the stack (including the gaps between cards), and accepts
right or down swipes. The report demo follows the upstream
simulated progress, cancellation and randomized result. It does not transfer a file.
The save, submit and bookmark demos anchor notifications to their triggers.
The bookmark toggle in Examples ? Toggles keeps its pressed state and updated
tooltip when the notification expires. Removing the bookmark dismisses it. The copy
example selects a read-only link for manual copying in Player. A host that can perform
a clipboard write may provide `CopyLink.Provider` from `ToastDemo` with a
callback returning true only on success. The gallery cannot verify a system
clipboard write itself. Narrow width reflow, keyboard focus,
touch cancellation, typography, shadows and transitions need more checks.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/toasts.luau`
for stack interactions and `stud exec -p dist/native.rbxlx --play --timeout 120s tests/anchored-toasts.luau`
for anchored notifications. `node tools/toast-compare.mjs` compares dark desktop
stacks with three notifications, the cancelled report, the bookmark toggle and the anchored form error. Pass `cancelled` to
check just the report. Each comparison saves both screenshots and a pixel
difference image in `dist/toast-grid`. Controls, form feedback and Examples share
one compiled host. The separate public `useToasts` API remains available.

## Weekly availability

The schedule driver compiles the shared state handlers in upstream switch
examples 7, 8 and 9. The TypeScript transformer lowers JavaScript array
lengths and Math calls and renames Luau keywords. Time labels come from
the original quarter-hour generator. Browser capture also measures the
three range subtrees at two container widths for each of six combinations
of theme and viewport. Open Examples → Schedules to try all three layouts.
The time picker and copy popover use the measured popup surfaces, search field,
icons, options, checkbox states, spacing and disabled styles. The native
list renders only visible times plus a small scrolling buffer.

After building the place, run `node tests/schedules.mjs`. The first Studio
session replays browser transitions against the compiled model. The second
checks native control bounds, filters start and end times, selects an option
and copies the edited range through the popup. Compare the popup screenshots
with `node tools/modal-compare.mjs darkwide switch time` and
`node tools/modal-compare.mjs lightcompact switch copy`. Native text, grouped
borders, scrolling, tooltip behavior, focus, shadows and motion still differ.

## Calendars

All nine date pickers share the calendar renderer. The build captures
trigger states, date formats, popup placement, presets and grid geometry from
Coss. Selection stays in the native component when the popup closes. Picker 6
closes on selection. Picker 4 also remembers the month while browsing.
Picker 5 uses the native date editor described below. Picker 7 measures badge
widths in Chromium, renders the first three selections and shows an overflow
count. Widths for counts above 99 use an estimate based on the measured digits.
The popup scrolls on short screens. Keyboard focus, collision handling, shadows
and transitions still need comparison with the browser.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/date-pickers.luau`
for selection, navigation, dismissal and reopening. Use `node tools/tab-grid.mjs all date-pickers`
for closed trigger comparisons.

The Calendars section compiles all 25 upstream examples.
Calendar 4 uses transparent HTML selects over styled captions. The build
measures the month and year labels, chevrons, borders, focus rings and the
width of each choice. The pair recenters when either value changes.
Roblox uses a virtualized menu with Chromium listbox colors and row heights.
The operating system popup itself is outside the DOM and remains approximate.

Calendar 19 captures appointment availability, scroll metrics and toggle states
from the upstream example. The native list uses one column beside the calendar
on wide screens and two columns below it on compact screens. Changing the day
clears the selected time while preserving the scroll position.
Calendars 5 and 14 share the standalone Select renderer and its virtualized list.
The build measures both triggers, the selected row alignment, option styles and
scroll arrows. Calendar 14 omits navigation arrows and ends in December of the
current year.
Calendar 6, Calendar 13 and Date Picker 3 compile searchable captions. The
combobox shares list virtualization and keyboard handling with the standalone
examples. The build captures the month names, editor, popup and empty states.
Year ranges come from the upstream bounds. Picker 3 ends at the user's current
month and starts in January 1900.
Examples 17 and 18 compile their field trees, labels, icons, focus styles and
spacing from the upstream page. The date field accepts MM/DD/YYYY or ISO
YYYY-MM-DD and follows the selected day. The time field accepts HH:MM:SS
with an optional AM/PM suffix and persists independently when the day changes.
Both use a single native TextBox with US formatting. Browser segment
navigation and locale-specific pickers are unsupported.
Calendar 24 compiles the mock price range, 180-day availability window,
discount threshold and both levels of price text in selected and unselected
states. Prices are sampled once per mount and persist during navigation.
The browser and Studio screenshot fixtures use a fixed random input. The
interaction test alternates prices on either side of the threshold and checks
the last available day. Month heights respond to empty trailing weeks.
Use `node tools/tab-grid.mjs all calendar-pages p-calendar-24` to compare it.

Calendar 25 compiles the upstream autocomplete field, popup, 96 quarter-hour
choices and matching queries. The build runs the pinned filter on every
one-to-four-digit input. Native editing formats digits as you type, accepts
custom minutes on blur and keeps the time when another day is selected.
The time is represented as civil hours and minutes in the UTC calendar
callback. Browser caret placement, popup focus and animation remain unverified.

The preset panels compile their responsive geometry, button states and relative
date expressions. Month and year offsets clamp to the last valid civil day.
The reset buttons use the upstream month offset and selection behavior.
“Current month” preserves the selected date while “Today” replaces it.
Chromium navigates the original DayPicker to collect the initial selection,
including dates outside the visible month. It measures the day grid,
week headers, navigation and per-state CSS for each breakpoint. The native
adapter uses civil day numbers, supports single, multiple and range selection,
and excludes disabled dates. The three-month example stacks below 768px.
The gallery uses local today. The comparison harness fixes the date to
December 14, 2026 in both runtimes for reproducible screenshots and checks.

Run `stud exec -p dist/native.rbxlx --play --timeout 240s tests/calendars.luau`
for selection and navigation. Use `node tools/tab-grid.mjs darkwide calendars`
and `node tools/tab-grid.mjs darkwide calendar-pages` for browser comparisons.
For targeted checks, `node tools/tab-grid.mjs all calendars p-calendar-15 p-calendar-16`
compares only the requested examples across all four modes. Subsets have their
own output folders. Each summary counts exact matches and reports the case
with the most pixels differing by more than 10 RGB levels in any channel.
A successful run means the comparison finished, not that its images match.
Keyboard traversal, focus paint, strike widths and transition timing still
need parity checks.

## Avatars

The Avatars section uses the 21 upstream examples. On the first uncached
capture, the driver fetches the image URLs requested by Base UI and checks
their SHA-256 digests against `tools/avatar-assets.json`. The source images
stay in `dist/avatar-assets`. Only the small, cropped photo textures are
embedded in the compiled place. Text, badges, status dots, tooltips, buttons
and group spacing use the native component tree. The renderer shares
identical textures and displays the measured Coss fallback if Roblox cannot
create an EditableImage. Published experiences need the applicable Roblox
image API permissions for photos. The group gap uses the theme background,
so a patterned or contrasting parent can differ from a transparent CSS cutout.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/avatars.luau`
for image, link, hover and texture sharing checks. Compare the browser and
Studio with `node tools/tab-grid.mjs darkwide avatars` and
`node tools/tab-grid.mjs darkwide avatar-groups`.

## Fast iteration

After a build, `npm run styles:cached` reuses intact browser captures by
family and regenerates coverage and the native style tables. Run
`npm run compile` and `rojo build -o dist/native.rbxlx` to try that build.
A missing or modified capture, screenshot or generated Studio probe forces a
fresh measurement for its family. Driver imports, probe templates, the
pinned registry, theme, font data, browser version and dependency lockfile
contribute to the cache keys. Use `npm test` for a fresh capture and full
compiler checks, including a Luau load check for register limits. Run it especially after changing installed dependencies locally.

## Build and run

From this directory, use Git, Node 22.18 or newer, Rust with Cargo, Lune, Chrome, Roblox
Studio and Rojo. The pinned checkout supplies the browser fonts.
`CHROME_CHANNEL` selects the local
Playwright browser channel and defaults to `chrome`.

```sh
npm ci
npm run place
stud open dist/native.rbxlx
```

The place uses the component library under `src/components`. See
`src/demo/Gallery.client.tsx` for composition. Wrap the UI in `Provider` and
pass `dark={false}` for the light theme. Parent layouts own spacing and order.
The provider selects compact styles below 640 px. The gallery uses a separate
820 px breakpoint for its two columns.

The Cards section under Examples compiles the eight Create project variants
plus two login forms and the empty project example. The login demos prevent
submission. Submitting a malformed address focuses the email and shows the
captured invalid style. Use dummy values only, since the native password mask is visual
and the local TextBox still holds the underlying text.
The Display page uses the first compiled card. The compiler measures container widths
from 180 to 1536 px, resolves field labels through the browser's control
association and fits the framework menu to the trigger. The upstream form
prevents submission, so Deploy leaves the entered text in place.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/cards.luau`
to check label activation, selection and resize in four modes. Use
`node tools/tab-grid.mjs lightcompact cards` and repeat with `card-frames`,
`card-logins` and `card-panels` for screenshot comparisons. Text rasterization, shadow
layers, focus, clipping and menu collision handling still need visual review.

The Tooltips section under Examples includes all four pinned tooltip demos.
The compiler measures the popup in Chromium and reads placement, delay and
group timing from Coss and Base UI. Studio renders the hint in a separate
ScreenGui so scrolling containers do not clip it. For grouped triggers with
matching popup styles, the compiler emits a shared surface. React bindings
update the text, size and position while the pointer moves between triggers.
Run `stud exec -p dist/native.rbxlx --play --timeout 100s tests/tooltip-perf.luau`
to compare the same pointer path with and without tooltip subscriptions.
It counts actual crossings, text changes, layer mounts and missing frames.
Run
`stud exec -p dist/native.rbxlx --play --timeout 120s tests/tooltips.luau`
for all four modes, including hints on Input Groups 21, 28 and 29.
Run `node tools/tip-compare.mjs darkwide 3 2` to capture the second trigger
in example 3. Cases 5–7 are Input Groups 21, 28 and 29. Screenshots and bounds
help compare placement. Font rasterization, shadows, popup transitions,
pointer travel into the popup and viewport collision padding remain open.
Studio virtual input reserves Escape, so verify that key manually.

The Fields section under Examples uses browser measurements at rest and on
focus. The field compiler covers 82 examples across Fields and related groups.
Field 18 captures both required inputs, their error combinations, the role
picker, newsletter checkbox and pending submission. Input Group 27 combines
a language picker with a growing code textarea and timed copy feedback.
Run `tests/registration.luau` and `tests/code-field.luau` in Studio to check them.
Field 2 uses the same visual password mask as the input groups.
Forms 1 and 2 and Textarea 6 capture the upstream idle, validation and loading layouts.
The compiler submits the browser examples to extract their delay and result
templates. Native handlers check required messages and email immediately. Form 2 validates
name and age after the simulated request. Textarea 6 preserves whitespace
and line breaks on submission. The host receives successful messages
through FormResult. JavaScript numeric coercion and Roblox's tonumber can
differ for unusual input.
Run `stud exec -p dist/native.rbxlx --play --timeout 180s tests/forms.luau`
to check focus, field errors, loading, correction and submission.
Input 8 and Input Groups 7 and 12 compile informational popovers. Hover to
preview, click to pin and click outside to dismiss. Compare their placement
with `node tools/tip-compare.mjs darkwide 8` (cases 8, 9 and 10).
Input 10 compiles the connection popover and both favorite icon states.
Input Groups 17 and 18 keep drafts while opening the attachment and email
menus. The attachment menu follows the textarea as it grows. These demos
don't upload files or change accounts. Compare their initial layouts with
`node tools/tab-grid.mjs darkwide input-menus` and run
`stud exec -p dist/native.rbxlx --play --timeout 240s tests/joined.luau`
for interaction checks.

Input 9 and Input Group 26 compile both visibility states. Group 26 also
compiles the strength rules, progress bar, messages and checklist icons.
Compare both examples with `node tools/tab-grid.mjs all passwords`.

These examples and Input Group 7 are visual demos only. The bullet mask
covers the native TextBox. Cursor position, selection and clipboard behavior differ from a
browser password input. Use dummy text only.
The same compiler handles the message composer in Groups. The search field
uses the timer and spinner period captured from the upstream demo. Formatting
toggles retain independent state, and email feedback appears after Enter.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/field-states.luau`
to exercise those interactions, and `node tools/tab-grid.mjs darkwide field-states`
to compare the six examples. Platform keyboard submission and email validation
edge cases still need comparison.
The compiler flattens CSS display-contents wrappers and records conditional
addons and counter widths. Roblox TextBox owns editing. Counters follow
JavaScript UTF-16 length and use bindings between digit-width changes.
Run `stud exec -p dist/native.rbxlx --play
--timeout 120s tests/fields.luau` to check the four theme and viewport modes.

`p-field-5` displays the captured FieldValidity JSON in a scrollable panel.
Enter submits the address. Editing after an error updates the validation state.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/field-validity.luau`
to check focus, scrolling, submission and recovery.
Run `node tools/tab-grid.mjs darkwide fields` for a Studio/browser pixel report.
Use `inputs`, `textareas` or `input-groups` in place of `fields` for the other grids.
The field compiler measures which elements resize or move when a textarea
grows. It compiles those changes into parent-relative offsets. Roblox supplies
the wrapped line count through TextBounds. Textarea 13 keeps its fixed size.
Native text wrapping, read-only selection, shadows and manual resizing
remain fidelity gaps.

Examples → Fields includes the five plain Composer demos (4, 7, 8, 9, 11)
and seven with suggestions (1, 2, 5, 6, 10, 12, 13). Type `@` for mentions or `/` for actions
in 1, 6 and 10. Composer 6 uses measured inline chips and restores the
trigger and label on submit. Copying the native selection can include the
nonbreaking spaces used to reserve icon space. Run `tests/composer-chips.luau`
to check selection, deletion and submission. Composer 5 matches name prefixes and scrolls through the team.
The compiler reads the popup, row labels, icons, spacing, highlights and
descriptions from the live browser examples. Composer 10 also has buttons
that insert a trigger at the caret.
Composer 2 searches by name or team. Try `@design` or `@zz`. It uses the
upstream 500 ms delay and spinner, cancels stale searches, and hides the
popup when nothing matches. The help text follows Chromium's measured
line breaks as the editor resizes.
Composer 13 measures a directory with team members, contacts and tags.
Search by name, team or tag. With a suggestion highlighted, Shift+Enter
or Shift+click inserts a chip and retains the query. Enter commits one
choice and closes the suggestions. The photo renderer uses upstream
initials when editable images are unavailable.
In Composer 12, type `:thu` or `:like` and select an emoji. The build runs
the pinned Coss search function over shortcode and keyword substrings and
emits ranked row indices. Roblox looks up the query and inserts ordinary
UTF-8 text. Emoji artwork depends on the platform font.
The compiler measures empty, filled and two-line layouts at rest and in focus.
The native editor shows the upstream attachment notice, sends with Enter or
the submit button and inserts a line break with Shift+Enter. It supports the
two captured line layouts. Narrow reflow below 320 px, automatic growth for
longer drafts and scrolling the draft remain open. The editor tracks chosen mentions and actions as UTF-8 ranges so arrow keys
and deletion treat them as units. Plain typed text stays editable. Inline token
styling and browser undo history remain open. Run
`lune run tests/composer-document.luau` after compiling to check range edits.
Use `node tools/tab-grid.mjs darkwide composers` for pixel comparisons and
`stud exec -p dist/native.rbxlx --play --timeout 120s tests/composers.luau`
for the interaction checks.

Examples → Field controls contains ten upstream Field compositions
(`p-field-7` through `9` and `11` through `17`). The compiler uses the
registry imports to route each wrapper to the control that owns its behavior.
Descriptions below chip inputs move when the chips wrap. The picker examples
use the 256px browser capture width. Narrower layouts, native font metrics
and focus feedback remain comparison gaps. Run
`node tools/tab-grid.mjs darkwide field-controls` for a browser/Studio grid.
The catalog test exercises all ten controls, including label focus and selection.

Fields also includes all nine upstream OTP examples. Run
`stud exec -p dist/native.rbxlx --play --timeout 120s tests/otp.luau`
for editing, focus, masking and validation tests, and
`node tools/tab-grid.mjs lightcompact otp` for a visual comparison.
The active empty slot renders a blinking caret using the measured browser
font height and CSS caret color. The native editor handles selection of
occupied slots. These are local demo inputs. They do not submit codes or implement authentication.
Browser autofill, screen reader announcements and native text selection differ.

All 11 Number Field examples run in Fields, including the quantity form.
Input Group 6 uses the number field with a left-aligned decimal value.
Its euro symbol and EUR suffix focus the editor when clicked.
The browser capture uses the en-US locale. The native adapter implements
decimal and USD editing, bounds, step modifiers, press-and-hold and scrubbing.
It uses the gallery notification for submit results. Scrubbing ends at screen
edges because the native adapter does not warp the pointer.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/numbers.luau`
for the interaction suite and `node tools/tab-grid.mjs darkwide numbers`
for the browser comparison.

The Groups section contains 21 Group examples, nine standalone Menu examples
and eight Context Menu examples. The compiler measures each button's effect
on the adjacent separators and each editor's focus state. It opens action
menus in Chromium to record their placement, row styles and icons. For selection menus, it
clicks each item to capture both indicator states, checks radio exclusivity
and confirms that reopening restores the upstream defaults. The native popup
shares one activation path for keyboard and pointer input. Nested branches
use the measured trigger bounds and offsets at each level. Only open panels
mount, and the deepest one owns keyboard navigation. The playback example
mixes actions, disabled rows, checkboxes, a radio group and a switch.
Diagonal pointer grace and scrolling oversized menus remain open.
The native context trigger uses a solid border and supports right-click.
Touch long-press and browser popup transitions remain open.

All seven Breadcrumb examples use the upstream links, icons, separators,
ellipsis menus and embedded database Select. The compiler measures each
integer width from the widest item to the full line and stores only distinct
layouts. At runtime a size binding picks the matching layout. Below the
widest item, the smallest layout can overflow.

The gallery handles upstream links locally. Home opens Controls, Docs opens
the Components index, and Particles opens the examples gallery. To handle
routes in another app, wrap the generated examples in `LinkHandler.Provider`
from `src/components/Joined.tsx` and pass a function accepting the path.
The gallery does not open external sites or implement browser history.

For the currency, URL search, IP address and domain groups the compiler
selects every combination in Chromium. Each combination supplies the trigger,
menu, minimum and natural widths, and idle and focused layouts. React keeps
the same editor mounted when the choice changes. Native popup collision,
keyboard focus and fractional pixel rounding can differ from the browser.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/picker-groups.luau`
to exercise the 22 combinations in each mode. Use
`node tools/tab-grid.mjs darkwide picker-groups` for the visual comparison.

Run `stud exec -p dist/native.rbxlx --play --timeout 180s tests/joined.luau`
for the interaction suite. Use `node tools/tab-grid.mjs darkwide joined`,
`node tools/tab-grid.mjs lightcompact menus` or
`node tools/tab-grid.mjs darkwide breadcrumbs` for the closed-state comparisons.
Use `node tools/tab-grid.mjs lightcompact breadcrumb-wrap` to check the
same trails at a 180 px content width.

## Navigation and pagination

Examples → Navigation includes all three upstream navigation particles and
all three pagination particles. The compiler reads the preview defaults from
`apps/ui/app/particles/particle-card.tsx` (page 1, 10 items per page, 100
items). The first paginator keeps the upstream placeholder links and page 2
highlight. The second follows the page numbers in the upstream hash links
using local state. The third keeps the range selector and Previous/Next
buttons synchronized. Page changes do not create browser history entries.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/routes.luau`
to check the indicators, disabled states, responsive labels and page changes.
Use `node tools/tab-grid.mjs darkwide routes` or
`node tools/tab-grid.mjs lightcompact routes` for visual comparisons.
Narrow containers can overflow below the controls' intrinsic width. Native
font rendering, focus, shadows and keyboard behavior still need comparison.

## Popovers

Overlays uses all four upstream popover examples. Feedback
focuses the textarea on open and keeps the draft when submitted, matching
the demo's preventDefault handler. Reopening resets the draft. Notifications
can be dismissed with the icon or the Close button. The custom Popover
with a label and children still uses the original generic trigger.
The native editor keeps the captured minimum height for long drafts.
Popup transitions, keyboard focus restoration, shadows and fit on screens
narrower than the active panel plus margins still need comparison.

The shared variant uses the two upstream icon triggers. Clicking the other
trigger changes the panel and anchor together. Profile uses the pinned avatar
and falls back to MA when EditableImage is unavailable. The Log out button
has no handler upstream. Booking compiles all eight checkbox combinations
into native rules, including the count and disabled footer when none are
selected. Both footer actions close the example and preserve the selection.
Group 11 uses the same placement code for the Existing forks panel.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/popovers.luau`
to exercise placement, focus and dismissal. Use
`node tools/modal-compare.mjs darkwide popover feedback` or
`node tools/modal-compare.mjs lightcompact popover notifications`
for browser and Studio screenshots. The same tool accepts `popover shared`,
`popover booking` and `group forks`. The joined suite checks switching anchors,
outside dismissal, all eight booking states and reopening after confirmation.

## Scrollable terms and drawer navigation

Overlays includes the Terms dialog (Dialog 5) and Menu drawer (Drawer 11).
The terms panel uses the browser's width thresholds for paragraphs, headings
and list items. Its footer stays fixed while the content scrolls. Cancel
dismisses it. The upstream I agree button has no handler. The menu's four
links target `#` and close the drawer in Roblox.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/panel-overlays.luau`
to test all four modes. Compare a popup with
`node tools/modal-compare.mjs darkwide dialog terms` or
`node tools/modal-compare.mjs lightcompact drawer menu`.

## Menu and Compose dialogs

The Settings example opens through the captured Menu item. The Compose
example keeps text in a native multiline editor. The panel grows until the
dialog fills its viewport and then scrolls. Cancel with a nonempty draft opens
the upstream alert. Go back preserves the editor. Send and Discard clear it
locally. The upstream demo has no delivery service.

Run `stud exec -p dist/native.rbxlx --play --timeout 180s tests/compose-dialog.luau`
and repeat with `tests/menu-dialog.luau`. Compare screenshots using
`node tools/modal-compare.mjs darkwide dialog compose` or
`node tools/modal-compare.mjs lightcompact dialog menu`.

## Profile dialogs

Overlays → Dialog and Dialog · Bare use the pinned `p-dialog-1` and
`p-dialog-6` trees. The compiler measures the profile form at two widths
for each focus state. It emits native fields, responsive footer order,
the SVG close button and the popup position. Save preserves the edited
draft and leaves the dialog open, matching the upstream demo. Closing and
reopening resets the fields. The older custom `label` / `title` API still
uses the generic modal.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/dialogs.luau`
to exercise both variants at 390 and 1024 px in light and dark mode. The test
constrains the overlay viewport inside Studio and compares frame times with
a virtual pointer over the open and closed dialog. Use `tests/catalog.luau`
for edits, submit, cancellation and outside clicks. See
`dist/particles/p-dialog-1-darkwide.png` for a browser reference. Backdrop
blur, exit motion, keyboard focus trapping and short viewport scrolling
remain open.

## Sheets

Overlays → Sheet, Sheet · Inset and Sheet · Sides use all three upstream
Sheet examples. The compiler reads the flex or grid placement, width
constraint, entry translation, borders and responsive padding. It captures
each trigger separately in the four-direction example. The profile sheets
reuse the Dialog field compiler and scroll the form between the header and
footer. The legacy custom `label` / `title` API retains its generic overlay.

Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/sheets.luau`
to check the four theme and width combinations. The test also shrinks the
form viewport and scrolls it. Top and bottom text panels can still overflow
short windows. Scroll fades, keyboard focus trapping, backdrop blur and
exit motion remain open.

For a visual comparison, run `node tools/modal-compare.mjs darkwide sheet inset`
after building the place. Choose `default`, `inset`, `Left`, `Right`, `Top` or
`Bottom` for Sheet, or `default` or `bare` for Dialog. The tool opens a
disposable Studio session and renders the original particle in Chromium at
the same viewport size. Each folder under `dist/modal` contains both
screenshots and `diff.json`. Coordinates use the test viewport as the origin.
Pixel counts cover the overlapping popup area only, excluding the backdrop.
Check dimensions and placement separately. A nonzero difference still
needs review.

## Drawers

Overlays includes Drawer particles 1 through 12 and 15. Default has a drag handle,
Plain omits it, Right includes a close icon, Inset and Straight each have
four edge triggers, and Scroll contains the upstream 48 rows. The Snap points
example uses the initial visible height measured at two viewport sizes and
the expanded geometry captured after a browser swipe. The compiler
reads the starting transform, corner radii and handle pseudo-element from
Chromium. The drawer and sheet scroll panels use the captured CSS mask size
and native bindings to fade only the edges with remaining scroll distance.
Movement uses a native binding and follows the size of the popup
during resizing. The legacy custom `label` / `title` API still uses the
generic overlay.

Nested drawers (7 and 8) and the nested dialog (3) retain the parent while
a child is open. Chromium supplies the parent scale, exposed edge and color.
Back, Cancel and backdrop clicks close only the front layer. The nested
profile editor has no enclosing form, so Save leaves the editor open.
The responsive profile (Drawer 12) uses the upstream 800 px media query to
choose between the two captured trees. Run
`stud exec -p dist/native.rbxlx --play --timeout 180s tests/nested-overlays.luau`.
Compare the front panel with `node tools/modal-compare.mjs darkwide drawer nested`,
`drawer nestedInset`, `dialog nested` or `drawer responsive`.

Chat (Drawer 15) and Composer (Composer 3) share a scrollable history with
32 blocks and a pinned editor. Type `@` for people or `/` for actions.
Run `stud exec -p dist/native.rbxlx --play --timeout 180s tests/chat-drawers.luau`
to check both variants. Closing the drawer keeps the draft until submission.
Compare rendered layouts with `node tools/modal-compare.mjs darkwide drawer chat`
or `node tools/modal-compare.mjs lightcompact drawer composer`.

Profile footers compiles both triggers and their separate forms from Drawer 10.
Save leaves the current draft intact, as in the upstream example. Cancel closes
the drawer, and reopening restores the initial values. Compare either branch with
`node tools/modal-compare.mjs darkwide drawer "profile-Default footer"` or
`node tools/modal-compare.mjs lightcompact drawer "profile-Bare footer"`.

Run `node tests/drawer-browser.mjs` to replay short and long mouse drags,
horizontal swipes and scrolling in the upstream examples. Then run
`stud exec -p dist/native.rbxlx --play --timeout 180s tests/drawers.luau`
for the corresponding native interactions and all 52 layout cases. The
frame samples cover a virtual pointer path while dragging and the same
motion after dismissal. Real input and Player performance remain separate
checks. For screenshots use `node tools/modal-compare.mjs darkwide drawer default`.
Other variants are `plain`, `right`, `scroll`, `snap`, `inset-Left` and
`straight-Bottom` with all four directions available for the last two.

Release velocity sampling, gesture handoff at scroll boundaries, overscroll
effects, focus trapping and backdrop blur still need comparison. Nested
drawers and more than two snap positions are still unsupported.

## Customize the theme

Edit `theme.css` and run `npm run place`. The build appends this stylesheet
to the pinned Coss app styles for generated examples, handwritten control
probes and inline Tailwind utilities. To use a different theme file, set
`COSS_THEME` to its path before building. For example, these overrides change
the primary button and badge colors and the radius scale.

```css
:root {
  --radius: 0.75rem;
  --primary: var(--color-emerald-700);
  --primary-foreground: white;
}
.dark {
  --primary: var(--color-emerald-400);
  --primary-foreground: var(--color-emerald-950);
}
```

Use semantic utilities such as `bg-primary text-primary-foreground rounded-lg`
for inline components that should follow these tokens. Literal colors such as
`bg-red-500` stay fixed. Theme selection at runtime switches precompiled light
and dark styles. Class or CSS edits require a rebuild. Untokenized native
properties and unsupported CSS effects cannot be changed through this file.

## Gallery coverage

The first build fetches the pinned cosscom/ui revision in `tools/registry.mjs`
into an ignored sparse checkout under `tools/target`. The checkout includes
the upstream MIT license. Subsequent builds verify the revision and worktree.
`dist/registry.json` lists 56 components and 531 examples. Compiler tests
require a capture in all four modes for each pinned example. The separate
`verified` and `unsupported` fields in `dist/coverage.json` track fidelity
limitations. Capture counts alone cannot establish visual or input parity.
`tools/particles.mjs` bundles the actual examples and compiles their Tailwind
classes, then captures the rendered trees in Chromium at 390 and 1024 px
with Cal Sans and Paper Mono in both themes. `tools/src/particles.rs` lowers
the trees to static JSX and theme properties. Native adapters handle portals,
input and text measurement. `dist/particles/` contains the browser screenshots.

Examples → Buttons & badges combines static controls with the browser states
in `dist/actions.json`. The latter include links, a selectable and a removable
badge, compound buttons, the star count, animated icons and loading states.
Display uses the compiled spinner. The compiler records the SVG path masks,
CSS easing, translation and rotation at each breakpoint. Native bindings
handle hover, press and animation. Shared decoration code renders the
straight portion of one-pixel vertical inset and pseudo-element shadows,
including the captured pressed paint for action buttons. Curved shadow ends,
blur and spread remain unverified. The avatar button uses initials in place
of the remote photo. The copy buttons and editable URL examples use the same
`CopyLink.Provider` as the toast examples. A confirmed write shows the
captured success state for the upstream timeout. Otherwise the text is
selected for manual copying. Button-only fallbacks are read-only, while
the editable URL fields retain their original input behavior.
The upstream Download example simulates progress locally. Success dismisses
the pending toast. Cancellation and failure replace it with the corresponding
notification. Run `stud exec -p dist/native.rbxlx --play --timeout 120s tests/download.luau`
to exercise all three outcomes.

Run `node tools/tab-grid.mjs darkwide actions` for the
browser/Studio grid and
`stud exec -p dist/native.rbxlx --play --timeout 120s tests/actions.luau`
for interaction, motion and frame-time checks.

The Content section uses the actual browser tree for alerts, empty states,
keycaps, separators, frames and collapsible panels. The compiler finds intervals with stable
line breaks and intrinsic widths between 180 and 1536 px, checks the midpoint
of each fit and emits native positions and sizes for each interval. The
viewport controls grid placement independently of the parent width. The
browser also supplies icon masks, rotation, hover paint and pressed opacity.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s dist/content.luau`
for boundary checks. Use `node tools/tab-grid.mjs darkwide alerts`, then
repeat with `content` and `frames` for pixel comparisons. The `folds` grid
compares the closed and expanded panels, checks intermediate heights and
verifies chevron rotation. Both renderers use Studio's Roboto Mono for
`font-mono`. Native glyphs, shadows and widths below the first breakpoint
remain fidelity gaps.

The Data and Examples → Tables galleries include the six project tables from upstream
(`p-table-1`, `2`, `3`, `5`, `6`, `7`). Column widths are compiled from the
browser at intrinsic and expanded widths. A native horizontal viewport
preserves the intrinsic width in narrow containers. The two selectable
examples use one binding per table for row and header state. The separate
custom Table API retains sorting.

The flight tables (`p-table-4` and `p-table-8`) compile all 30 records, both
sort directions for each of six columns, and three pages from the upstream
demos. The native adapter keeps selection by record across sorts and pages.
Select-all applies to the visible page. Sort permutations are specific to
the demo data. Multi-sort, dash spacing, strike placement and narrow footer
overflow remain gaps. Run
`stud exec -p dist/native.rbxlx --play --timeout 115s tests/flights.luau`
for interaction and pointer timing checks. Compare captures with
`node tools/tab-grid.mjs darkwide flights` and
`node tools/tab-grid.mjs lightcompact flight-card`.

Run `stud exec -p dist/native.rbxlx --play --timeout 115s tests/tables.luau`
to check hover, selection, resizing, overflow and virtual pointer frame times.
For visual comparisons run `node tools/tab-grid.mjs darkwide tables` and
repeat with `table-frames` and `table-selection`. Native font rendering,
fractional borders, shadows, focus and checkbox transitions remain gaps.

ScrollArea uses the five upstream examples in Data and Content. The compiler
captures the scroll extents, maximum widths, gutters, masks and thumb styles.
Roblox handles wheel and touch scrolling. Custom tracks use native bindings.
The `variant` values are `vertical`, `horizontal`, `both`, `fade` and `gutter`.
The existing children API remains available for custom lists.

Run `node tests/scroll-browser.mjs` and
`stud exec -p dist/native.rbxlx --play --timeout 100s tests/scroll-areas.luau`
to replay thumb drags. Use `node tools/tab-grid.mjs darkwide scroll` for
image comparisons. The mask uses the page background, so other backgrounds
can show seams. Rounded clipping, touch overscroll, platform wheel behavior
and native type rendering still need comparison.

The Meters section compiles all four meter and three progress examples.
Chromium supplies resolved numeric ranges, label positions and the indicator
width transition. The compiler steps the actual upstream timer with known
random inputs and checks the rounded increment and upper bound. The native
demo samples its own random values and suspends the timer on inactive pages.
Run `stud exec -p dist/native.rbxlx --play --timeout 90s dist/gauges.luau`
for layout and motion checks, and `node tools/tab-grid.mjs darkwide gauges`
for initial pixel comparisons. Text rasterization and line wrapping still differ.

The Sliders section compiles all 23 pinned slider examples. Chromium measures
track and thumb geometry, drags the first thumb past its neighbors, samples
value labels, and records price histogram intervals. React bindings update the
native controls without rendering the gallery on each pointer movement.
Run `stud exec -p dist/native.rbxlx --play --timeout 120s dist/sliders.luau`
to compare the native drag endpoints with Chromium across all four modes.
Run `node tools/tab-grid.mjs darkwide sliders` and
`node tools/tab-grid.mjs darkwide slider-extra` for initial pixel comparisons.
Known differences include native glyphs and emoji, shadow and border
rasterization, number editing, and focus behavior for overlapping thumbs.

The Toggles section uses `tools/binary.mjs` for independent checkboxes,
switches and toggles. Browser clicks provide both states, label layout,
hover paint, press geometry and switch motion. For the checkbox and switch
forms, Chromium submits each state and records the busy button, spinner,
delay and submitted message. The native form reports the captured result
through FormResult, even if the control changes while loading.
The compiler folds invisible
HTML inputs into their native controls. Browser focus rings, the group
opacity of disabled layers, shadows and very narrow inline labels remain
fidelity gaps. Run `stud exec -p dist/native.rbxlx --play --timeout 120s dist/binary.luau`
to exercise these examples or `node tools/tab-grid.mjs darkwide binary`
for a pixel comparison. The original component API remains available for custom content.

The same section includes the upstream toggle groups. The compiler walks
the reachable pressed states, records keyboard destinations, and captures
corner radii, borders, hover-dependent separators and tooltips. Actions
uses the first generated group. Run `stud exec -p dist/native.rbxlx --play
--timeout 120s dist/toggle-groups.luau` to exercise them and
`node tools/tab-grid.mjs darkwide groups` to compare initial pixels. Use
`node tools/tab-grid.mjs lightcompact group-states` to replay every reachable
selection in both Studio and Chromium before comparing. The runner checks
selection state before writing per-state pixel counts in `dist/group-states`.
Tooltip edge placement and CSS shadows are still approximate.

The Checks section includes the nested permissions example and the form.
The compiler evaluates the pinned particle and Base UI parent hook with
isolated state storage, then checks click sequences in Chromium. Partial
selection history can change the next click even with identical visible marks.
The build stores one layout per visible combination and a compact transition
table for the native event handler. Run `stud exec -p dist/native.rbxlx --play
--timeout 150s dist/check-groups.luau` to traverse all combinations in Studio.
Use `node tools/tab-grid.mjs darkwide checks` for initial and changed states.
Run `node tests/check-history.mjs` after building to exercise every transition
of the generated tables against upstream Chromium in dark desktop mode.

The Radios section compiles upstream label, card, segmented and palette
examples. The browser driver measures each selection, tests linked labels,
and records both arrow axes and disabled destinations. Forms uses the
first compiled radio group. Run `stud exec -p dist/native.rbxlx --play
--timeout 120s dist/radios.luau` to replay the controls or
`node tools/tab-grid.mjs darkwide radios` for initial-state pixel comparisons.
The browser driver submits the upstream form for each selection and records
its loading delay, spinner period and alert text. The gallery presents each
result through its toast stack. For the theme picker, `tools/svg-layers.mjs`
reads SVG fills in Chromium, verifies the shapes against the path at pixel
centers and emits native rounded rectangles. Unsupported shapes stop compilation.
Run `stud exec -p dist/native.rbxlx --play --timeout 90s tests/preview-performance.luau`
to compare managed Studio frame times with the picker unmounted, mounted and
unmounted again. This uses virtual mouse input and cannot establish Player FPS.
Narrow text wrapping, focus placement, shadows, and text rasterization remain
fidelity gaps.

For Accordion, `tools/disclosures.mjs` replays button clicks against the
actual React examples and enumerates reachable states. It records panel text,
sizes, transitions, keyboard focus and the controlled example's status. For
plain panel copy, Chromium measures line breaks by container width at build
time. A Roblox binding picks the corresponding layout when width changes. The
gallery uses the generated example in Controls and all four under Examples →
Accordion. Run `stud exec -p dist/native.rbxlx --play --timeout 120s dist/disclosures.luau`
to compare all reachable states to the browser and `node tools/tab-grid.mjs
darkwide accordion` for the initial pixel comparison. Native text metrics,
narrow trigger wrapping and keyboard navigation outside a group still need work.
Roblox reserves Tab for CoreGui. The gallery uses Up/Down to move focus within
an accordion and Enter or Space to activate the focused item.

For Tabs, `tools/tabs.mjs` selects every value, checks keyboard navigation,
captures hover and panel states and resizes the containing block separately
from the viewport. `tools/src/selections.rs` generates JSX and native position,
size and paint props for each state. The compiler checks that the tree remains
stable across selections. The gallery mounts the first generated example in
Controls and all 15 under Examples → Tabs. The original consumer-facing Tabs
API still uses its own implementation for custom items. Keyboard focus rings,
tooltip placement at viewport edges and transition timing need visual review.

Run `npm run references` for all 531 initial-state browser trees and PNGs,
or `npm run references -- p-button-1 p-calendar-1` for a subset. The full
run writes `dist/references/index.json` with the revision, render errors
and blocked resource requests. Each mode has a separate directory. The
runner freezes the date, uses UTC and en-US, and blocks external requests.
Image-dependent examples can show fallbacks. Captures use the project theme
and pinned Coss fonts. The report is separate from native compiler coverage.

### Font comparison

The browser loads Cal Sans variable (normal and italic) and Paper Mono
from the upstream checkout. Roblox uses BuilderSans and RobotoMono, so
glyph shapes, weight, wrapping and clipping can differ. The compiler maps
small text sizes to measured native integer sizes at build time.
Run `node tools/font-grid.mjs` and `node tools/font-grid.mjs --light` after
building the place. Each run starts a disposable Studio session. It compares
two strings at four CSS weights against each native weight and size, including the
label padding used by the selection renderer. `dist/font-grid` contains the
screenshots and per-size pixel error, width error, ink ratio and vertical
center offset. Pass `--labels` in each theme to repeat the comparison with
"Edit profile" and "Username". The report compares the existing one-pixel
lift (`error`), no lift (`unpaddedError`) and a two-pixel lift (`raisedError`)
against the same browser pixels. Confirm changes in rendered examples too.
At 10px, removing the lift helped both text grids but increased RGB error
on the digits in p-avatar-10 and p-avatar-11, so those keep the lift.
The compiler uses semibold BuilderSans for Cal Sans medium
at 14–16 px. In the initial action comparisons this reduced total RGB error
across each grid but increased it on some labels, including the Link example. The console shows the unadjusted line-height conversion.
For Cal Sans 16 px at weight 600, the compiler uses BuilderSans SemiBold
at native size 20 with no baseline lift. Compare the fieldset legend with
`node tools/tab-grid.mjs darkcompact fields p-fieldset-1` and the terms
headings with `node tools/modal-compare.mjs darkwide dialog terms`.
The 16 px medium labels keep their smaller native size. A heavier face
increased RGB error on all six sampled tab examples in both themes.
Use `--reuse-native` only for local analysis with an unchanged fixture.

Check `dist/coverage.json` for captured modes and detected CSS gaps. An empty
mode list means the example has no compiler driver yet. Captures do not
establish pixel parity. Shadows, backdrop blur, full motion, focus handling
and interaction states still need work. The preview's monochrome SVGs use
small runs of native frames which need profiling before broader use.

Controls has the original 12 component families. Forms, Pickers, Overlays,
Display, Actions and Data cover the other 44 upstream TSX files. Use the
section selector on narrow screens. Examples lists the generated standalone
controls by upstream filename. Right-click the ContextMenu example
and hover over Tooltip and PreviewCard. Switch themes on Controls.

The Actions toolbar uses the upstream alignment controls, formatting buttons,
font selector and tooltips. The viewport scrolls horizontally when narrow.
Groups includes the searchable member filter. Overlays includes the
responsive menu drawer and the left-edge swipe area.
Run `node tools/tab-grid.mjs darkwide mixed` for the six corresponding
fixtures, including Composer 13 and Input 5. The Studio tests are
`tests/toolbar.luau`, `tests/assignee.luau`, `tests/drawer-menu.luau` and
`tests/directory.luau`.

Input 5 uses Chromium's file control text and geometry. Roblox Player
has no general local file chooser. The control stays inactive until a host
provides `Coss.FilePicker.Provider` with a value of type
`(select: (name: string) => void) => void`. Pass the display name to
`select` on success. The host handles file access and cancellation.

These examples cover the main interaction for each family. They do not
implement every upstream prop, variant, keyboard or touch interaction.
For example, the separate public ToastStack shows individual rows. The browser
comparison below only measures selected styles and states.

Each press of **Default Toast** adds a notification. The gallery keeps the
newest three. Each expires after five seconds or can be closed individually.
Use the hook once in a parent and render its stack outside scrolling content.

```tsx
function SaveExample() {
  const notifications = useToasts(3);
  return (
    <>
      <Button text="Save" onClick={() => notifications.push({ title: "Saved" })} />
      <ToastStack manager={notifications} />
    </>
  );
}
```

## Provider

```tsx
<Provider dark>
  <Slider min={0} max={100} defaultValue={50} onValueChange={print} />
</Provider>
```

## Inline Tailwind in TSX

From a file in `src/demo`, import the three primitives directly. The native library's
existing Coss Button has a separate API.

```tsx
import React from "@rbxts/react";
import { Box, Button, Text } from "../components/ui";

export function Settings() {
  const [saved, setSaved] = React.useState(false);
  return (
    <Box className="flex flex-col w-full gap-3 rounded-xl bg-zinc-900 p-4 sm:p-6">
      <Text className="h-6 text-base text-white">Settings</Text>
      <Button className="w-full h-[46px] bg-emerald-400 hover:bg-emerald-500 text-zinc-950 font-semibold rounded-xl"
        onClick={() => setSaved(true)}>
        {saved ? "Saved" : "Save changes"}
      </Button>
    </Box>
  );
}
```

Run `npm run build` after changing classes. The TypeScript scanner collects
literal class strings and both branches of conditional expressions. The
roblox-ts plugin replaces each with a numeric style ID, assigns order to
direct siblings and lowers text children to props. Runtime components read
native properties and create the required Roblox layout instances. No class
strings are parsed at runtime. Keep the generated theme modules and consumers
from the same build.

Use relative named imports from `src/components/ui`. Use complete literals
such as `className={on ? "bg-green-500" : "bg-zinc-700"}`. Runtime class
concatenation is unsupported. Use one literal or a single expression for
text. Supply `order` on mapped siblings. Use explicit heights for rows,
especially when using `flex-1` for equal widths. Box and Text default to
full width and automatic height. Buttons default to content sizing.

The supported subset includes solid colors, type sizes and weights, uniform
corners and borders, padding, gap, pixel and percentage sizes, basic flex
rows and columns, alignment, `sm:`, `dark:` and button `hover:`. Utilities
are sampled independently. Text and color inheritance from arbitrary parents,
complex selectors, arbitrary dynamic CSS, general browser flex sizing and
other breakpoints are outside this subset. Set text styles on the text node.

## CSS pipeline

1. The Tailwind scanner reads upstream TSX classes. Tailwind expands them
   against the original theme. The browser fixture renders the real components.
2. Chrome resolves the cascade for two theme modes at 639 and 640 px. The
   build reads computed styles for the mounted slots, explicit state samples
   and selected pseudo-elements. The JSON measurements stay in `dist`.
3. The Rust emitter generates `src/components/styles.ts` with Roblox colors,
   transparency, fonts, corner radii, borders, dimensions and transition
   parameters. The build regenerates this ignored file before roblox-ts runs.
4. Native components own layout and events. Bindings move the slider thumb
   and fill. Motion interpolates with the sampled CSS timing curves. Text
   sizing uses the native BuilderSans conversion measured against Cal Sans.

Run `npm run place` for the first build and after changing styles, class
strings or the upstream examples. For renderer and interaction edits,
`npm run place:fast` incrementally compiles TypeScript and rebuilds
`dist/native.rbxlx` without launching Chromium. Use `npm run compile` for
Luau output alone. Both commands need the generated style files.

The first compile builds the incremental cache. Subsequent compiles check the
Luau outputs, inline class map, transformer, lockfile and compiler settings.
Deleting outputs or interrupting compilation triggers a full recompile on the
next run. Run one build at a time in this directory.

A new upstream Coss variant or state needs a browser fixture and a
corresponding native property or layout binding.

## Verification

Use a fresh Play session and an unobscured desktop viewport. Run the interaction
test first. It changes gallery state. Run the parity test generated by the
same build as the running place.

```sh
stud -s <id> play
stud -s <id> run tests/interactions.luau --vm client --timeout 25s
stud -s <id> run tests/toast-input.luau --vm client --timeout 15s
stud -s <id> run tests/catalog.luau --vm client --timeout 55s
stud -s <id> run dist/parity.luau --vm client --timeout 50s
stud -s <id> run dist/tabs.luau --vm client --timeout 120s
stud -s <id> logs -n 10 --errors
stud -s <id> stop
```

Run `npm test` for the compile, output and upstream coverage checks.
The catalog test visits the six additional sections, clicks controls and
sets TextBox values directly for text input scenarios.
The interaction test sends 240 consecutive held moves and checks pointer
tracking, toggle responses, tab selection, accordion reflow, toast entry and
exit, and theme switching. Check the session's idle frame cap when comparing
runs. The parity report should have an empty errors array. It compares selected
native sizes, colors, alpha and offsets against Chromium through theme changes
and a return to desktop sizing. Width tolerance is 1 px and height tolerance
is 0.1 px. It does not compare complete screenshots.

To check physical mouse stutter, run
`stud -s <id> run tests/pointer.luau --vm client --timeout 60s`
in a separate Play session. Keep Studio in front, pause for two seconds,
then sweep across Actions for eight seconds. This passive probe reports
frame times during motion and at rest. It waits up to 45 seconds and returns
`complete=false` for insufficient motion. Background throttling can skew
the idle sample. Run without virtual input or other test scripts.

The parity test opens Select, Combobox, Autocomplete and Command. It compares
popup and option dimensions against Chromium at both breakpoints in both
themes. The catalog test also checks keyboard selection, command search,
empty results and whether suggestions move the surrounding layout.

The Display page uses the compiled `p-skeleton-1` user cards. Both Skeleton
examples are in Examples → Content. The build records the upstream gradient,
the three reveal delays, responsive follower text and pinned avatar images.
Each card starts its timer when the page becomes active. The Follow buttons
have the upstream paint states and no backend action. The fixed gradient uses
native UIGradient sampling. Timing and clipping differences remain open.
Run `npm run visual -- skeletons` for the loading frames and
`stud exec -p dist/native.rbxlx --play --timeout 120s tests/skeletons.luau`
for the animation, row order and responsive text checks.

## Visual comparisons

Run `npm run visual -- actions composers` after building the place to compare
multiple grids across all four modes in serial disposable Studio sessions.
Available names are in `tools/visual-grids.mjs`. The command prints a short
summary and writes all cases and any failures to `dist/visual-audit.json`.
A failed capture exits nonzero. Differences are ranked by pixels over 10.
The grouped limitations come from the compiler and can overlap. They are
leads for investigation, not a diagnosis or a parity gate.

Use `npm run visual -- --resume actions composers` to reuse intact results
from the same place, capture inputs and scripts. Each reused run keeps its
original time. Run fresh after changing Studio, Chrome, drivers or display
settings. The audit compares the built place on disk, so rebuild after source
edits. A matching cell covers only that recorded state and viewport.

After `npm run place`, use `node tools/tab-grid.mjs darkwide` to render the
15 initial tab states in Chromium and a disposable Studio session. Other modes
are `lightwide`, `darkcompact`, and `lightcompact`. The grid uses 390 px
containers independently of the simulated breakpoint. Studio needs a viewport
at least 1354 × 674. Under `dist/tab-grid/<mode>`, compare `browser.png`
with `native.png` and `diff.png`. The report counts changed pixels and pixels
where any RGB channel differs by more than 10. Each cell also reports the sum
of absolute differences over every RGB channel in `absoluteRgb`. It doesn't treat a tolerance
as proof of exact parity. The Luau fixture expects this runner to inject its
dimensions. Run it only in the disposable session.

After building, start a fresh dark desktop gallery in Studio. Leave it
unobscured and avoid mouse or keyboard input while this runs. Use a
1517 × 679 viewport to reproduce the reference sweep.

```sh
node tools/capture.mjs
node tools/compare.mjs <id>
```

The first command uses Chrome to take screenshots of the first visible
preview on each [Coss documentation page](https://coss.com/ui/docs/components/command).
It records browser dimensions and styles in `dist/reference/index.json`.
Sidebar uses the vendored React component rendered during the styles build.
The second command controls the selected Studio client and writes
`dist/comparison/index.html`. Each strip shows the browser, the native
crop and the absolute per-pixel difference amplified five times. Mismatches
include background colors, animation phases, fonts, fractional crop edges
and unused space in preview containers. The comparison reports differences
without changing the reference or stretching the native crop.

This covers a single dark desktop view per family. Command opens the
grouped palette, while the other overlay previews show their triggers.
Use Ctrl+J or Command+J on Pickers to open the palette. The displayed
app shortcuts are example labels. Selecting an app triggers a demo toast.

## Limitations

The slider supports a single horizontal value. Accordion opens one panel at
a time, Tabs displays text panels, and toasts have no swipe gesture. Touch
and gamepad parity remain unverified. Shadows, backdrop blur, icon rendering
and full keyboard focus behavior can differ from the browser.
