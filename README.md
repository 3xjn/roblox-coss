# Coss integration

An unfinished React Roblox integration of Coss components. This package is not
ready for application use.

An experimental [source build](../../examples/compiled-coss/README.md) now
compiles upstream Checkbox, Label, Separator, Toggle, Badge, Button, Spinner, Input, InputGroupInput,
InputGroupText, Progress, eight selected Card parts, Field, CheckboxGroup and four registry Particles through
TypeScript and roblox-ts. Imported native behavior still uses explicit adapters;
arbitrary Coss modules and complete upstream APIs remain unfinished.

The unchanged nested-checkbox Particle now uses [ordered anonymous flex text](../../docs/ordered-flex-text.md).
Its caption follows the control without adding a logical span. Both language
consumers retain implicit label activation and native targets through updates.

The [CheckboxGroup adapter](../../docs/checkbox-groups.md) connects the unchanged
group Particle to the same checkboxes. Controlled and uncontrolled arrays,
cancelable requests and parent selection cycles have both-language native
evidence. Group Field/form integration remains unfinished.

The [Field adapter](../../docs/fields.md) shares the native input and label
bindings. Its exported control/validity aliases and unchanged name-field Particle
have ordinary-client evidence through both languages. One text control per root
is qualified; groups, forms and browser-specific APIs remain unfinished.

The source-built [Label](../../docs/labels.md) links to controls through the
shared renderer. It focuses an existing bound text input on press or activates
an existing bound button on pointer release. Checkbox captions use that path;
other control kinds still require a provider.

