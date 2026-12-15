import { writeFileSync } from "node:fs";

import { captureCache } from "./capture-cache.mjs";
import { inspect, attachIcons } from "./inspect.mjs";
import { captureParticles } from "./overlays.mjs";
export { inspect, attachIcons, captureParticles };
import { captureAutocomplete } from "./autocomplete.mjs";
import { captureSelects } from "./selects.mjs";
import { captureCommands } from "./commands.mjs";
import { captureRoutes } from "./routes.mjs";
import { captureJoined } from "./joined.mjs";
import { captureNumbers } from "./numbers.mjs";
import { captureOTP } from "./otp.mjs";
import { captureToasts } from "./toasts.mjs";
import { captureSchedules } from "./schedules.mjs";
import { captureCalendars } from "./calendars.mjs";
import { captureActions } from "./actions.mjs";
import { captureCards } from "./cards.mjs";
import { captureFlights } from "./flights.mjs";
import { captureContent } from "./content.mjs";
import { captureGauges } from "./gauges.mjs";
import { captureSliders } from "./sliders.mjs";
import { captureChecks } from "./check-groups.mjs";
import { captureRadios } from "./radios.mjs";
import { captureGroups } from "./toggle-groups.mjs";
import { captureBinary } from "./binary.mjs";
import { captureDisclosures } from "./disclosures.mjs";
import { captureFields } from "./fields.mjs";
import { captureToolbar } from "./toolbar.mjs";
import { captureFileInput } from "./file-input.mjs";
import { captureTabs } from "./tabs.mjs";

