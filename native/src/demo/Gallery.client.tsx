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
import { Context, full } from "../components/shared";
import { Box } from "../components/ui";
import { Card as Notifications } from "./Notifications";
import { Catalog, groups } from "./Catalog";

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
  const [page, navigate] = React.useState("Controls");
  const [small, resize] = React.useState(false);
  const width = small ? new UDim(1, 0) : new UDim(0.5, -20);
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
      {page !== "Controls" && (
        <Catalog
          key={page}
          page={page}
          small={small}
          report={(title, description) =>
            notifications.push({ title, description })
          }
        />
      )}
      <scrollingframe
        Visible={page === "Controls"}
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
        <uisizeconstraint MaxSize={new Vector2(1080, 10000)} />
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
          <Badge text="Coss UI" />
          <Caption order={1} text="Checkbox" />
          <Checkbox key="Checkbox" order={2} />
          <Caption order={3} text="Switch" />
          <Switch key="Switch" order={4} />
          <Caption order={5} text="Slider" />
          <Slider key="Slider" order={6} defaultValue={50} />
          <Caption order={7} text="Progress" />
          <Progress order={8} value={68} />
          <Caption order={9} text="Input" />
          <Input key="Input" order={10} placeholder="Enter your name" />
          <Caption order={11} text="Textarea" />
          <Textarea
            key="Textarea"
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
          <Tabs key="Tabs" order={2} items={tabs} />
          <Separator order={3} />
          <Caption order={4} text="Accordion" />
          <Accordion key="Accordion" order={5} items={questions} />
          <Button
            key="Notify"
            order={6}
            text="Show toast"
            onClick={() =>
              notifications.push({
                title: "Changes saved",
                description: "Your preferences have been updated.",
              })
            }
          />
          <Button
            key="Theme"
            order={7}
            text="Switch theme"
            variant="outline"
            onClick={toggle}
          />
          <Box key="Inline" order={8} className="w-full h-80">
            <Notifications />
          </Box>
        </frame>
      </scrollingframe>
      <ToastStack key="Toasts" manager={notifications} />
    </frame>
  );
}
function App() {
  const [dark, setDark] = React.useState(true);
  return (
    <Provider dark={dark}>
      <Gallery toggle={() => setDark(!dark)} />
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