The [Studio gallery](../../examples/compiled-coss/README.md#studio-gallery)
shows the working experimental set together, including source-built loading
buttons, Badge variants, input groups and the badge/search particle. The older
four-control demo remains a separate performance fixture.

The main gallery now uses Coss dark mode and includes four
[source-built Checkbox states](../../docs/static-svg-assets.md), using the
existing SVG compiler/runtime through the shared image bridge.

Coss [Particles](../../docs/particles.md) are also in scope for React Luau and
roblox-ts consumers. Their separate pinned registry inventory records composed
components and dependencies; it does not yet establish working particle ports.

## Shared CSS renderer path

`Coss.createRendererComponents(React)` supplies experimental Badge, Button, Toggle, Input, Separator and InputGroup
components for `CssReact.createRenderer`. They return ordinary React elements,
without per-component mount targets, stylesheets or CSS hosts.

The source-build factory now exports the five Progress components, using the
shared [Progress adapter](../../docs/progress.md). This is not yet an export of
the older `createRendererComponents` factory. The default bar and label
composition have native geometry/state evidence in both languages; Value's
tabular-number styling and layout-size transitions remain gaps.

The mount target's collector must use `Enum.ZIndexBehavior.Sibling` for Coss's
disabled opacity and any rounded subtree clipping. Set that property on your
own ScreenGui before mounting. The [React renderer setup](../react/README.md)
shows the native surface; the runtime preserves application-owned settings.

Render the components into that root:

```luau
local Coss = CossPackage.createRendererComponents(React)
root.render(React.createElement("div", { className = "flex gap-3" }, {
    React.createElement(Coss.Button, { key = "accept", onActivated = accept }, "Accept"),
    React.createElement(Coss.Button, { key = "cancel", variant = "outline" }, "Cancel"),
}))
```

Button selects the pinned upstream classes and maps native interaction state;
the independent primitives React hook owns its behavior scope. Separator retains
its upstream orientation attributes/classes. The original `createComponents`
surface harness remains available; the normal demo now uses the shared renderer.

### Class overrides

The shared-renderer components accept `className`. Create one merger from the
Tailwind build's metadata and pass it to the component factory:

```luau
local merge = Tailwind.createClassMerger(classMergeMetadata)
local Coss = CossPackage.createRendererComponents(React, {
    flushSync = renderer.flushSync,
    mergeClasses = merge,
})
root.render(React.createElement(Coss.Button, {
    className = "h-8 px-8",
}, "Accept"))
```

Include the upstream classes and overrides in the same build. The merger follows
`tailwind-merge` within that compiled scope; unknown classes fail explicitly.
Without an override, components use their existing classes directly. Input's
override applies to the editor, while its existing wrapper remains in place.
The InputGroup family forwards overrides to its corresponding root, addon, text
or input. See [Tailwind setup](../tailwind/README.md) for scope and configuration.

Native checks cover changed/removed overrides, sizes, colors, disabled state,
keyed control retention and input value/focus/selection retention. The emitted
roblox-ts consumer uses the same merger. These observations do not establish
arbitrary source compilation, browser pixel parity or Player/Volt behavior.

The demo retains its 420 x 220 surface, fixed control widths/positions and
attribute-driven checks. `examples/coss/demo.css` describes that example layout
through the existing compiler. Controls are direct flex children, and one CSS
host owns the complete tree. These fixed layout constraints do not establish
arbitrary nested intrinsic sizing or an HTML user-agent display stylesheet;
those broader paths still need work.

In Studio 0.744.0.7441077 / React Luau 17.2.1, two actual renderer Button
components shared one CSS host. Keyed reordering, a hook text update and
disable/enable retained their native TextButtons. Disabled props changed native
Active/Interactable/Selectable flags. Removal/unmount matched two surrounding
component layout/passive setups with cleanups. The fixture supplied explicit
120px widths and a 12px gap, so this is not general intrinsic sizing evidence.
A separate probe removed the imposed button width and rendered both labels at
68 x 36 with native behavior enabled. That is bounded natural-width evidence,
not browser comparison or general intrinsic-size conformance.
The generic binder separately retained setup identity through reorder/text
updates, replaced only a changed binder, released a cleared binder, and matched
three setups with three cleanups after removal/unmount. A throwing binding
cleanup did not skip the other binding or host release.

Synthetic native mouse injection was denied by Studio's protected capability.
Fresh click activation, hover/press behavior and callback replacement through
actual input on this renderer path remain unverified. Earlier surface-harness
input observations do not establish that new path. General native refs/DOM
events, forms, keyboard/accessibility, mixed inline children, other components,
browser visual parity and Volt remain incomplete or unverified.

### Toggle on the shared renderer

Toggle maps `pressed`, `defaultPressed`, `disabled`, `readOnly` and
`onPressedChange` to the independent primitives `useToggle` hook. It retains
upstream variants and `data-pressed`/`aria-pressed` attributes; no private host or
replacement classes are added. Controlled and uncontrolled ownership cannot
switch while mounted.

In Studio 0.744.0.7441077 / React Luau 17.2.1, two outline Toggles rendered at
natural 60 x 36 sizes without an imposed button width. Controlled pressed props
changed the logical attribute and native Background paint from opaque white to
black with approximately 0.936 transparency, then restored white. Keyed reorder,
disabled/read-only changes and a hook text update retained both native buttons.
Changing the label's final digit changed one natural width from 60 to 57; no
manual size writer was added. Disabled props changed native interaction flags;
read-only left the controls selectable. Removal/unmount matched two surrounding
layout/passive setups with cleanups.

A separate uncontrolled Studio probe retained its initial pressed value and
native background after changing `defaultPressed` and updating text. All these
programmatic prop updates left the request callback count at zero. This does
not establish uncontrolled native-click behavior.

Fifteen local assertions with fake React slots/effects and injected scopes cover
controlled rejection/acceptance, committed callback updates, read-only/disabled
gating, uncontrolled persistence, native state propagation, target replacement,
old cleanup isolation, ownership-switch rejection and teardown. These are hook
control-flow checks, not native activation or React conformance. Fresh Toggle
activation, parent acceptance through actual input, hover/press behavior,
StrictMode/concurrency and Volt remain unverified on this renderer path.

### Input on the shared renderer

Pass the CSS renderer's own synchronous dispatcher for controlled fields:

```luau
local Coss = CossPackage.createRendererComponents(React, {
    flushSync = renderer.flushSync,
})
-- Inside a React component:
return React.createElement(Coss.Input, { value = value, onValueChange = setValue })
```

Input retains the upstream control wrapper, merged size classes and editable
attributes. Its state mapping is shared with the older harness, and its native
behavior comes from the primitives `useTextInput` hook through injected bindings. The CSS
editor still applies values and Roblox owns editing/cursor behavior. The hook
does not add a second text writer.

In Studio 0.744.0.7441077 / React Luau 17.2.1, a 280px CSS root rendered the
visible TextBox at 278 x 34. A programmatic native edit accepted by a controlled
parent emitted one request, retained the TextBox and preserved the assigned
cursor position through reconciliation. An external controlled update emitted
no new request. A rejected edit restored the controlled text with one request.
Uncontrolled edits persisted across default changes and unrelated parent
updates. Clearing text displayed the native placeholder overlay; removing the
placeholder cleared `placeholder-shown`, while an empty placeholder retained
that state without visible text. Read-only/disabled changes updated native
editing/interaction flags. Small sizing changed the same TextBox height to 30;
removal/unmount matched the surrounding layout/passive setup and cleanup.

The capability-probe TextBox was excluded from these observations. These are
programmatic Text/property events, not new physical keyboard, touch keyboard,
composition/IME, submission, browser accessibility or pixel-parity evidence.
Input now also accepts `type = "search"`, retaining the logical type and its
upstream conditional classes on the same single-line native editor. This does
not add browser search decorations, submission behavior or a mobile keyboard
contract. Reading Roblox's `ReturnKeyType` property failed the Studio capability
check; the adapter does not access that protected property. Other input types,
numeric sizes, arbitrary styling, native refs, broader forms,
StrictMode/concurrency and Volt remain incomplete or unverified.

### Badge on the shared renderer

`Badge` returns the upstream default `span` with `data-slot="badge"`. It selects
eight variants (`default`, `destructive`, `error`, `info`, `outline`, `secondary`,
`success`, `warning`) and three sizes (`default`, `sm`, `lg`) from retained source
at [cosscom/ui's pinned commit](https://github.com/cosscom/ui/blob/3d8ca28e7d90123e9e0f44665944dc240b026ccb/packages/ui/src/components/badge.tsx).
The build reuses the existing AST extractor, Tailwind and tailwind-merge.

The parent owns placement and outer spacing. Badge hugs its content, keeps the
source's internal padding and responsive height, and does not shrink as a flex
item. Its child alignment uses the shared flex formatter. It adds no clipping,
native automatic sizing, input scope or React host. The shared renderer creates
one passive native box plus the existing paint/text resources.

The [search-and-badge particle](../../docs/particles.md#search-and-badge-particle)
passed 264 native checks across all 24 variant/size combinations, type changes,
both inline addon alignments, controlled edits, disabled state and cleanup. The
editor retained identity and one input/delegate lease. The same sequence also
passed at width 180. Direct-root responsive mounting at width 720 requested an
unrepresentable 10.5-pixel native font and remains a recorded boundary. The emitted roblox-ts
composition passed another 46 checks with uncontrolled native edits. These are
bounded Studio observations using BuilderSans, not Coss font/pixel equivalence.
Custom `render`, classes outside the compiled scope, icon/link children, dark-theme visual
comparison and broad intrinsic/overflow behavior remain unqualified. Badge is
currently exposed only by the shared-renderer factory.

### InputGroup on the shared renderer

The preview family exports `InputGroup`, `InputGroupInput`, `InputGroupAddon`
and `InputGroupText` for both Luau and roblox-ts. It uses the same React instance,
input binding and CSS host as the other components:

```luau
React.createElement(Coss.InputGroup, nil, {
    React.createElement(Coss.InputGroupInput, {
        value = name,
        onValueChange = setName,
        placeholder = "Choose a username",
    }),
    React.createElement(Coss.InputGroupAddon, { align = "inline-end" },
        React.createElement(Coss.InputGroupText, { text = "@coss.com" })),
})
```

The parent owns outer width and spacing. The group fills that width; source
classes own its border, padding, layout and height. The input wrapper becomes
`display: contents`; React context adds no native box. Inline addons share the
row with the editor. Block addons stack, with an explicit line-height supplying
the single-line editor's automatic content height. InputGroupInput defaults to
`unstyled = true`, while an explicit false preserves the upstream override.
Addon alignment accepts `inline-start`, `inline-end`, `block-start` or
`block-end`. InputGroupText accepts either text or children.

A 369-check native sequence covered all four alignments, small/default/large
input sizes, controlled values, disabled focus guards, unstyled overrides,
stable native identity, keyed replacement and cleanup. Alignment/state changes
retained one editor lease and one addon delegate. Explicit logical viewport
widths were checked independently. Automatic native resizing remains unverified
in the current Studio session: AbsoluteSize reads changed but its signal did not
fire, so the retained plan did not resize. No polling fallback was added.
Unmodified roblox-ts output passed another 44 checks, including three controlled
native Text edits, with one measurement and 43 initial native descendants.
These are bounded integration counts, not application performance budgets.

Addon focus requests use the nearest group's context and the shared primitives
delegate. The preview supports one bound editor, or retaining focus in an
already-focused editor. Multiple unfocused editors return an explicit unsupported
result. Direct focus works; automatic click/touch activation remains unqualified
because native hit testing returned no hits in this session. CSS decoration
pointer routing, physical input, textarea composition, general prop forwarding,
classes outside the compiled scope, browser pixel parity and Player/Volt remain unfinished. The older
`createComponents` surface harness does not export this compound family.

Pinned Button, Toggle, Input, Separator and theme sources are retained under `upstream/`.
Those retain the original `cosscom/coss` pin. `input-group.tsx` is separately
pinned to `cosscom/ui` commit `3d8ca28e7d90123e9e0f44665944dc240b026ccb`;
generated provenance records its source path and hash. The preview currently
uses the retained demo theme, so this mixed-source integration does not establish
parity with the newer site's theme.
`npm run build:coss-demo` reads their literal class definitions with TypeScript's
parser and runs the official Tailwind adapter. Unsupported source changes fail
the build instead of retaining an old hand-copied class list.

Finite Button/Toggle variant combinations and Input size selections use Coss's
`tailwind-merge` 3.7.0 during the build. CVA property order is retained. The
generated Luau reads resolved class strings and optional conflict metadata for
the shared renderer's class overrides. No JavaScript merger ships to Roblox.

These upstream files and adaptations use the retained AGPL-3.0-only license.
CSS, Tailwind, React bindings and primitives remain separate packages.

## Run the integration place

From the repository root:

```sh
npm install
npm run build
rokit install
cd examples/coss
wally install
cd ../..
npm run build:coss-demo
rojo build examples/coss/default.project.json --output artifacts/coss-demo/model.rbxmx
rojo build examples/coss/place.project.json --output artifacts/coss-demo/place.rbxl
```

The standalone place includes the runner, runtime, Coss adapters, stylesheet and
development React dependencies. The normal runtime artifact excludes the demo
and React copy. The runner owns `CossIntegrationDemo` in PlayerGui.

`createComponents(React)` uses the consumer's React instance. The experimental
Button accepts a mount, stylesheet, host options, text, variant, size, disabled
value and activation callback. Toggle adds `pressed`, `defaultPressed`, disabled,
read-only and an `onPressedChange(value, input, count)` callback. A supplied
`pressed` value stays controlled; otherwise the initial default seeds native
toggle ownership. Changing ownership while mounted is rejected. These callbacks
use native Roblox activation details, not Base UI's DOM event-details object.
Native button state feeds CSS selectors; scope
cleanup releases its input owner. This is a surface-level integration harness,
not the final composable Coss API. Arbitrary children, render polymorphism,
class merging, loading/spinner behavior, forms and web accessibility semantics
are not ported.

## Studio observations - 2026-10-22

A user-provided focused Input capture had three straight-edge pixels of pale
gray (`#e9e9e9`) outside a one-pixel darker border (`#a1a1a1`). This is consistent
with the pinned Input's three-pixel `ring-ring/24` and `border-ring` focus style;
its regular shadow is removed during focus. The capture does not establish
browser corner/antialiasing parity, and the ring was not restyled to hide it.

The approved Place1 session runs the demo with React Lua 17.2.1. Integration
exposed and corrected React container ownership and selector validation bugs:
the React root now owns an empty container, and simple pseudo-class tokens no
longer enter functional selector argument validation.

The demo was rebuilt into the approved fresh Place3 session after the previous
place could not be reopened. Studio 0.744.0.7441077 rendered the Button, Toggle,
Separator and Input harness again. Separate temporary hosts verified bounded
font shorthand selection/reset behavior and keyed-tree native identity across
moves; those probes were removed, leaving the normal demo running. See
[font shorthands](../../docs/font-shorthand.md) and the React package's tree
contract for the exact scope and remaining limitations.

The default Button renders with the actual upstream classes and theme. Empty
absolute `::before` content creates a private render fragment, rather than a
logical child. Rounded inset highlights and blurred outer shadows use native
EditableImage paint, with explicit capability/allocation/geometry limits.

Studio MCP confirmed hover entry/exit (background transparency 0 to 0.1 to 0),
pressed state, release activation, and constant 120 x 36 button bounds in this
mount. The outer shadow disappears on press according to the upstream rules;
its texture changes from 128 x 45 to 122 x 38 while the body stays fixed.
The corrected idle outer texture has a measured maximum alpha of 47/255 outside
the rectangular button bounds. This is texture evidence, not a browser match.
A screenshot of the actual render was inspected.

The horizontal Separator renders at 356 x 1, black with native transparency
approximately 0.92, using the theme's 8% black border token.

The demo explicitly configures font variables, registers Builder Sans as a
development substitute, and opts into native single-line centering. It does
not establish Coss font, shaping or baseline parity. Box-shadow transitions now use the computed Coss duration/easing, interpolate
geometry/color, and reverse from their current value with CSS shortening.
Studio recorded intermediate pixels, unchanged bounds, focus-visible shadow
changes and cleanup, including destruction during a run. See
[the transition contract](../../docs/transitions.md).

Disabled group opacity now renders through a bounded native CanvasGroup around
the original TextButton. Initial disabled mount and five disable/enable cycles
preserved the target and bounds, disabled/restored native input flags, and removed
the group on enable. The demo has a second Coss Button to toggle this state.
A native background pixel matched the expected 64% composite over white.
See [group opacity](../../docs/opacity.md) for evidence and limitations.

A separate temporary compiled CSS fixture exercised the generic opacity
transition path on this same Button, including delayed steps, interruption,
cancellation, initial disabled mount and destruction. The production Button
retains upstream's box-shadow-only transition list. This does not add a fade to
its disabled state.

Complete focus behavior, responsive sizing and browser pixel equivalence remain
unverified or unfinished. Broader transition properties remain unsupported.
Unrelated browser pseudo-elements and feature queries still emit diagnostics.
This is not a complete Coss port.

## Toggle observations - 2026-10-22

The outline Toggle renders from its unchanged upstream CVA classes through the
official Tailwind build and the same CSS scene renderer. This exposed relative
Oklab shadow syntax; the shared color resolver now handles it without a local
class replacement. `data-pressed` represents the accepted toggle value, while
`:active` represents the native pointer press. The component delegates input to
the existing independent boolean toggle primitive.

Studio MCP native clicks exercised selected/unselected state, controlled requests
accepted by the parent, read-only request suppression and disabled interaction
flags. A bounded separate React mount exercised controlled rejection followed by
explicit acceptance, and uncontrolled clicks followed by rerenders with changed
defaults. Uncontrolled values survived those rerenders; unmount removed the GUI.
The main demo retained its native 120 x 36 target through prop changes and the
temporary mount retained 180 x 36 bounds. Actual off/on renders were inspected.

An initial synthetic click produced the native Activated event without passing
the input scope's window-focus gate. A fresh mount subsequently exercised the
normal native activation path. No focus bypass is part of this adapter. General
window/focus behavior, gamepad/keyboard parity, icons/children, toggle groups,
forms, accessibility and Volt execution remain incomplete or unverified.

The older `createComponents` API is a surface integration harness. Neither API is a complete
port of Base UI's Toggle primitive or every Coss particle.

## Input integration

Input now maps current native text and placeholder presence into
`:placeholder-shown`, including placeholder-only prop changes. Disabled and
read-only inputs map to `:read-only`, while editable inputs map to `:read-write`.
In Studio 0.744.0.7441077, isolated selector styles followed empty/nonempty text,
placeholder removal/restoration, and disabled/read-only changes without replacing
the TextBox. Controlled rejection restored accepted text without a duplicate
edit callback. These bounded programmatic checks do not establish IME, keyboard
or browser parity. See [editable selector states](../../docs/selectors.md).

The experimental text Input consumes upstream wrapper, input and size classes
extracted with the TypeScript parser. It uses the shared CSS editable target and
independent text-input binding. Supported props are `value`, `defaultValue`,
`placeholder`, `size` (`default`, `sm`, `lg`), `unstyled`, `disabled`, `readOnly`, `invalid`,
`onValueChange(text)` and the native `onFocusLost(text, enterPressed, input)`.
It takes the same target, stylesheet and options as the other harness components.

For a controlled input, supply the consuming renderer's event commit boundary:

```luau
local Coss = CossModule.createComponents(React, {
    flushSync = ReactRoblox.flushSync,
})
```

The parent should accept edits with a synchronous React state update inside
`onValueChange`; unchanged controlled props reject the edit. Deferred native
attribute signals are not a synchronous acceptance mechanism. The factory does
not require or bundle another React/renderer instance. Uncontrolled input uses
its initial default and preserves native edits through later default changes.
Changing controlled/uncontrolled ownership while mounted is rejected.

Studio observations include native Backspace acceptance/rejection, one-change
controlled echo with retained caret, uncontrolled default persistence, read-only
Backspace, disabled focus release and actual focus-visible invalid rendering.
The native placeholder path has a small shared fallback for independent alpha;
no input-specific replacement classes are used. See
[editable targets](../../docs/native-controls.md#editable-targets) for evidence.
In a 220-pixel probe mount, default/small/large TextBox heights were 34/30/38;
changing back to default restored 34 and retained uncontrolled text. The small
size initially exposed missing class merging and was corrected with the same
merger used by Coss's `cn` helper.

`unstyled` removes the wrapper's presentation classes. Input size, internal
padding, typography, placeholder paint and behavior remain, matching the
retained upstream option. It adds no wrapper or outer spacing. The containing
CSS owns wrapper layout and presentation. A bounded InputGroup particle uses
its upstream `display: contents` rule to promote the editor into the group;
both Luau and emitted roblox-ts mounted that composition with the same runtime.

This does not make standalone unstyled flow supported. The default formatter
currently rejects its ordinary inline editor layout with
`formatting-provider-required:inline` and retains the previous committed view.
Consumers need a supported enclosing formatting context or provider. See the
[particle observations](../../docs/particles.md#input-group-composition-observation).

This is a single-line text/search input harness. Arbitrary children/class merging,
numeric HTML size, further input types, autofill workarounds, complete
field/form behavior, browser accessibility, font/pixel equivalence and Volt
execution remain incomplete or unverified.

## Repository setup

This repository contains the `@3xjn/roblox-coss` package. It is in active development and has not been published to npm.

Related packages:

- [@3xjn/roblox-css](https://github.com/3xjn/roblox-css)
- [@3xjn/roblox-css-react](https://github.com/3xjn/roblox-css-react)
- [@3xjn/roblox-primitives](https://github.com/3xjn/roblox-primitives)

Run `npm install` to install development dependencies from the related GitHub repositories.

Build the Luau module with `rojo build default.project.json --output Coss.rbxm`. Runtime imports expect the related modules as siblings in the Roblox package tree.

The development gallery and cross-package tests remain in the private [roblox-styling workspace](https://github.com/3xjn/roblox-styling).