export async function particles(browser, faces, inventory) {
  const cache = captureCache(
    browser,
    faces,
    inventory,
    process.argv.includes("--reuse-captures"),
  );
  const run = (name, driver, ...args) =>
    cache.run(name, () =>
      driver(browser, faces, inventory, inspect, attachIcons, ...args),
    );
  const result = await cache.run("particles", async () => {
    const data = await captureParticles(browser, faces, inventory);
    writeFileSync("dist/particles.json", JSON.stringify(data, null, 2));
    return data;
  });
  const actions = await run("actions", captureActions);
  const completions = await run("autocomplete", captureAutocomplete);
  const combos = await run("combobox", captureAutocomplete, "combobox");
  const selects = await run("selects", captureSelects);
  const commands = await run("commands", captureCommands);
  const content = await run("content", captureContent);
  const flights = await run("flights", captureFlights);
  const gauges = await run("gauges", captureGauges);
  const sliders = await run("sliders", captureSliders);
  const checks = await run("check-groups", captureChecks);
  const radios = await run("radios", captureRadios);
  const groups = await run("toggle-groups", captureGroups);
  const binary = await run("binary", captureBinary);
  const disclosures = await run("disclosures", captureDisclosures);
  const routes = await run("routes", captureRoutes);
  const joined = await run("joined", captureJoined);
  const numbers = await run("numbers", captureNumbers);
  const otp = await run("otp", captureOTP);
  const cards = await run("cards", captureCards);
  const fields = await run("fields", captureFields);
  const toasts = await run("toasts", captureToasts);
  const schedules = await run("schedules", captureSchedules);
  const calendars = await run("calendars", captureCalendars);
  const selections = await run("tabs", captureTabs);
  const toolbar = await run("toolbar", captureToolbar);
  const files = await run("file-input", captureFileInput);
  for (const mode of Object.keys(completions))
    Object.assign(completions[mode], combos[mode]);
  console.log("Reused captures:", cache.hits.length, cache.hits.join(", "));
  const report = { revision: inventory.revision, examples: {} };
  for (const name of Object.keys(inventory.examples)) {
    const modes = Object.keys(result).filter(
      (key) =>
        toolbar[key][name] ||
        files[key][name] ||
        toasts[key][name] ||
        schedules.views[key][name] ||
        calendars[key][name] ||
        actions[key][name] ||
        result[key][name] ||
        selections[key][name] ||
        routes[key][name] ||
        joined[key][name] ||
        numbers[key][name] ||
        otp[key][name] ||
        cards[key][name] ||
        fields[key][name] ||
        disclosures[key][name] ||
        binary[key][name] ||
        groups[key][name] ||
        radios[key][name] ||
        completions[key][name] ||
        selects[key][name] ||
        commands[key][name] ||
        flights[key][name] ||
        content[key][name] ||
        gauges[key][name] ||
        sliders[key][name] ||
        checks[key][name],
    );
    const gaps = new Set();
    function visit(node) {
      if (node.tip) visit(node.tip);
      if (node.hint)
        gaps.add(
          "tooltip / native text, popup transition, collision padding and hover grace area",
        );
      if (node.embedded) {
        for (const part of Object.values(node.embedded).flat())
          if (part?.style) visit(part);
        gaps.add(
          "select / embedded focus ring and viewport collision handling",
        );
      }
      for (const prop of node.unsupported) gaps.add(node.slot + " / " + prop);
      node.children.forEach(visit);
    }
    for (const key of modes) {
      if (toolbar[key][name]) {
        toolbar[key][name].views.forEach(visit);
        toolbar[key][name].tips.forEach(visit);
        gaps.add(
          "toolbar / keyboard traversal, native focus rings and text metrics",
        );
      } else if (files[key][name]) {
        visit(files[key][name].base);
        gaps.add(
          "file input / local file selection requires a host adapter in Roblox",
        );
      } else if (toasts[key][name]) {
        for (const { button, views, anchor } of toasts[key][name].buttons) {
          if (anchor?.tip) visit(anchor.tip);
          if (anchor?.busy) visit(anchor.busy);
          if (anchor?.copy)
            gaps.add(
              "clipboard / Player uses selectable text unless a copy adapter confirms success",
            );
          visit(button);
          for (const view of views) visit(view.box);
        }
        gaps.add(
          "toast / native text, shadows, narrow wrapping, swipe, focus and replay transitions",
        );
      } else if (schedules.views[key][name]) {
        const week = schedules.views[key][name];
        visit(week);
        Object.values(week.popups).forEach(visit);
        gaps.add(
          "schedule / tooltips, switch motion, focus, grouped borders, popup shadows and native text metrics",
        );
      } else if (calendars[key][name]) {
        const g = calendars[key][name];
        for (const n of [
          ...g.arrows,
          ...g.heads,
          g.title,
          ...g.samples.map((s) => s.n),
        ])
          visit(n);
        if (g.picker) {
          const { layout, ...parts } = g.picker;
          Object.values(parts).forEach(visit);
          gaps.add(
            "date picker / native collision handling, focus and popup transitions",
          );
        }
        if (g.number) visit(g.number);
        if (g.reset) visit(g.reset);
        g.presets?.forEach(visit);
        if (g.field) {
          visit(g.field.base);
          visit(g.field.focus);
          gaps.add(
            "calendar / native text entry instead of browser date and time segments",
          );
        }
        gaps.add(
          "calendar / native font metrics, keyboard focus and CSS transitions",
        );
      } else if (actions[key][name]) {
        actions[key][name].views.forEach(visit);
        if (actions[key][name].kind === "copy")
          gaps.add(
            "clipboard / selectable text unless a host confirms the write",
          );
        gaps.add(
          "actions / focus ring, native text, shadow and paint transition",
        );
        if (name === "p-button-28")
          gaps.add("avatar / external image uses initials fallback");
      } else if (completions[key][name]) {
        const g = completions[key][name];
        for (const n of Object.values(g)) if (n?.style) visit(n);
        for (const group of g.groups) {
          if (group.heading) visit(group.heading);
          group.rows.forEach(visit);
        }
        gaps.add(
          (g.spec.combo ? "combobox" : "autocomplete") +
            " / 256px sample, native text metrics, Unicode matching, scrollbar and collision handling",
        );
        if (g.pieces) g.pieces.forEach(visit);
        if (g.team)
          gaps.add(
            "combobox / external avatar photos use upstream initials fallback",
          );
        if (g.spec.multiple)
          gaps.add("combobox / multi-select keyboard traversal");
        if (g.spec.zones)
          gaps.add("combobox / timezone offsets fixed at capture date");
        if (g.spec.kind === "address")
          gaps.add("autocomplete / upstream sample addresses only");
      } else if (selects[key][name]) {
        const g = selects[key][name];
        for (const n of Object.values(g).flat()) if (n?.style) visit(n);
        gaps.add(
          "select / 256px sample container, focus ring, native text metrics and viewport collision handling",
        );
        if (g.zones)
          gaps.add(
            "select / browser timezone list and offsets fixed at build time",
          );
        if (["p-select-19", "p-select-20"].includes(name))
          gaps.add(
            "select / remote avatar images use upstream initials fallback",
          );
        if (name === "p-select-17") gaps.add("select / platform flag emoji");
      } else if (commands[key][name]) {
        Object.values(commands[key][name]).flat().forEach(visit);
        if (commands[key][name].reply)
          gaps.add(
            "command / long queries, skeleton animation, web links, error state and response widths below 240px",
          );
        gaps.add(
          "command / backdrop blur, transition, native text, scrollbar and Unicode search",
        );
      } else if (cards[key][name]) {
        const { layouts, select } = cards[key][name];
        layouts.flat().forEach(visit);
        if (select) {
          for (const part of Object.values(select).flat())
            if (part?.style) visit(part);
          gaps.add("card / native text editing, select collision and focus");
        }
        gaps.add(
          "card / native text, button transitions and small container wrapping",
        );
      } else if (flights[key][name]) {
        const f = flights[key][name];
        visit(f.view);
        f.footer.forEach(visit);
        f.records.forEach(visit);
        for (const n of Object.values(f.select).flat()) if (n?.style) visit(n);
        gaps.add(
          "table / dash phase, strike position, multi-sort, focus, fractional borders, native scrolling, checkbox transitions and overflow on narrow footers",
        );
      } else if (content[key][name]) {
        content[key][name].forEach(visit);
        if (name.startsWith("p-table-"))
          gaps.add(
            "table / fractional borders, keyboard focus, native overflow scrollbar and checkbox transitions",
          );
        if (content[key][name][0].scroll)
          gaps.add(
            "scroll area / rounded overflow clipping, overscroll and platform wheel behavior",
          );
        if (content[key][name][0].fold)
          gaps.add("collapsible / native focus and transition interruption");
        gaps.add("content / native glyph rasterization and sub-180px wrapping");
      } else if (gauges[key][name]) {
        const { view, samples } = gauges[key][name];
        visit(view);
        if (samples)
          gaps.add(
            "progress / independent random sequence and frame scheduling",
          );
        if (view.children.length > 1)
          gaps.add("labels / native glyph rasterization and narrow wrapping");
      } else if (sliders[key][name]) {
        const { view } = sliders[key][name];
        visit(view);
        gaps.add(
          "slider / native focus, overlapping thumb gestures and shadow rendering",
        );
        if (view.tag === "form")
          gaps.add("form / browser alert presented as native toast");
        if (inventory.examples[name].components.includes("number-field"))
          gaps.add("number field / numeric drafts and formatting");
      } else if (groups[key][name] || radios[key][name] || checks[key][name]) {
        const group =
          groups[key][name] ?? radios[key][name] ?? checks[key][name];
        if (checks[key][name])
          gaps.add("checkbox / Tab traversal and narrow label wrapping");
        if (radios[key][name])
          gaps.add("radio / narrow text wrapping and focus placement");
        if (inventory.examples[name].components.includes("form")) {
          gaps.add("form / browser alert presented as native toast");
          for (const view of group.views)
            visit(view.children.find((n) => n.submit).submit.busy);
        }
        group.views.forEach(visit);
        group.tips?.forEach(visit);
      } else if (binary[key][name]) {
        for (const state of binary[key][name].states)
          for (const tree of [...state.layouts, ...state.hover, ...state.press])
            visit(tree);
        gaps.add("keyboard / focus ring");
        const view = binary[key][name].states[0].layouts[0];
        if (view.children.some((c) => c.tag === "#text"))
          gaps.add("layout / sub-256px inline label wrapping");
        if (binary[key][name].info.some((c) => c.disabled))
          gaps.add("paint / disabled group opacity");
      } else if (disclosures[key][name]) {
        disclosures[key][name].views.forEach(visit);
        gaps.add("accordion-trigger / narrow title wrapping");
        gaps.add("accordion-trigger / keyboard traversal uses native arrows");
      } else if (routes[key][name]) {
        const g = routes[key][name];
        g.views.forEach(visit);
        if (g.select)
          for (const n of Object.values(g.select).flat())
            if (n?.style) visit(n);
        gaps.add(
          "navigation / local state replaces browser history, native font and focus rendering",
        );
        if (name.startsWith("p-pagination-"))
          gaps.add(
            "pagination / minimum content width, responsive overflow and screen reader labels",
          );
        if (g.select)
          gaps.add("select / viewport collision handling and scroll arrows");
      } else if (joined[key][name]) {
        const g = joined[key][name];
        if (g.drawer) {
          for (const branch of result[key][name].branches ?? [
            result[key][name],
          ])
            Object.values(branch).forEach(visit);
          gaps.add(
            "drawer / gesture velocity, focus trapping and keyboard traversal",
          );
        }
        if (g.dialog) {
          const { viewport, backdrop } = result[key][name];
          visit(viewport);
          visit(backdrop);
          gaps.add("dialog / focus trap and exit transition");
        }
        g.views.forEach(visit);
        if (g.popover) {
          g.popover.views.forEach(visit);
          gaps.add(
            "popover / keyboard focus, collision padding and transitions",
          );
        }
        if (g.pickers) {
          for (const picker of g.pickers.flat())
            for (const part of Object.values(picker).flat())
              if (part?.style) visit(part);
          gaps.add(
            "group / select collision, native keyboard focus and fractional widths",
          );
        }
        if (g.views[0].trail)
          gaps.add(
            "breadcrumb / native route destinations, screen reader text and widths below the widest item",
          );
        if (g.menu?.spec.hrefs)
          gaps.add("menu / native navigation replaces website routes");
        gaps.add(
          "group / native font rasterization and interaction transitions",
        );
        if (g.menu) {
          visit(g.menu.panel);
          for (const child of g.menu.submenus) visit(child.panel);
          if (g.menu.submenus.length)
            gaps.add(
              "menu / diagonal pointer grace, scroll overflow and collision positioning",
            );
          if (g.menu.spec.initial) {
            function visitAlternates(node) {
              if (node.alternate) visit(node.alternate);
              node.children.forEach(visitAlternates);
            }
            visitAlternates(g.menu.panel);
            gaps.add("menu / instantaneous selection indicator transitions");
          }
          gaps.add("menu / native popup transitions and collision handling");
          if (g.menu.spec.context)
            gaps.add("context-menu / dashed stroke and touch long press");
        }
      } else if (numbers[key][name]) {
        visit(numbers[key][name].view);
        gaps.add("number-field / native text metrics and focus transitions");
        if (numbers[key][name].view.tag === "form")
          gaps.add("form / native result notification replaces browser alert");
        if (
          numbers[key][name].view.children.some(
            (n) => n.slot === "number-field-scrub-area",
          ) ||
          name === "p-number-field-9" ||
          name === "p-number-field-10"
        )
          gaps.add("number-field / scrub cursor and screen edge wrapping");
      } else if (otp[key][name]) {
        otp[key][name].states.flat().forEach(visit);
        gaps.add(
          "otp-field / native text metrics, selection and focus animations",
        );
        gaps.add(
          "otp-field / platform autofill and screen reader announcements",
        );
      } else if (fields[key][name]) {
        fields[key][name].views.forEach(visit);
        for (const { bar, description, list } of fields[key][name].strength
          ?.states ?? []) {
          visit(bar);
          visit(description);
          visit(list);
        }
        if (fields[key][name].plan === "composer")
          gaps.add(
            "composer / narrow reflow, automatic wrapping, scrolling and platform input methods",
          );
        if (fields[key][name].plan === "copy")
          gaps.add(
            "clipboard / selects the editor value unless a host confirms the write",
          );
        gaps.add(
          "editor / native text metrics, wrapping and focus transitions",
        );
        if (fields[key][name].plan === "email")
          gaps.add(
            "editor / email syntax edge cases and platform keyboard submission",
          );
        if (fields[key][name].plan === "search")
          gaps.add("editor / platform search clear affordance");
        if (
          name.startsWith("p-textarea") ||
          name === "p-field-10" ||
          fields[key][name].plan === "format"
        )
          gaps.add("textarea / content-driven resizing");
      } else if (selections[key][name]) {
        const group = selections[key][name];
        group.views.forEach(visit);
        group.tips.filter(Boolean).forEach(visit);
      } else {
        const example = result[key][name];
        if (example.group) visit(example.group);
        for (const branch of example.branches ?? [example])
          Object.values(branch).forEach(visit);
        if (name.startsWith("p-drawer-"))
          gaps.add(
            "drawer / gesture velocity, nested scroll handoff, overscroll effects and focus trapping",
          );
        if (name.startsWith("p-sheet-"))
          gaps.add(
            "sheet / native text wrapping, focus trap, overflow fades and exit transition",
          );
        if (name.startsWith("p-dialog-")) {
          gaps.add(
            "dialog / focus trap, exit transition and short viewport scrolling",
          );
          gaps.add("dialog / native editor text metrics and selection");
        }
      }
    }
    report.examples[name] = {
      modes,
      unsupported: [...gaps].sort(),
      verified: false,
    };
  }
  writeFileSync("dist/coverage.json", JSON.stringify(report, null, 2));
  console.log(
    "Browser examples captured",
    Object.values(report.examples).filter((e) => e.modes.length === 4).length,
    "of",
    Object.keys(inventory.examples).length,
  );
  for (const name of Object.keys(report.examples))
    if (report.examples[name].unsupported.length)
      console.warn(
        name,
        "unresolved CSS",
        report.examples[name].unsupported.join(", "),
      );
  return result;
}
