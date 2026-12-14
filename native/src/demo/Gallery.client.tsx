import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import {
  Provider,
  Slider,
  Switch,
  Checkbox,
  Input,
  Textarea,
  Button,
  Badge,
  Separator,
  Progress,
  Tabs,
  Accordion,
  ToastStack,
  useToasts,
  SegmentedControl,
  Select,
} from "../components";
import { Context, full, PageActive } from "../components/shared";
import { Catalog, groups } from "./Catalog";
import { Copy, Stack, Row } from "../components/Parts";

const tabs = [
  { value: "one", label: "Tab 1", content: "Tab 1 content" },
  { value: "two", label: "Tab 2", content: "Tab 2 content" },
  { value: "three", label: "Tab 3", content: "Tab 3 content" },
];
const questions = [
  {
    value: "about",
    label: "What is Base UI?",
    content:
      "A collection of unstyled components for building accessible user interfaces.",
  },
  {
    value: "start",
    label: "How do I get started?",
    content: "Choose a component and try it in this gallery.",
  },
  {
    value: "license",
    label: "Can I use it for my project?",
    content: "Of course! Base UI is free and open source.",
  },
];
function Caption({ text, order }: { text: string; order: number }) {
  const t = React.useContext(Context);
  return (
    <textlabel
      {...t.tabsTab.label}
      Text={text}
      TextXAlignment={Enum.TextXAlignment.Left}
      BackgroundTransparency={1}
      LayoutOrder={order}
      Size={new UDim2(1, 0, 0, t.tabsTab.line)}
    />
  );
}
function Gallery({ toggle }: { toggle: () => void }) {
  const t = React.useContext(Context);
  const notifications = useToasts();
  const [page, setPage] = React.useState("Controls");
  const [current, show] = React.useBinding("Controls");
  const navigate = (destination: string) => {
    show(destination);
    setPage(destination);
  };
  const { push } = notifications;

  const [small, resize] = React.useState(false);
  // Keep the element trees stable when only navigation or the toast queue changes.
  const pages = React.useMemo(
    () =>
      groups
        .filter((name) => name !== "Controls")
        .map((name) => ({
          name,
          element: (
            <Catalog
              key={name}
              page={name}
              visible={current.map((value) => value === name)}
              small={small}
              report={(title, description) => push({ title, description })}
            />
          ),
        })),
    [small, current, push],
  );
  const controls = React.useMemo(() => {
    const width = small ? new UDim(1, 0) : new UDim(0.5, -20);
    return (
      <scrollingframe
        Visible={current.map((value) => value === "Controls")}
        key="Scroll"
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={new UDim2(0.5, 0, 0, 132)}
        AnchorPoint={new Vector2(0.5, 0)}
        Size={new UDim2(1, -48, 1, -152)}
        ScrollBarThickness={4}
        CanvasSize={new UDim2()}
        AutomaticCanvasSize={Enum.AutomaticSize.Y}
      >
        <uisizeconstraint MaxSize={new Vector2(1138, 10000)} />
        <uilistlayout
          FillDirection={
            small ? Enum.FillDirection.Vertical : Enum.FillDirection.Horizontal
          }
          Padding={new UDim(0, 40)}
          SortOrder={Enum.SortOrder.LayoutOrder}
        />
        <frame
          key="Fields"
          BackgroundTransparency={1}
          Size={new UDim2(width, new UDim())}
          AutomaticSize={Enum.AutomaticSize.Y}
        >
          <uilistlayout
            SortOrder={Enum.SortOrder.LayoutOrder}
            Padding={new UDim(0, 14)}
          />
          <Stack key="Separator" width={new UDim(0, 288)} order={13} gap={16}>
            <Stack gap={4}>
              <Copy text="coss ui" />
              <Copy
                order={1}
                text="Unstyled, accessible primitives for fast product UI and design systems."
                muted
                wrap
              />
            </Stack>
            <Separator order={1} />
            <Row order={2} height={20} gap={16}>
              {["Blog", "Docs", "Source", "Releases"].map((v, i) => (
                <textlabel
                  key={v}
                  Text={v}
                  {...t.accordionTrigger.label}
                  LayoutOrder={i}
                  BackgroundTransparency={1}
                  Size={UDim2.fromOffset(0, 20)}
                  AutomaticSize={Enum.AutomaticSize.X}
                />
              ))}
            </Row>
          </Stack>
          <Badge key="Badge" text="Badge" />
          <Caption order={1} text="Checkbox" />
          <Checkbox
            label="Accept terms and conditions"
            key="Checkbox"
            order={2}
          />
          <Caption order={3} text="Switch" />
          <Switch label="Marketing emails" key="Switch" order={4} />
          <Caption order={5} text="Slider" />
          <Slider
            key="Slider"
            order={6}
            width={new UDim(0, 256)}
            defaultValue={50}
          />
          <Caption order={7} text="Progress" />
          <Progress
            key="Progress"
            width={new UDim(0, 256)}
            order={8}
            value={20}
          />
          <Caption order={9} text="Input" />
          <Input
            key="Input"
            order={10}
            width={new UDim(0, 256)}
            placeholder="Enter text"
          />
          <Caption order={11} text="Textarea" />
          <Textarea
            key="Textarea"
            width={new UDim(0, 256)}
            order={12}
            placeholder="Type your message here"
          />
        </frame>
        <frame
          key="Panels"
          LayoutOrder={1}
          BackgroundTransparency={1}
          Size={new UDim2(width, new UDim())}
          AutomaticSize={Enum.AutomaticSize.Y}
        >
          <uilistlayout
            SortOrder={Enum.SortOrder.LayoutOrder}
            Padding={new UDim(0, 14)}
          />
          <Caption order={1} text="Tabs" />
          <Tabs key="Tabs" width={new UDim(0, 171)} order={2} items={tabs} />
          <Separator order={3} />
          <Caption order={4} text="Accordion" />
          <Accordion
            key="Accordion"
            defaultValue="license"
            order={5}
            items={questions}
          />
          <Button
            key="Notify"
            order={6}
            text="Default Toast"
            variant="outline"
            onClick={() =>
              push({
                title: "Changes saved",
                description: "Your preferences have been updated.",
              })
            }
          />
          <Button
            key="Button"
            text="Button"
            order={8}
            onClick={() => push({ title: "Button clicked" })}
          />
          <Button
            key="Theme"
            order={7}
            text="Switch theme"
            variant="outline"
            onClick={toggle}
          />
        </frame>
      </scrollingframe>
    );
  }, [small, t, current, push, toggle]);
  return (
    <frame
      key="Gallery"
      Size={full}
      {...t.body.surface}
      Change={{ AbsoluteSize: (n) => resize(n.AbsoluteSize.X < 820) }}
    >
      <frame
        key="Navigation"
        BackgroundTransparency={1}
        Position={new UDim2(0.5, 0, 0, 66)}
        AnchorPoint={new Vector2(0.5, 0)}
        Size={new UDim2(1, -48, 0, 40)}
        ZIndex={4}
      >
        <uisizeconstraint MaxSize={new Vector2(1080, 40)} />
        {small ? (
          <Select
            key="Sections"
            items={groups}
            value={page}
            onValueChange={navigate}
          />
        ) : (
          <SegmentedControl
            key="Sections"
            items={groups}
            value={page}
            onValueChange={navigate}
          />
        )}
      </frame>
      {pages.map(({ name, element }) => (
        <PageActive.Provider key={name} value={page === name}>
          {element}
        </PageActive.Provider>
      ))}
      {controls}
      <ToastStack key="Toasts" manager={notifications} />
    </frame>
  );
}
function App() {
  const [dark, setDark] = React.useState(true);
  const toggle = React.useCallback(() => setDark((d) => !d), []);
  return (
    <Provider dark={dark}>
      <Gallery toggle={toggle} />
    </Provider>
  );
}
const gui = new Instance("ScreenGui");
gui.Name = "NativeCoss";
gui.ResetOnSpawn = false;
gui.ScreenInsets = Enum.ScreenInsets.None;
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
gui.Parent = game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui");
createRoot(gui).render(<App />);
