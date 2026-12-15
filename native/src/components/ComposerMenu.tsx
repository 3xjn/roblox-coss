import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { Rule, Region, Decor, Spinner, colors } from "./Selection";
import { ComposerDocument } from "./ComposerDocument";
import { Chip, chipLayer, chipText } from "./ComposerChips";
import { PageActive, NestedDismiss } from "./shared";

interface Row {
  label: string;
  search: string;
  insert?: string;
  description?: string;
  chip?: Chip;
  layers: Rule[];
  group?: number;
  content?: () => React.Element;
  height?: number;
  tag?: boolean;
}
export interface Suggestions {
  trigger: string;
  sections?: Rule[];
  footer?: Rule;
  footerContent?: () => React.Element;
  spacing?: number;
  loading?: {
    panel: Rule;
    label: Rule;
    spinner: Rule;
    delay: number;
    period: number;
  };
  lookup?: { keys: Record<string, number>; matches: number[][] };
  prefix: boolean;
  folds: [string, string][];
  gap: number;
  inset: number;
  height: number;
  max: number;
  scrollbar: number;
  surface: Rule;
  hot: Rule;
  idle: Rule;
  rows: Row[];
}
interface Query {
  search: string;
  typed: string;
  right: string;
  footer: number;
  offsets: number[];
  total: number;
  pending?: boolean;
  menu: Suggestions;
  rows: Row[];
  before: string;
  after: string;
}
export interface MenuHandle {
  plain?: (draft: string) => string;
  insert?: (index: number) => void;
  choose?: (keep?: boolean) => boolean;
}
const input = game.GetService("UserInputService");
const word = "[%w_.'%-" + string.char(128) + "-" + string.char(255) + "]";

// TextBox cursor positions and Luau string operations both use UTF-8 bytes.
function queryAt(
  menus: Suggestions[],
  text: string,
  caret: number,
): Query | undefined {
  const left = text.sub(1, caret - 1),
    right = text.sub(caret);
  const [start, , trigger, partial] = left.find("([@/:])([^@/:]*)$");
  if (
    start === undefined ||
    (start > 1 && !left.sub(start - 1, start - 1).find("%s")[0])
  )
    return;
  const menu = menus.find((m) => m.trigger === trigger);
  if (!menu) return;
  const typed = partial as string;
  if (typed.find("^%s")[0] || typed.find("[\n\r\t]")[0]) return;
  const [suffix] = right.match("^" + word + "*");
  const tail = suffix as string;
  const [spaced] = (typed + tail).lower().gsub(" +", " ");
  const [plain] = spaced.gsub(" $", "");
  let search = plain;
  for (const [from, to] of menu.folds) search = search.gsub(from, to)[0];
  const rank = menu.lookup?.keys[search.gsub(" ", "_")[0]];
  if (menu.lookup && rank === undefined) return;
  const rows = menu.lookup
    ? menu.lookup.matches[rank!].map((i) => menu.rows[i])
    : menu.rows.filter((r) => {
        const pos = r.search.find(search, 1, true)[0];
        return menu.prefix
          ? pos === 1
          : pos !== undefined ||
              r.description?.lower().find(search, 1, true)[0] !== undefined;
      });
  if (!rows.size() && !menu.loading) return;
  if (
    menu.sections &&
    search.size() >= 2 &&
    rows.some((r) => r.tag && r.search.sub(1, search.size()) === search)
  ) {
    rows.sort((a, b) => {
      const rank = (r: Row) =>
        !r.tag ? 2 : r.search.sub(1, search.size()) === search ? 0 : 1;
      return (
        rank(a) < rank(b) ||
        (rank(a) === rank(b) && menu.rows.indexOf(a) < menu.rows.indexOf(b))
      );
    });
  }
  let total = 0;
  const offsets = rows.map((row, i) => {
    if (row.group !== undefined && (i === 0 || rows[i - 1].group !== row.group))
      total +=
        (i === 0 ? 0 : menu.spacing!) + menu.sections![row.group].size.Y.Offset;
    const y = total;
    total += row.height ?? menu.height;
    return y;
  });
  return {
    search,
    typed,
    right,
    footer:
      input.PreferredInput === Enum.PreferredInput.Touch
        ? 0
        : (menu.footer?.size.Y.Offset ?? 0),
    offsets,
    total,
    menu,
    rows,
    before: left.sub(1, start - 1),
    after: right.sub(tail.size() + 1),
  };
}

