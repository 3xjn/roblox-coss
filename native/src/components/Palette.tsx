import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { PageActive, full } from "./shared";
import { colors, label, Decor, Region, Rule, Hot } from "./Selection";

interface Row {
  rule: Rule;
  terms: string[];
  body: React.Element;
}
interface Assistant {
  field: Rule;
  idle: Rule;
  busy: Rule;
  delay: number;
  layouts: Rule[];
  renderAiHead: () => React.Element;
  renderIdle: () => React.Element;
  renderBusy: () => React.Element;
  renderMissing: () => React.Element;
  renderMissingFooter: () => React.Element;
  renderIdleFooter: () => React.Element;
  renderBusyFooter: () => React.Element;
  renderReplyFooter: () => React.Element;
  renderReply: (i: number) => React.Element;
}
const Actions = React.createContext<
  | { ask: () => void; back: () => void; query: string; submitted: string }
  | undefined
>(undefined);
export function PalettePart({
  s,
  action,
  children,
}: React.PropsWithChildren<{
  s: Rule;
  action: "ask" | "back" | "query" | "submitted";
}>) {
  const ctx = React.useContext(Actions)!;
  const [over, hover] = React.useBinding(false);
  const box = { Size: s.size, Position: s.pos };
  if (action === "query" || action === "submitted")
    return (
      <textlabel
        key={action}
        {...box}
        {...colors(s)}
        {...label(s)}
        Text={action === "query" ? ctx.query : '"' + ctx.submitted + '"'}
        TextTruncate={Enum.TextTruncate.AtEnd}
        TextXAlignment={
          action === "query"
            ? Enum.TextXAlignment.Center
            : Enum.TextXAlignment.Left
        }
      />
    );
  return (
    <textbutton
      key={action}
      {...box}
      {...colors(s, over)}
      Text=""
      AutoButtonColor={false}
      Event={{
        MouseEnter: () => hover(true),
        MouseLeave: () => hover(false),
        Activated: action === "ask" ? ctx.ask : ctx.back,
      }}
    >
      <Decor s={s} />
      <Hot.Provider value={over}>{children}</Hot.Provider>
    </textbutton>
  );
}
interface Props {
  assistant?: Assistant;
  order?: number;
  trigger: Rule;
  caption: React.Element;
  popup: Rule;
  backdrop: Rule;
  fill: Rule;
  header: React.Element;
  field: Rule;
  panel: Rule;
  separator: Rule;
  empty: Rule;
  footer: Rule;
  bottom: React.Element;
  groups: { title: Rule; rows: Row[] }[];
}
const input = game.GetService("UserInputService");
export function Palette(props: Props) {
  const [shown, show] = React.useState(false);
  const [over, hover] = React.useBinding(false);
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active || props.assistant) {
      show(false);
      return;
    }
    const c = input.InputBegan.Connect((key) => {
      if (
        key.KeyCode === Enum.KeyCode.J &&
        [
          Enum.KeyCode.LeftControl,
          Enum.KeyCode.RightControl,
          Enum.KeyCode.LeftMeta,
          Enum.KeyCode.RightMeta,
        ].some((k) => input.IsKeyDown(k))
      )
        show((v) => !v);
    });
    return () => c.Disconnect();
  }, [active, props.assistant !== undefined]);
  const s = props.trigger;
  return (
    <textbutton
      LayoutOrder={props.order}
      {...label(s, over)}
      AutoButtonColor={false}
      Size={s.size}
      {...colors(s, over)}
      Event={{
        MouseEnter: () => hover(true),
        MouseLeave: () => hover(false),
        Activated: () => show(true),
      }}
    >
      <Decor s={s} />
      {props.caption}
      {shown && <Dialog {...props} dismiss={() => show(false)} />}
    </textbutton>
  );
}
// Roblox rounds glyph advances differently from Chromium. Fit the whole
// response at one native font size while preserving the compiled line boxes.
// Measure once per response width and set of precomputed line breaks.
function Reply({ children }: React.PropsWithChildren<{}>) {
  const host = React.useRef<Frame>();
  React.useLayoutEffect(() => {
    const root = host.current!;
    const fit = () => {
      if (!root.Parent) return;
      const lines = new Array<TextLabel>();
      let scale = 1;
      for (const node of root.GetDescendants()) {
        if (
          node.IsA("TextLabel") &&
          node.Name === "p" &&
          node.AbsoluteSize.X > 0
        ) {
          lines.push(node);
          if (node.TextBounds.X > node.AbsoluteSize.X)
            scale = math.min(scale, node.AbsoluteSize.X / node.TextBounds.X);
        }
      }
      if (scale < 1)
        for (const line of lines) {
          const px = line.TextSize;
          const adjusted = math.max(1, math.floor(px * scale));
          line.LineHeight = (line.LineHeight * px) / adjusted;
          line.TextSize = adjusted;
        }
    };
    task.defer(fit);
  }, []);
  return (
    <frame ref={host} Size={full} BackgroundTransparency={1}>
      {children}
    </frame>
  );
}
function Dialog({
  popup,
  backdrop,
  fill,
  header,
  field: searchField,
  assistant,
  panel,
  separator,
  empty,
  footer,
  bottom,
  groups,
  dismiss,
}: Props & { dismiss: () => void }) {
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [screen, resize] = React.useState(camera.ViewportSize);
  const [query, search] = React.useState("");
  const [phase, change] = React.useState<"search" | "idle" | "busy" | "reply">(
    "search",
  );
  const [submitted, submit] = React.useState("");
  const ai = phase !== "search" ? assistant : undefined;
  const field = ai?.field ?? searchField;
  const back = () => {
    search("");
    submit("");
    change("search");
  };
  const ask = () => {
    if (!assistant || phase === "busy") return;
    if (query.find("%S")[0] !== undefined) {
      submit(query);
      change("busy");
    } else if (!ai) change("idle");
    search("");
  };
  React.useEffect(() => {
    if (phase !== "busy" || !assistant) return;
    const handle = task.delay(assistant.delay, () => change("reply"));
    return () => {
      if (coroutine.status(handle) !== "dead") task.cancel(handle);
    };
  }, [phase]);
  const [index, highlight] = React.useBinding(0);
  const editor = React.useRef<TextBox>();
  const scroll = React.useRef<ScrollingFrame>();
  const m = popup.metrics!,
    e = field.editor!;
  const offsets: number[] = [];
  const nodes: React.Element[] = [];
  const [scrollY, setScrollY] = React.useBinding(0);
  const [trimmed] = query.lower().gsub("^%s*(.-)%s*$", "%1");
  const [filter] = trimmed.gsub("[%s_]", "-");
  let y = m.pad;
  for (const group of ai ? [] : groups) {
    const matches = group.rows.filter((row) =>
      row.terms.some(
        (term) => term.lower().find(filter, 1, true)[0] !== undefined,
      ),
    );
    if (matches.isEmpty()) continue;
    if (!nodes.isEmpty()) {
      y += m.gap;
      nodes.push(
        <frame
          key={"Line" + y}
          {...colors(separator)}
          Position={UDim2.fromOffset(separator.pos.X.Offset, y)}
          Size={separator.size}
        />,
      );
      y += separator.size.Y.Offset + m.gap;
    }
    nodes.push(
      <frame
        key={group.title.text}
        BackgroundTransparency={1}
        Position={UDim2.fromOffset(m.inset, y)}
        Size={new UDim2(1, -2 * m.inset, 0, group.title.size.Y.Offset)}
      >
        <Region name="Title" s={group.title} />
      </frame>,
    );
    y += group.title.size.Y.Offset;
    for (const row of matches) {
      const i = offsets.size();
      offsets.push(y);
      nodes.push(
        <textbutton
          key={row.terms[0]}
          AutoButtonColor={false}
          Text=""
          {...colors(
            row.rule,
            index.map((v) => v === i),
          )}
          Position={UDim2.fromOffset(m.inset, y)}
          Size={new UDim2(1, -2 * m.inset, 0, row.rule.size.Y.Offset)}
          Event={{
            MouseMoved: () => {
              if (index.getValue() !== i) highlight(i);
            },
            Activated: dismiss,
          }}
        >
          <Decor s={row.rule} />
          {row.body}
        </textbutton>,
      );
      y += row.rule.size.Y.Offset;
    }
  }
  const count = offsets.size();
  let content = count > 0 ? y + m.pad : empty.size.Y.Offset;
  const top = math.max(m.margin, screen.Y * m.top);
  const width = math.min(m.limit, screen.X - 2 * m.margin);
  const fixed =
    panel.pos.Y.Offset + panel.border + footer.size.Y.Offset + popup.border;
  if (ai) {
    if (phase === "reply") {
      const available = width - 2 * panel.border;
      const chooseLayout = (space: number) => {
        let i = 0;
        while (i + 1 < ai.layouts.size() && ai.layouts[i + 1].min! <= space)
          i++;
        return i;
      };
      let i = chooseLayout(available);
      if (
        ai.layouts[i].size.Y.Offset >
        math.min(m.cap, screen.Y - 2 * top) - fixed
      )
        i = chooseLayout(available - m.gutter);
      content = ai.layouts[i].size.Y.Offset;
      nodes.push(
        <Reply key={tostring(i) + "-" + tostring(available)}>
          {ai.renderReply(i)}
        </Reply>,
      );
    } else {
      const loading = phase === "busy";
      content = (loading ? ai.busy : ai.idle).size.Y.Offset;
      nodes.push(loading ? ai.renderBusy() : ai.renderIdle());
    }
  }
  const area = math.max(
    0,
    math.min(m.cap - fixed, screen.Y - 2 * top - fixed, content),
  );
  const height = area + fixed;
  React.useEffect(() => {
    const c = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(() => resize(camera.ViewportSize));
    return () => c.Disconnect();
  }, []);
  React.useEffect(() => {
    if (phase !== "busy") editor.current?.CaptureFocus();
  }, [phase]);
  React.useLayoutEffect(() => {
    highlight(0);
    setScrollY(0);
    if (scroll.current) scroll.current.CanvasPosition = Vector2.zero;
  }, [query, phase]);
  React.useEffect(() => {
    const c = input.InputBegan.Connect((key) => {
      const code = key.KeyCode;
      if (code === Enum.KeyCode.Escape || code === Enum.KeyCode.ButtonB) {
        if (ai) back();
        else dismiss();
      } else if (code === Enum.KeyCode.Tab) {
        if (!assistant) dismiss();
        else if (!ai) ask();
      }
      if (
        count > 0 &&
        (code === Enum.KeyCode.Up || code === Enum.KeyCode.Down)
      ) {
        const i =
          (index.getValue() + (code === Enum.KeyCode.Up ? -1 : 1) + count) %
          count;
        highlight(i);
        const box = scroll.current!;
        const rowBottom = i === count - 1 ? content : offsets[i + 1] + m.pad;
        box.CanvasPosition = new Vector2(
          0,
          i === 0
            ? 0
            : math.max(
                rowBottom - area,
                math.min(box.CanvasPosition.Y, offsets[i] - m.pad),
              ),
        );
      }
    });
    return () => c.Disconnect();
  });
  const fade = (atTop: boolean) =>
    area < content ? (
      <frame
        key={atTop ? "TopFade" : "BottomFade"}
        BorderSizePixel={0}
        BackgroundColor3={panel.base.bg}
        AnchorPoint={new Vector2(0, atTop ? 0 : 1)}
        Position={
          new UDim2(0, panel.border, atTop ? 0 : 1, atTop ? panel.border : 0)
        }
        Size={scrollY.map(
          (offset) =>
            new UDim2(
              1,
              -2 * panel.border,
              0,
              math.clamp(atTop ? offset : content - area - offset, 0, m.fade),
            ),
        )}
      >
        <uigradient
          Rotation={atTop ? 90 : -90}
          Transparency={new NumberSequence(0, 1)}
        />
      </frame>
    ) : undefined;
  return createPortal(
    <Actions.Provider value={{ ask, back, query, submitted }}>
      <screengui
        key="CossOverlay"
        DisplayOrder={100}
        ScreenInsets={Enum.ScreenInsets.None}
        ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
        ResetOnSpawn={false}
      >
        <textbutton
          key="Backdrop"
          Text=""
          Size={full}
          AutoButtonColor={false}
          {...colors(backdrop)}
          Event={{ Activated: dismiss }}
        />
        <frame
          key="Surface"
          Active
          ZIndex={2}
          {...colors(popup)}
          AnchorPoint={new Vector2(0.5, 0)}
          Position={new UDim2(0.5, 0, 0, top)}
          Size={UDim2.fromOffset(width, height)}
        >
          <Decor s={popup} />
          <frame
            key="Tint"
            {...colors(fill)}
            Position={UDim2.fromOffset(popup.border, popup.border)}
            Size={new UDim2(1, -2 * popup.border, 1, -2 * popup.border)}
          >
            <Decor s={fill} />
          </frame>
          {ai ? ai.renderAiHead() : header}
          <textbox
            key={ai ? "Query" : "Search"}
            TextEditable={phase !== "busy"}
            ref={editor}
            {...colors(field)}
            {...label(field)}
            Text={query}
            ClearTextOnFocus={false}
            TextXAlignment={Enum.TextXAlignment.Left}
            Position={field.pos}
            Size={field.size}
            PlaceholderText={e.placeholder}
            PlaceholderColor3={e.hint}
            Change={{ Text: (n) => search(n.Text) }}
            Event={{
              FocusLost: (_, enter) => {
                if (!enter) return;
                if (count > 0) dismiss();
                else if (assistant && query.find("%S")[0] !== undefined) ask();
                else editor.current?.CaptureFocus();
              },
            }}
          >
            <uipadding
              PaddingLeft={new UDim(0, e.left)}
              PaddingRight={new UDim(0, e.right)}
            />
          </textbox>
          <frame
            key="Panel"
            {...colors(panel)}
            Position={panel.pos}
            Size={new UDim2(1, 0, 0, area + panel.border)}
          >
            <Decor s={panel} />
            {!ai &&
              count === 0 &&
              (assistant ? (
                assistant.renderMissing()
              ) : (
                <Region name="Empty" s={empty} />
              ))}
            <scrollingframe
              key={ai ? phase : "Items"}
              Change={{ CanvasPosition: (n) => setScrollY(n.CanvasPosition.Y) }}
              ref={scroll}
              Position={UDim2.fromOffset(panel.border, panel.border)}
              Size={
                new UDim2(
                  1,
                  -2 * panel.border - (area < content ? m.gutter : 0),
                  0,
                  area,
                )
              }
              BackgroundTransparency={1}
              BorderSizePixel={0}
              ScrollingDirection={Enum.ScrollingDirection.Y}
              ScrollBarThickness={0}
              CanvasSize={UDim2.fromOffset(0, content)}
            >
              {nodes}
            </scrollingframe>
            {fade(true)}
            {fade(false)}
          </frame>
          <frame
            key={"Footer" + phase + (count === 0 ? "Empty" : "Results")}
            BackgroundTransparency={1}
            Position={new UDim2(0, 0, 1, -footer.size.Y.Offset - popup.border)}
            Size={new UDim2(1, 0, 0, footer.size.Y.Offset)}
          >
            {ai
              ? phase === "busy"
                ? ai.renderBusyFooter()
                : phase === "reply"
                  ? ai.renderReplyFooter()
                  : ai.renderIdleFooter()
              : assistant && count === 0
                ? assistant.renderMissingFooter()
                : bottom}
          </frame>
        </frame>
      </screengui>
    </Actions.Provider>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
