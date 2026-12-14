import { DisplayButton } from "./Responsive";
import { CopyLink, selectValue } from "./Clipboard";
import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  anchorPosition,
  Hint,
  colors,
  Decor,
  Glyph,
  label,
  Rule,
  Region,
  Spinner,
} from "./Selection";
import { PageActive, ease, useMotion } from "./shared";

interface View {
  box: number;
  title: number;
  description?: number;
  icon?: number;
  action?: number;
  timeout: number;
  period: number;
  dedup?: string;
  replay?: { duration: number; curve: number[]; frames: number[][] };
}
interface Download {
  group?: number;
  divider?: number;
  cancel?: number;
  cancelIcon?: number;
  tip?: number;
  period?: number;
  icon: number;
  label: number;
  busy: number;
  loading: number;
  percent: number;
  tick: number;
  cap: number;
  base: number;
  range: number;
}
interface Anchor {
  pressed?: number;
  pressedIcon?: number;
  pressedTip?: number;
  busy?: number;
  busyLabel?: number;
  busyIcon?: number;
  period?: number;
  icon?: number;
  tip?: number;
  copy?: string;
  manualSize?: number;
  duration: number;
  gap: number;
  curve: number[];
  scale: number;
}
interface Trigger {
  anchor?: Anchor;
  download?: Download;
  button: number;
  views: View[];
  sequence: boolean;
  delay: number;
  threshold: number;
}
export interface ToastPlan {
  buttons: Trigger[];
  layers: number;
  stack: {
    gap: number;
    expandedGap: number;
    limit: number;
    swipe: number;
    reverse: number;
    shrink: number;
    duration: number;
    curve: number[];
    width: number;
    inset: number;
  };
}
interface Message {
  title: string;
  description?: string;
}
interface Request {
  initial?: View;
  message?: Message;
  abort?: () => void;
  plan: ToastPlan;
  rules: Rule[][];
  trigger: Trigger;
  count: number;
}
interface Entry extends Request {
  id: number;
  view: View;
  closing?: boolean;
  revision?: number;
}
const Dispatch = React.createContext<
  (request: Request) => (view?: View) => void
