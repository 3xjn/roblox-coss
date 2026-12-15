import React from "@rbxts/react";
import { ease } from "./shared";
import type { Theme } from "./shared";

type Popup = Theme["particles"][number];
const run = game.GetService("RunService");
const inputs = game.GetService("UserInputService");

// The signed axis and inset are compiled from the starting CSS transform.
// Keep pointer updates and both transitions off React's render path.
export function useOverlayMotion(
  popup: Popup,
  close: () => void,
  swipe?: InputObject,
) {
  const [progress, update] = React.useBinding(0);
  const [peek, setPeek] = React.useBinding(0);
  const expanded = React.useRef(false);
  function resize(node: GuiObject) {
    const height = node.AbsoluteSize.Y;
    if (height <= 0 || !popup.peek) return;
    const fraction = math.min(1, popup.peek / height);
    setPeek(fraction);
    if (!expanded.current && !closing.current && !release.current)
      animate(fraction);
  }
  const tween = React.useRef<RBXScriptConnection>();
  const release = React.useRef<() => void>();
  const closing = React.useRef(false);
  function stop() {
    tween.current?.Disconnect();
    tween.current = undefined;
  }
  function animate(to: number) {
    stop();
    const duration = popup.duration;
    const from = progress.getValue();
    const start = os.clock();
    if (from === to || duration === 0) {
      update(to);
      if (to === 0) close();
      return;
    }
    tween.current = run.PreRender.Connect(() => {
      const time = (os.clock() - start) / duration;
      update(from + (to - from) * ease(time, popup.curve));
      if (time >= 1) {
        stop();
        if (to === 0) close();
      }
    });
  }
  const dismiss = React.useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    release.current?.();
    if (popup.slide) animate(0);
    else close();
  }, [popup, close]);
  React.useLayoutEffect(() => {
    closing.current = false;
    if (swipe && swipe.UserInputState !== Enum.UserInputState.End) {
      // The compiled left edge rail uses Base UI's opposite-direction opening
      // gesture. The release threshold is half the popup or a 0.1 px/ms flick.
      const mouse = swipe.UserInputType === Enum.UserInputType.MouseButton1;
      const start = swipe.Position.X;
      const size = math.min(
        popup.maxWidth,
        game.GetService("Workspace").CurrentCamera!.ViewportSize.X -
          popup.gutter,
      );
      let previous = start,
        time = os.clock(),
        velocity = 0;
      const moved = inputs.InputChanged.Connect((event) => {
        if (
          mouse
            ? event.UserInputType !== Enum.UserInputType.MouseMovement
            : event !== swipe
        )
          return;
        const now = os.clock();
        velocity =
          (event.Position.X - previous) / math.max(1, (now - time) * 1000);
        time = now;
        previous = event.Position.X;
        update(math.clamp((previous - start) / math.max(1, size), 0, 1));
      });
      const ended = inputs.InputEnded.Connect((event) => {
        if (
          mouse
            ? event.UserInputType !== Enum.UserInputType.MouseButton1
            : event !== swipe
        )
          return;
        release.current?.();
        if (
          previous > start &&
          (progress.getValue() >= 0.5 ||
            (os.clock() - time < 0.1 && velocity >= 0.1))
        )
          animate(1);
        else dismiss();
      });
      const blur = inputs.WindowFocusReleased.Connect(dismiss);
      release.current = () => {
        moved.Disconnect();
        ended.Disconnect();
        blur.Disconnect();
        release.current = undefined;
      };
    } else if (swipe) dismiss();
    else if (!popup.peek) animate(1);
    else if (peek.getValue() > 0)
      animate(expanded.current ? 1 : peek.getValue());
    return () => {
      stop();
      release.current?.();
    };
  }, [popup]);
  function begin(node: GuiObject, input: InputObject) {
    const axis = popup.slide;
    const mouse = input.UserInputType === Enum.UserInputType.MouseButton1;
    if (
      !axis ||
      closing.current ||
      release.current ||
      (!mouse && input.UserInputType !== Enum.UserInputType.Touch)
    )
      return;
    const vertical = axis[1] !== 0;
    const size = vertical ? node.AbsoluteSize.Y : node.AbsoluteSize.X;
    if (size <= 0) return;
    // The offscreen transform also travels through the outer inset. During
    // a drag, the visible edge must still follow the pointer pixel for pixel.
    const rest = popup.peek && !expanded.current ? peek.getValue() : 1;
    const travel = size + math.abs(vertical ? axis[3] : axis[2]);
    const panel = node.FindFirstChild("Panel", true);
    if (vertical && panel?.IsA("ScrollingFrame")) {
      const y = input.Position.Y - panel.AbsolutePosition.Y;
      if (y >= 0 && y < panel.AbsoluteSize.Y) return;
    }
    const distance = (event: InputObject) =>
      vertical ? event.Position.Y * axis[1] : event.Position.X * axis[0];
    // Base UI starts tracking at the first move to avoid a jump after touch-down.
    let origin: number | undefined;
    const start = os.clock();
    let delta = 0;
    let dragging = false;
    const moved = inputs.InputChanged.Connect((event) => {
      if (
        mouse
          ? event.UserInputType !== Enum.UserInputType.MouseMovement
          : event !== input
      )
        return;
      if (origin === undefined) {
        origin = distance(event);
        return;
      }
      delta = distance(event) - origin;
      if (!dragging && (popup.peek ? math.abs(delta) : delta) < 4) return;
      dragging = true;
      stop();
      update(math.clamp(rest - delta / travel, 0, 1));
    });
    function finish(cancel: boolean) {
      release.current?.();
      if (!dragging || closing.current) return;
      // Base UI DrawerViewport uses half the extent (min 10 px) or 0.5 px/ms.
      const speed = delta / math.max(50, (os.clock() - start) * 1000);
      if (popup.peek) {
        const low = peek.getValue();
        const visible = progress.getValue();
        if (cancel) {
          animate(rest);
          return;
        }
        // Base UI sequential snaps advance one stop on a flick. Slow
        // releases settle on the nearest stop, including dismissal.
        const flick = math.abs(speed) >= 0.5;
        if (visible < low / 2 || (flick && speed > 0 && !expanded.current)) {
          dismiss();
          return;
        }
        expanded.current = flick ? speed < 0 : visible >= (low + 1) / 2;
        animate(expanded.current ? 1 : low);
        return;
      }
      if (!cancel && (delta > math.max(10, size * 0.5) || speed >= 0.5))
        dismiss();
      else animate(1);
    }
    const ended = inputs.InputEnded.Connect((event) => {
      if (
        mouse
          ? event.UserInputType === Enum.UserInputType.MouseButton1
          : event === input
      )
        finish(false);
    });
    const blur = inputs.WindowFocusReleased.Connect(() => finish(true));
    release.current = () => {
      moved.Disconnect();
      ended.Disconnect();
      blur.Disconnect();
      release.current = undefined;
    };
  }
  const opacity = popup.peek
    ? React.joinBindings({ progress, peek }).map(
        ({ progress: t, peek: low }) => {
          if (low >= 1) return t;
          if (t <= low) return (popup.peekOpacity * t) / math.max(low, 0.001);
          return (
            popup.peekOpacity +
            ((1 - popup.peekOpacity) * (t - low)) / (1 - low)
          );
        },
      )
    : progress;
  return { progress, opacity, dismiss, begin, resize };
}