// The upstream drawer owns its draft above the popup. Retain both the
// plain text and mention boundaries while the editor is unmounted.
const Draft = React.createContext<ComposerDocument | undefined>(undefined);
export function ComposerDraft({ children }: React.PropsWithChildren<{}>) {
  const [document] = React.useState(() => new ComposerDocument());
  return <Draft.Provider value={document}>{children}</Draft.Provider>;
}

export function ComposerMenu({
  boxes,
  menus,
  handle,
}: {
  boxes: Map<number, TextBox>;
  menus: Suggestions[];
  handle: MenuHandle;
}) {
  const active = React.useContext(PageActive);
  const draft = React.useContext(Draft);
  const [localDocument] = React.useState(() => new ComposerDocument());
  const [layer, render] = React.useState<React.Element>();
  const nested = React.useContext(NestedDismiss);
  const [query, show] = React.useState<Query>();
  const [selected, setSelected] = React.useState(0);
  const viewport = React.useRef<ScrollingFrame>();
  const surface = React.useRef<Frame>();
  const pointer = React.useRef(false);
  const pick = React.useRef<(index: number) => void>();
  React.useLayoutEffect(() => {
    const box = boxes.get(0);
    if (!active || !box) {
      show(undefined);
      render(undefined);
      return;
    }
    if (draft && box.Text !== draft.text()) box.Text = draft.text();
    let cursor = box.Text.size() + 1,
      selection = -1;
    let current: Query | undefined,
      index = 0;
    const document = draft ?? localDocument;
    document.edit(box.Text);
    let paint: (() => void) | undefined;
    if (menus.some((menu) => menu.rows[0]?.chip !== undefined)) {
      const chips = new Map<string, Chip>();
      for (const menu of menus)
        for (const row of menu.rows)
          if (row.chip) chips.set(menu.trigger + row.label, row.chip);
      paint = chipLayer(box, document, chips, render);
      handle.plain = (value) => document.plain(value);
    }
    let writing = false;
    let keptOpen = false;
    let timer: thread | undefined;
    function cancel() {
      if (timer) task.cancel(timer);
      timer = undefined;
    }
    function close() {
      cancel();
      current = undefined;
      pointer.current = false;
      show(undefined);
    }
    function write(value: string, caret: number) {
      writing = true;
      close();
      box!.Text = value;
      if (!box!.IsFocused()) box!.CaptureFocus();
      box!.SelectionStart = -1;
      box!.CursorPosition = caret;
      cursor = caret;
      writing = false;
      paint?.();
    }
    function refresh() {
      if (writing) return;
      if (!box!.IsFocused() || box!.CursorPosition < 1) {
        document.edit(box!.Text);
        paint?.();
        return;
      }
      if (
        (input.IsKeyDown(Enum.KeyCode.Return) ||
          input.IsKeyDown(Enum.KeyCode.KeypadEnter)) &&
        box!.Text.sub(box!.CursorPosition - 1, box!.CursorPosition - 1) === "\n"
      )
        return;
      const text = box!.Text;
      const corrected = document.edit(text);
      paint?.();
      if (corrected) {
        write(corrected.text, corrected.caret);
        return;
      }
      const direction = input.IsKeyDown(Enum.KeyCode.Left)
        ? -1
        : input.IsKeyDown(Enum.KeyCode.Right)
          ? 1
          : 0;
      cursor = document.boundary(box!.CursorPosition, direction);
      selection = document.boundary(box!.SelectionStart);
      if (cursor !== box!.CursorPosition) box!.CursorPosition = cursor;
      if (selection !== box!.SelectionStart) box!.SelectionStart = selection;
      const q =
        selection > 0 && selection !== cursor
          ? undefined
          : queryAt(menus, text, cursor);
      if (!q || document.contains(q.before.size() + 1)) {
        if (current) close();
        keptOpen = false;
        return;
      }
      if (
        current?.before === q.before &&
        current.after === q.after &&
        current.typed === q.typed &&
        current.right === q.right &&
        current.search === q.search &&
        current.menu === q.menu &&
        current.rows.size() === q.rows.size() &&
        current.rows.every((row, i) => row === q.rows[i])
      )
        return;
      cancel();
      index = 0;
      setSelected(0);
      if (q.menu.loading) {
        current = { ...q, pending: true };
        show(current);
        timer = task.delay(q.menu.loading.delay, () => {
          timer = undefined;
          if (!q.rows.size()) return close();
          current = q;
          show(q);
        });
      } else {
        current = q;
        show(q);
      }
      if (viewport.current) viewport.current.CanvasPosition = Vector2.zero;
    }
    function highlight(i: number) {
      if (!current) return;
      index = i;
      setSelected(i);
      const scroller = viewport.current;
      if (scroller) {
        const startY = current.offsets[index],
          bottom = startY + (current.rows[index].height ?? current.menu.height),
          y = scroller.CanvasPosition.Y;
        scroller.CanvasPosition = new Vector2(
          0,
          math.clamp(
            y,
            math.max(0, bottom - scroller.AbsoluteWindowSize.Y),
            math.max(0, startY, bottom - scroller.AbsoluteWindowSize.Y),
          ),
        );
      }
    }
    function choose(i: number, keep = false) {
      if (!current || current.pending || (keep && !current.menu.sections))
        return false;
      const { menu, before, rows } = current;
      const after = keep ? current.right : current.after;
      const row = rows[i];
      const plain = menu.trigger + row.label;
      const token = row.chip ? chipText(box!, row.chip) : (row.insert ?? plain);
      const space = keep
        ? " " + menu.trigger + current.typed
        : after.find("^%s")[0]
          ? ""
          : " ";
      if (row.insert === undefined)
        document.commit(
          before,
          token,
          space + after,
          row.chip ? plain : undefined,
        );
      const prefix = before + token + space;
      write(prefix + after, prefix.size() + 1);
      keptOpen = keep;
      if (keep) refresh();
      return true;
    }
    pick.current = highlight;
    handle.choose = (keep) => choose(index, keep);
    handle.insert = (i) => {
      const start = selection > 0 ? math.min(selection, cursor) : cursor;
      const finish = selection > 0 ? math.max(selection, cursor) : cursor;
      const left = box.Text.sub(1, start - 1),
        right = box.Text.sub(finish);
      const value =
        left +
        (left !== "" && !left.find("%s$")[0] ? " " : "") +
        menus[i].trigger;
      write(
        value + (right !== "" && !right.find("^%s")[0] ? " " : "") + right,
        value.size() + 1,
      );
      refresh();
    };
    if (nested)
      nested.close = () => {
        if (!current) return false;
        close();
        return true;
      };
    const connections = [
      box.GetPropertyChangedSignal("Text").Connect(() => {
        if (!box.Text.find("\n$")[0] || !input.IsKeyDown(Enum.KeyCode.Return))
          refresh();
      }),
      box.GetPropertyChangedSignal("CursorPosition").Connect(refresh),
      box.GetPropertyChangedSignal("SelectionStart").Connect(refresh),
      box.Focused.Connect(refresh),
      box.FocusLost.Connect(() => {
        if (!pointer.current) close();
      }),
      input.InputBegan.Connect((key) => {
        if (!current || !box.IsFocused()) return;
        const code = key.KeyCode;
        if (
          !nested &&
          (code === Enum.KeyCode.Escape || code === Enum.KeyCode.ButtonB)
        ) {
          if (keptOpen) {
            const { before, right: after } = current;
            keptOpen = false;
            document.edit(before + after);
            write(before + after, before.size() + 1);
          }
          return close();
        }
        if (current.pending) return;
        if (code === Enum.KeyCode.Down || code === Enum.KeyCode.Up)
          highlight(
            (index +
              current.rows.size() +
              (code === Enum.KeyCode.Down ? 1 : -1)) %
              current.rows.size(),
          );
      }),
    ];
    if (paint)
      connections.push(
        box.GetPropertyChangedSignal("AbsoluteSize").Connect(paint),
      );
    refresh();
    return () => {
      cancel();
      for (const c of connections) c.Disconnect();
      if (nested) nested.close = undefined;
      handle.choose = undefined;
      handle.plain = undefined;
      handle.insert = undefined;
    };
  }, [active, boxes, handle, menus, draft, nested, localDocument]);
  React.useLayoutEffect(() => {
    const host = boxes.get(0)?.FindFirstAncestor("composer");
    if (!query || !host?.IsA("GuiObject")) return;
    const { menu } = query;
    const h = query.pending
      ? menu.loading!.panel.size.Y.Offset
      : math.min(
          menu.max - (menu.footer?.size.Y.Offset ?? 0) + query.footer,
          query.total + menu.inset * 2 + query.footer,
        );
    function position() {
      const popup = surface.current;
      if (!popup || !host?.IsA("GuiObject")) return;
      const screen = game.GetService("Workspace").CurrentCamera!.ViewportSize;
      const [inset] = game.GetService("GuiService").GetGuiInset();
      const pos = host.AbsolutePosition.add(inset),
        size = host.AbsoluteSize;
      const w = math.min(size.X, math.max(0, screen.X - 10));
      const above = pos.Y - menu.gap,
        below = screen.Y - pos.Y - size.Y - menu.gap;
      const top = above >= h + 5 || above >= below;
      const height = math.clamp((top ? above : below) - 5, 0, h);
      popup.Size = UDim2.fromOffset(w, height);
      popup.Position = UDim2.fromOffset(
        math.clamp(pos.X, 5, math.max(5, screen.X - w - 5)),
        top ? above - height : pos.Y + size.Y + menu.gap,
      );
    }
    position();
    const move = host
      .GetPropertyChangedSignal("AbsolutePosition")
      .Connect(position);
    const resize = host
      .GetPropertyChangedSignal("AbsoluteSize")
      .Connect(position);
    return () => {
      move.Disconnect();
      resize.Disconnect();
    };
  }, [query, boxes]);
  if (!query) return layer ?? <></>;
  const { menu, rows } = query;
  const pad = menu.inset;
  const footer = query.footer;
  const loading = query.pending ? menu.loading : undefined;
  const panel = loading?.panel ?? menu.surface;
  const popup = createPortal(
    <screengui
      key="CossSuggestions"
      DisplayOrder={115}
      ScreenInsets={Enum.ScreenInsets.None}
      ResetOnSpawn={false}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
    >
      <frame
        key="Popup"
        ref={surface}
        Active
        {...colors(panel)}
        Event={{
          MouseEnter: () => {
            pointer.current = true;
          },
          MouseLeave: () => {
            pointer.current = false;
          },
        }}
      >
        <Decor s={panel} />
        {loading ? (
          <>
            <Region s={loading.label} name="Status" />
            <Spinner s={loading.spinner} period={loading.period} />
          </>
        ) : (
          <scrollingframe
            key="Suggestions"
            ref={viewport}
            BackgroundTransparency={1}
            BorderSizePixel={0}
            Position={UDim2.fromOffset(pad, pad)}
            Size={new UDim2(1, -2 * pad, 1, -2 * pad - footer)}
            CanvasSize={UDim2.fromOffset(0, query.total)}
            ScrollingDirection={Enum.ScrollingDirection.Y}
            ScrollBarThickness={math.min(6, menu.scrollbar)}
          >
            {menu.sections &&
              rows.map((row, i) => {
                if (i > 0 && rows[i - 1].group === row.group) return <></>;
                const s = menu.sections![row.group!];
                return (
                  <frame
                    key={"Section" + row.group!}
                    BackgroundTransparency={1}
                    Size={s.size}
                    Position={UDim2.fromOffset(
                      0,
                      query.offsets[i] - s.size.Y.Offset,
                    )}
                  >
                    <Region name="Heading" s={s} />
                  </frame>
                );
              })}
            {rows.map((row, i) => {
              const style = i === selected ? menu.hot : menu.idle;
              return (
                <textbutton
                  key={row.label}
                  Text=""
                  AutoButtonColor={false}
                  {...colors(style)}
                  Position={UDim2.fromOffset(0, query.offsets[i])}
                  Size={
                    new UDim2(
                      1,
                      query.total +
                        2 * pad +
                        (menu.footer?.size.Y.Offset ?? 0) >
                      menu.max
                        ? -menu.scrollbar
                        : 0,
                      0,
                      row.height ?? menu.height,
                    )
                  }
                  Event={{
                    MouseEnter: () => pick.current?.(i),
                    Activated: () => {
                      pick.current?.(i);
                      handle.choose?.(
                        menu.sections !== undefined &&
                          (input.IsKeyDown(Enum.KeyCode.LeftShift) ||
                            input.IsKeyDown(Enum.KeyCode.RightShift)),
                      );
                    },
                  }}
                >
                  <Decor s={style} />
                  {row.content?.()}
                  {row.layers.map((s, j) => (
                    <Region key={j} name="Content" s={s} />
                  ))}
                </textbutton>
              );
            })}
          </scrollingframe>
        )}
        {footer > 0 && menu.footer && (
          <frame
            key="Footer"
            Position={new UDim2(0, 1, 1, -footer - 1)}
            Size={new UDim2(1, -2, 0, footer)}
            BackgroundTransparency={1}
          >
            <Region name="Contents" s={menu.footer}>
              {menu.footerContent?.()}
            </Region>
          </frame>
        )}
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
  return (
    <>
      {layer}
      {popup}
    </>
  );
}
