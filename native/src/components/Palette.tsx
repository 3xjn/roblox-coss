import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { PageActive, full } from "./shared";
import { colors, label, Decor, Region, Rule } from "./Selection";

interface Row {
  rule: Rule;
  terms: string[];
  body: React.Element;
}
interface Props {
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
    if (!active) {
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
  }, [active]);
  const s = props.trigger;
  return (
    <textbutton
      LayoutOrder={props.order}
      Text=""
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
function Dialog({
  popup,
  backdrop,
  fill,
  header,
  field,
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
  for (const group of groups) {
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
  const content = count > 0 ? y + m.pad : empty.size.Y.Offset;
  const top = math.max(m.margin, screen.Y * m.top);
  const width = math.min(m.limit, screen.X - 2 * m.margin);
  const fixed =
    panel.pos.Y.Offset + panel.border + footer.size.Y.Offset + popup.border;
  const area = math.max(
    0,
    math.min(m.cap - fixed, screen.Y - 2 * top - fixed, content),
  );
  const height = area + fixed;
  React.useEffect(() => {
    const c = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(() => resize(camera.ViewportSize));
    editor.current?.CaptureFocus();
    return () => c.Disconnect();
  }, []);
  React.useLayoutEffect(() => {
    highlight(0);
    setScrollY(0);
    if (scroll.current) scroll.current.CanvasPosition = Vector2.zero;
  }, [query]);
  React.useEffect(() => {
    const c = input.InputBegan.Connect((key) => {
      const code = key.KeyCode;
      if (
        code === Enum.KeyCode.Escape ||
        code === Enum.KeyCode.ButtonB ||
        code === Enum.KeyCode.Tab
      )
        dismiss();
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
  return createPortal(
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
        {header}
        <textbox
          key="Search"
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
              if (enter && count > 0) dismiss();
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
          {count === 0 && <Region name="Empty" s={empty} />}
          <scrollingframe
            key="Items"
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
          {area < content &&
            [true, false].map((atTop) => (
              <frame
                key={atTop ? "TopFade" : "BottomFade"}
                BorderSizePixel={0}
                BackgroundColor3={panel.base.bg}
                AnchorPoint={new Vector2(0, atTop ? 0 : 1)}
                Position={
                  new UDim2(
                    0,
                    panel.border,
                    atTop ? 0 : 1,
                    atTop ? panel.border : 0,
                  )
                }
                Size={scrollY.map(
                  (offset) =>
                    new UDim2(
                      1,
                      -2 * panel.border,
                      0,
                      math.clamp(
                        atTop ? offset : content - area - offset,
                        0,
                        m.fade,
                      ),
                    ),
                )}
              >
                <uigradient
                  Rotation={atTop ? 90 : -90}
                  Transparency={new NumberSequence(0, 1)}
                />
              </frame>
            ))}
        </frame>
        <frame
          key="Footer"
          BackgroundTransparency={1}
          Position={new UDim2(0, 0, 1, -footer.size.Y.Offset - popup.border)}
          Size={new UDim2(1, 0, 0, footer.size.Y.Offset)}
        >
          {bottom}
        </frame>
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
