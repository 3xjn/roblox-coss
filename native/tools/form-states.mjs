import { settle } from "./tabs.mjs";
import { readFileSync } from "node:fs";
import { registry } from "./registry.mjs";

// Exercise the actual submit handlers, including Zod and Base UI's
// field-level error clearing. Only intercept the async delay and alert.
export async function formStates(page, id, group, inputs, button) {
  const src = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const single = group.count === 1;
  const multiline = group.plan === "messageForm";
  const delay = Number(src.match(/setTimeout\(r, (\d+)\)/)?.[1]);
  if (
    !delay ||
    (multiline
      ? !/<Textarea\b[^>]*\brequired\b/.test(src)
      : single
        ? !src.includes('required type="email"')
        : !src.includes(".positive(") ||
          !src.includes("z.coerce") ||
          !src.includes("z.string().min(1,"))
  )
    throw Error("Unsupported form validation");
  const base = single ? 2 : 6;
  const spinner = button.locator("svg[role=status]");
  const errors = page.locator("[data-slot=field-error]");
  await page.evaluate((ms) => {
    const timer = window.setTimeout;
    window.setTimeout = (fn, time, ...args) => {
      if (time !== ms) return timer(fn, time, ...args);
      window.resolveSubmission = () => fn(...args);
      return -1;
    };
    window.alert = (message) => (window.formMessage = message);
    window.resetSubmission = () => {
      window.setTimeout = timer;
      delete window.resolveSubmission;
    };
  }, delay);
  async function submit() {
    await button.evaluate((n) => n.click());
    await spinner.waitFor();
    if (!(await button.isDisabled()))
      throw Error("Submit button stayed enabled");
  }
  async function finish() {
    await page.evaluate(() => window.resolveSubmission());
    await spinner.waitFor({ state: "hidden" });
    await settle(page);
  }
  const samples = multiline
    ? ["First line\nSecond line"]
    : single
      ? ["test@example.com"]
      : ["Ada", "37"];
  for (const [i, v] of samples.entries()) await inputs.nth(i).fill(v);
  await submit();
  await finish();
  const message = await page.evaluate(() => window.formMessage);
  if (!samples.every((s) => message.includes(s)))
    throw Error("Unexpected form result");
  group.form = {
    delay: delay / 1000,
    parts: message.split(new RegExp(samples.join("|").replaceAll(".", "\\."))),
  };
  return {
    variants: Array.from({ length: base + 1 }, (_, i) => i),
    async show(variant) {
      await page.evaluate(
        ([id, variant]) => window.show(id, id + variant),
        [id, variant],
      );
      await settle(page);
      const mask = variant % base;
      if (mask) {
        if (single) {
          await button.evaluate((n) => n.click());
        } else {
          if (!(mask & 1)) await inputs.first().fill(samples[0]);
          await inputs
            .last()
            .fill(mask >= 4 ? "no" : mask >= 2 ? "-1" : samples[1]);
          await submit();
          await finish();
        }
        await errors.first().waitFor();
        const count = (mask & 1) + (mask >= 2 ? 1 : 0);
        if ((await errors.count()) !== count)
          throw Error("Unexpected form errors " + variant);
      }
      if (mask && !single) {
        await button.evaluate((n) => n.click());
        await settle(page);
        if (await button.isDisabled())
          throw Error("Unexpected resubmission with pending errors");
      }
      if (variant >= base) {
        if (single) await inputs.first().fill(samples[0]);
        await submit();
      }
      await page.evaluate(() => document.activeElement.blur());
      await settle(page);
    },
    async done(variant) {
      if (variant >= base) await finish();
      if (variant === base) await page.evaluate(() => window.resetSubmission());
    },
  };
}
