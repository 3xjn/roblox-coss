// The browser fixture records what the pinned hook asks to write. Never
// change the developer's clipboard. Hold its reset until both styles are read.
export async function captureCopy(button) {
  return button.evaluate(async (trigger) => {
    const timer = window.setTimeout;
    let value, timeout;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async writeText(text) {
          value = text;
          window.setTimeout = (callback, ms, ...args) => {
            timeout = ms;
            window.setTimeout = timer;
            window.resetCopy = () => callback(...args);
            return -1;
          };
        },
      },
    });
    try {
      trigger.click();
      await Promise.resolve();
      if (!value || !(timeout > 0))
        throw Error("Missing copy payload or reset");
      return { value, delay: timeout / 1000 };
    } finally {
      window.setTimeout = timer;
      delete navigator.clipboard;
    }
  });
}