>(() => error("Missing ToastHost"));
function cancel(timer: thread) {
  if (coroutine.status(timer) !== "dead") task.cancel(timer);
}
export function useMessage(plan: ToastPlan, rules: Rule[][]) {
  const send = React.useContext(Dispatch);
  return React.useCallback(
    (message: Message) => {
      send({ plan, rules, trigger: plan.buttons[0], count: 0, message });
    },
    [send, plan, rules],
  );
}
function Report({
  plan,
  rules,
  trigger,
  download,
}: {
  plan: ToastPlan;
  rules: Rule[][];
  trigger: Trigger;
  download: Download;
}) {
  const send = React.useContext(Dispatch);
  const [busy, setBusy] = React.useState(false);
  const [percent, setPercent] = React.useBinding("");
  const stop = React.useRef<(unmount?: boolean) => void>();
  const [hot, setHot] = React.useBinding(false);
  React.useEffect(() => () => stop.current?.(true), []);
  function begin() {
    if (stop.current) return;
    setBusy(true);
    setPercent(" 0%");
    const result = math.random() > trigger.threshold ? 2 : 1;
    const timer = task.delay(trigger.delay, () => finish(result));
    const ticker = task.spawn(() => {
      let value = 0;
      while (value < download.cap) {
        task.wait(download.tick);
        value = math.min(
          download.cap,
          value + math.round(math.random() * download.range + download.base),
        );
        setPercent((value < 10 ? " " : "") + value + "%");
      }
    });
    const replace = send({
      plan,
      rules,
      trigger,
      count: 0,
      abort: () => finish(3),
    });
    stop.current = (unmount) => finish(3, unmount);
    function finish(i: number, unmount = false) {
      if (!stop.current) return;
      stop.current = undefined;
      if (i === 3) cancel(timer);
      cancel(ticker);
      if (!unmount) setBusy(false);
      if (download.group !== undefined) {
        replace();
        if (!unmount && i !== 2)
          send({
            plan,
            rules,
            trigger,
            count: 0,
            initial: trigger.views[i === 3 ? 2 : 1],
          });
      } else replace(trigger.views[i]);
    }
  }
  const s = rules[busy ? download.busy : trigger.button][0];
  const line = rules[busy ? download.loading : download.label][0];
  const progress = rules[download.percent][0];
  if (busy && download.group !== undefined) {
    return (
      <Region name="DownloadGroup" s={rules[download.group][0]}>
        <Region name="Status" s={s}>
          <Spinner s={line} period={download.period!} />
          <textlabel
            key="Progress"
            {...label(progress)}
            Text={percent}
            BackgroundTransparency={1}
            Position={progress.pos}
            Size={progress.size}
          />
        </Region>
        <Region name="Divider" s={rules[download.divider!][0]} />
        <DisplayButton
          s={rules[download.cancel!][0]}
          onActivate={() => stop.current?.()}
        >
          <Glyph s={rules[download.cancelIcon!][0]} />
          <Hint s={rules[download.tip!][0]} />
        </DisplayButton>
      </Region>
    );
  }
  return (
    <textbutton
      key="Report"
      {...colors(s, busy ? undefined : hot)}
      Text=""
      Size={s.size}
      Position={s.pos}
      Interactable={!busy}
      AutoButtonColor={false}
      Event={{ Activated: begin }}
      Change={{
        GuiState: (n) =>
          setHot(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
    >
      <Decor s={s} />
      {!busy && <Glyph s={rules[download.icon][0]} />}
      <textlabel
        key="Caption"
        {...label(line)}
        BackgroundTransparency={1}
        Position={line.pos}
        Size={line.size}
      />
      {busy && (
        <textlabel
          key="Progress"
          {...label(progress)}
          Text={percent}
          BackgroundTransparency={1}
          Position={progress.pos}
          Size={progress.size}
        />
      )}
    </textbutton>
  );
}
function Button({
  s,
  click,
  order,
}: {
  s: Rule;
  click: () => void;
  order?: number;
}) {
  const [hot, set] = React.useBinding(false);
  return (
    <textbutton
      LayoutOrder={order}
      {...colors(s, hot)}
      {...label(s, hot)}
      Position={s.pos}
      Size={s.size}
      AutoButtonColor={false}
      Change={{
        GuiState: (n) =>
          set(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
      Event={{ Activated: click }}
    >
      <Decor s={s} />
    </textbutton>
  );
}
export function ToastDemo({
  name,
  plan,
  rules,
  order,
}: {
  name?: string;
  plan: ToastPlan;
  rules: Rule[][];
  order?: number;
}) {
  const dispatch = React.useContext(Dispatch);
  const count = React.useRef(0);
  function trigger(t: Trigger) {
    if (t.anchor)
      return (
        <AnchorButton
          trigger={t}
          anchor={t.anchor}
          rules={rules}
          order={order}
        />
      );
    if (t.download)
      return (
        <Report plan={plan} rules={rules} trigger={t} download={t.download} />
      );
    return (
      <Button
        key={name ?? "Trigger" + t.button}
        s={rules[t.button][0]}
        order={order}
        click={() =>
          dispatch({ plan, rules, trigger: t, count: ++count.current })
        }
      />
    );
  }
  if (plan.buttons.size() === 1) return trigger(plan.buttons[0]);
  const last = rules[plan.buttons[plan.buttons.size() - 1].button][0];
  return (
    <frame
      LayoutOrder={order}
      Size={new UDim2(1, 0, 0, last.pos.Y.Offset + last.size.Y.Offset)}
      BackgroundTransparency={1}
    >
      {plan.buttons.map(trigger)}
    </frame>
  );
}
function Copy({ s, text }: { s: Rule; text?: string }) {
  const lines = (text ?? s.text).split("\n");
  const h = s.size.Y.Offset / lines.size();
  return (
    <>
      {lines.map((line, i) => (
        <textlabel
          key={"Line" + i}
          {...colors(s)}
          {...label(s)}
          Text={line}
          TextXAlignment={Enum.TextXAlignment.Left}
          Position={s.pos.add(UDim2.fromOffset(0, h * i))}
          Size={new UDim2(1, -s.pos.X.Offset, 0, h)}
        >
          <Decor s={s} />
        </textlabel>
      ))}
    </>
  );
}
function useReplay(view: View, revision?: number) {
  const [replay, animate] = React.useBinding(new Vector2(1, 0));
  React.useLayoutEffect(() => {
    const motion = view.replay;
    if (!motion || !revision) return;
    const start = os.clock();
    const c = game.GetService("RunService").PreRender.Connect(() => {
      const time = (os.clock() - start) / motion.duration;
      if (time >= 1) {
        animate(new Vector2(1, 0));
        c.Disconnect();
        return;
      }
      let i = 1;
      while (motion.frames[i][0] < time) i++;
      const a = motion.frames[i - 1],
        b = motion.frames[i];
      const t = ease((time - a[0]) / (b[0] - a[0]), motion.curve);
      animate(new Vector2(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t));
    });
    return () => c.Disconnect();
  }, [revision, view]);
  return replay;
}
export { CopyLink } from "./Clipboard";

function AnchoredPopup({
  button,
  anchor,
  rules,
  view,
  revision,
  manual,
  hide,
  done,
  open,
}: {
  button: TextButton;
  anchor: Anchor;
  rules: Rule[][];
  view: View;
  revision: number;
  manual?: string;
  hide: () => void;
  done: () => void;
  open: boolean;
}) {
  const box = rules[view.box][0];
  const title = rules[view.title][0];
  const input = React.useRef<TextBox>();
  const surface = React.useMemo(
    () =>
      manual
        ? {
            ...box,
            size:
              anchor.manualSize !== undefined
                ? rules[anchor.manualSize][0].size
                : box.size,
          }
        : box,
    [box, manual, rules, anchor],
  );
  const [point, place] = React.useBinding(
    anchorPosition(button, surface, { side: "top", gap: anchor.gap }),
  );
  const [over, hover] = React.useState(false);
  const motion = anchor;
  const amount = useMotion(open ? 1 : 0, motion, 0);
  const replay = useReplay(view, revision > 1 ? revision : undefined);
  React.useLayoutEffect(() => {
    const camera = game.GetService("Workspace").CurrentCamera!;
    function align() {
      place(anchorPosition(button, surface, { side: "top", gap: anchor.gap }));
    }
    align();
    const events = [
      button.GetPropertyChangedSignal("AbsolutePosition").Connect(align),
      button.GetPropertyChangedSignal("AbsoluteSize").Connect(align),
      camera.GetPropertyChangedSignal("ViewportSize").Connect(align),
    ];
    return () => {
      for (const e of events) e.Disconnect();
    };
  }, [button, surface, anchor]);
  React.useEffect(() => {
    if (!manual || !open) return;
    const box = input.current!;
    selectValue(box);
  }, [manual, open, revision]);
  React.useEffect(() => {
    if (!open) {
      const handle = task.delay(anchor.duration, done);
      return () => cancel(handle);
    }
    if (over || manual) return;
    const handle = task.delay(view.timeout, hide);
    return () => cancel(handle);
  }, [open, over, revision, manual]);
  return createPortal(
    <screengui
      key="CossAnchoredToast"
      DisplayOrder={120}
      ScreenInsets={Enum.ScreenInsets.None}
      ResetOnSpawn={false}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
    >
      <canvasgroup
        key="Popup"
        {...colors(box)}
        Size={surface.size}
        Position={React.joinBindings({ point, replay }).map(
          ({ point: p, replay: r }) => p.add(UDim2.fromOffset(r.Y, 0)),
        )}
        GroupTransparency={amount.map((a) => 1 - a)}
        Event={{
          MouseEnter: () => hover(true),
          MouseLeave: () => hover(false),
        }}
      >
        <uiscale
          Scale={React.joinBindings({ amount, replay }).map(
            ({ amount: a, replay: r }) =>
              (anchor.scale + (1 - anchor.scale) * a) * r.X,
          )}
        />
        <Decor s={box} />
        <textbutton
          key="Block"
          ZIndex={0}
          Text=""
          BackgroundTransparency={1}
          Size={UDim2.fromScale(1, 1)}
          Selectable={false}
          AutoButtonColor={false}
        />
        {manual ? (
          <textbox
            key="Link"
            ref={input}
            {...label(title)}
            BackgroundTransparency={1}
            ClearTextOnFocus={false}
            TextEditable={false}
            Text={manual}
            Size={UDim2.fromScale(1, 1)}
            Event={{ FocusLost: hide }}
          />
        ) : (
          <Copy key="Title" s={title} />
        )}
        {view.icon !== undefined && <Glyph s={rules[view.icon][0]} />}
        {view.description !== undefined && (
          <Copy key="Description" s={rules[view.description][0]} />
        )}
      </canvasgroup>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
function AnchorButton({
  trigger,
  anchor,
  rules,
  order,
}: {
  trigger: Trigger;
  anchor: Anchor;
  rules: Rule[][];
  order?: number;
}) {
  const active = React.useContext(PageActive);
  const copy = React.useContext(CopyLink);
  const button = React.useRef<TextButton>();
  const [revision, update] = React.useState(0);
  const [open, show] = React.useState(false);
  const [busy, disable] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const [manual, setManual] = React.useState<string>();
  const pending = React.useRef<thread>();
  const [hot, setHot] = React.useBinding(false);
  React.useEffect(
    () => () => {
      if (pending.current) cancel(pending.current);
    },
    [],
  );
  function publish() {
    update((n) => n + 1);
    show(true);
  }
  function activate() {
    if (busy) return;
    if (anchor.pressed !== undefined) {
      setPressed(!pressed);
      if (pressed) show(false);
      else publish();
      return;
    }
    if (trigger.delay > 0) {
      show(false);
      disable(true);
      pending.current = task.delay(trigger.delay, () => {
        disable(false);
        publish();
      });
    } else if (anchor.copy) {
      const copied = copy?.(anchor.copy) === true;
      setManual(copied ? undefined : anchor.copy);
      disable(copied);
      publish();
    } else publish();
  }
  const s =
    rules[busy ? anchor.busy! : pressed ? anchor.pressed! : trigger.button][0];
  const icon = busy
    ? anchor.busyIcon
    : pressed
      ? anchor.pressedIcon
      : anchor.icon;
  const tip = pressed ? anchor.pressedTip : anchor.tip;
  return (
    <textbutton
      key="Anchor"
      ref={button}
      LayoutOrder={order}
      {...colors(s, busy ? undefined : hot)}
      {...label(s)}
      Size={s.size}
      Interactable={!busy}
      AutoButtonColor={false}
      Event={{ Activated: activate }}
      Change={{
        GuiState: (n) =>
          setHot(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
    >
      <Decor s={s} />
      {icon !== undefined &&
        (busy && anchor.period ? (
          <Spinner s={rules[icon][0]} period={anchor.period} />
        ) : (
          <Glyph s={rules[icon][0]} />
        ))}
      {busy && anchor.busyLabel !== undefined && (
        <Copy s={rules[anchor.busyLabel][0]} />
      )}
      {tip !== undefined && !busy && !open && <Hint s={rules[tip][0]} />}
      {active && revision > 0 && button.current && (
        <AnchoredPopup
          button={button.current}
          view={trigger.views[0]}
          anchor={anchor}
          rules={rules}
          revision={revision}
          open={open}
          manual={manual}
          hide={() => show(false)}
          done={() => {
            update(0);
            if (anchor.copy) disable(false);
          }}
        />
      )}
    </textbutton>
  );
}
function Notice({
  entry,
  index,
  y,
  height,
  expanded,
  close,
  replace,
  remove,
}: {
  entry: Entry;
  index: number;
  y: number;
  height: number;
  expanded: boolean;
  close: () => void;
  replace: (v: View) => void;
  remove: () => void;
}) {
  const { view, plan, rules, trigger } = entry;
  const { stack } = plan;
  const hidden = !expanded && index > 0;
  const box = hidden ? rules[plan.layers][index] : rules[view.box][0];
  const title = rules[view.title][0];
  const progress = useMotion(entry.closing ? 0 : 1, stack, 0);
  const shift = useMotion(y, stack);
  const scale = useMotion(hidden ? 1 - index * stack.shrink : 1, stack);
  const h = useMotion(height, stack);
  const replay = useReplay(view, entry.revision);
  const [drag, move] = React.useBinding(Vector2.zero);
  const release = React.useRef<() => void>();
  React.useEffect(() => () => release.current?.(), []);
  function begin(_: TextButton, input: InputObject) {
    const touch = input.UserInputType === Enum.UserInputType.Touch;
    if (!touch && input.UserInputType !== Enum.UserInputType.MouseButton1)
      return;
    release.current?.();
    const from = input.Position;
    const service = game.GetService("UserInputService");
    let horizontal: boolean | undefined,
      peak = 0;
    const changed = service.InputChanged.Connect((n) => {
      if (
        touch
          ? n !== input
          : n.UserInputType !== Enum.UserInputType.MouseMovement
      )
        return;
      const delta = n.Position.sub(from);
      if (horizontal === undefined && delta.Magnitude >= 1)
        horizontal = math.abs(delta.X) > math.abs(delta.Y);
      const d = math.max(0, horizontal ? delta.X : delta.Y);
      peak = math.max(peak, d);
      move(horizontal ? new Vector2(d, 0) : new Vector2(0, d));
    });
    const ended = service.InputEnded.Connect((n) => {
      if (
        touch
          ? n !== input
          : n.UserInputType !== Enum.UserInputType.MouseButton1
      )
        return;
      release.current?.();
      const d = drag.getValue().Magnitude;
      if (d > stack.swipe && peak - d < stack.reverse) {
        close();
      } else move(Vector2.zero);
    });
    release.current = () => {
      changed.Disconnect();
      ended.Disconnect();
      release.current = undefined;
    };
  }
  const remaining = React.useRef(view.timeout);
  React.useEffect(() => {
    remaining.current = view.timeout;
  }, [view, entry.id, entry.revision]);
  React.useEffect(() => {
    // A hover change may pause expiration, but must never restart an exit.
    if (!entry.closing) return;
    const timer = task.delay(stack.duration, remove);
    return () => cancel(timer);
  }, [entry.closing, entry.id, stack.duration]);
  React.useEffect(() => {
    if (entry.closing || expanded || view.timeout === 0) return;
    const start = os.clock();
    const timer = task.delay(math.max(0, remaining.current), close);
    return () => {
      cancel(timer);
      remaining.current -= os.clock() - start;
    };
  }, [entry.closing, expanded, view, entry.id, entry.revision]);
  React.useEffect(() => {
    if (
      trigger.download ||
      trigger.delay <= 0 ||
      view !== trigger.views[0] ||
      entry.closing
    )
      return;
    const timer = task.delay(trigger.delay, () =>
      replace(trigger.views[math.random() > trigger.threshold ? 2 : 1]),
    );
    return () => cancel(timer);
  }, [view, entry.id, entry.closing]);
  const icon = view.icon !== undefined ? rules[view.icon][0] : undefined;
  return (
    <canvasgroup
      {...colors(box)}
      ZIndex={stack.limit - index}
      GroupTransparency={progress.map((v) => 1 - v)}
      AnchorPoint={new Vector2(1, 0)}
      Position={React.joinBindings({
        progress,
        shift,
        scale,
        replay,
        drag,
      }).map(
        ({ progress: p, shift: d, scale: k, replay: r, drag: v }) =>
          new UDim2(
            1,
            -((1 - k * r.X) * stack.width) / 2 + r.Y + v.X,
            1,
            stack.inset - p * (stack.inset + d) + v.Y,
          ),
      )}
      Size={h.map((v) => new UDim2(1, 0, 0, v))}
    >
      <uiscale
        Scale={React.joinBindings({ scale, replay }).map(
          ({ scale: k, replay: r }) => k * r.X,
        )}
      />
      <Decor s={box} />
      <textbutton
        key="InputBlocker"
        Event={{ InputBegan: begin }}
        Text=""
        BackgroundTransparency={1}
        Size={UDim2.fromScale(1, 1)}
        Selectable={false}
        AutoButtonColor={false}
        ZIndex={0}
      />
      {!hidden && (
        <>
          {icon &&
            (view.period > 0 ? (
              <Spinner s={icon} period={view.period} />
            ) : (
              <Glyph s={icon} />
            ))}
          <Copy
            key="Title"
            s={title}
            text={
              trigger.sequence
                ? title.text.gsub("1", tostring(entry.count))[0]
                : entry.message?.title
            }
          />
          {view.description !== undefined && (
            <Copy
              key="Description"
              s={rules[view.description][0]}
              text={entry.message?.description}
            />
          )}
          {view.action !== undefined && (
            <Button
              key="Action"
              s={rules[view.action][0]}
              click={entry.abort ?? (() => replace(trigger.views[1]))}
            />
          )}
        </>
      )}
    </canvasgroup>
  );
}
export function ToastHost({ children }: React.PropsWithChildren<{}>) {
  const [entries, set] = React.useState<Entry[]>([]);
  const serial = React.useRef(0);
  const [expanded, expand] = React.useState(false);
  const leave = React.useRef<thread>();
  React.useEffect(
    () => () => {
      if (leave.current) cancel(leave.current);
    },
    [],
  );
  const push = React.useCallback((r: Request) => {
    const view =
      r.initial ??
      r.trigger.views[
        r.message && r.message.description === undefined
          ? 1
          : r.trigger.sequence
            ? math.random(1, r.trigger.views.size()) - 1
            : 0
      ];
    const id = ++serial.current;
    set((old) => {
      if (
        view.dedup !== undefined &&
        old.some((e) => e.view.dedup === view.dedup)
      )
        return old.map((e) =>
          e.view.dedup === view.dedup
            ? { ...r, view, id: e.id, revision: id }
            : e,
        );
      const items: Entry[] = [{ ...r, view, id }];
      for (const e of old) {
        if (items.size() >= r.plan.stack.limit) break;
        items.push(e);
      }
      return items;
    });
    return (nextView?: View) =>
      set((old) =>
        old.map((e) =>
          e.id !== id
            ? e
            : nextView
              ? { ...e, view: nextView }
              : { ...e, closing: true },
        ),
      );
  }, []);
  function hover(active: boolean) {
    if (leave.current) cancel(leave.current);
    if (active) expand(true);
    else leave.current = task.delay(0.12, () => expand(false));
  }
  React.useEffect(() => {
    if (entries.size() === 0) expand(false);
  }, [entries]);
  let offset = 0;
  let bounds = 0;
  const front = entries[0];
  const stack = entries.map((entry, index) => {
    const { rules, view, plan, id } = entry;
    const height = expanded
      ? rules[view.box][0].size.Y.Offset
      : front.rules[front.view.box][0].size.Y.Offset;
    const y = height + offset;
    bounds = y;
    offset += expanded ? height + plan.stack.expandedGap : plan.stack.gap;
    return (
      <Notice
        key={"Toast" + id}
        entry={entry}
        index={index}
        height={height}
        y={y}
        expanded={expanded}
        close={() =>
          set((old) =>
            old.map((e) => (e.id === id ? { ...e, closing: true } : e)),
          )
        }
        remove={() => set((old) => old.filter((e) => e.id !== id))}
        replace={(v) =>
          set((old) => old.map((e) => (e.id === id ? { ...e, view: v } : e)))
        }
      />
    );
  });
  return (
    <Dispatch.Provider value={push}>
      {children}
      {entries.size() > 0 &&
        createPortal(
          <screengui
            key="CossToasts"
            DisplayOrder={120}
            ScreenInsets={Enum.ScreenInsets.None}
            ResetOnSpawn={false}
            ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
          >
            {/* The stack owns hover, including the gaps. Moving and scaling
                individual cards must not send competing enter/leave events. */}
            <frame
              key="Viewport"
              BackgroundTransparency={1}
              AnchorPoint={new Vector2(1, 1)}
              Position={
                new UDim2(
                  1,
                  -front.plan.stack.inset,
                  1,
                  -front.plan.stack.inset,
                )
              }
              Size={new UDim2(1, -2 * front.plan.stack.inset, 0, bounds)}
              Event={{
                MouseEnter: () => hover(true),
                MouseLeave: () => hover(false),
              }}
            >
              <uisizeconstraint
                MaxSize={new Vector2(front.plan.stack.width, math.huge)}
              />
              <frame
                key="Stack"
                Size={UDim2.fromScale(1, 1)}
                BackgroundTransparency={1}
              >
                {stack}
              </frame>
            </frame>
          </screengui>,
          game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
        )}
    </Dispatch.Provider>
  );
}
