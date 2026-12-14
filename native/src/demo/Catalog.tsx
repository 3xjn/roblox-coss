import React from "@rbxts/react";
import * as C from "../components";
import { Copy, Row, Stack } from "../components/Parts";
import { Context, fill, useTextWidth } from "../components/shared";
import { FormResult } from "../components/Selection";
import { registryExamples } from "../components/generated/examples";
import {
  Toggle1 as Toggle,
  ToggleGroup1 as ToggleGroup,
  groupExamples,
  CheckboxGroup1 as CheckboxGroup,
  checkExamples,
  sliderExamples,
  Meter1 as Meter,
  gaugeExamples,
  RadioGroup1 as RadioGroup,
  radioExamples,
  accordionExamples,
  binaryExamples,
  fieldExamples,
  tabExamples,
} from "../components/generated/selections";

export const groups = [
  "Controls",
  "Forms",
  "Pickers",
  "Overlays",
  "Display",
  "Actions",
  "Data",
  "Examples",
];
const compiled: Record<string, typeof tabExamples | undefined> = {
  Radios: radioExamples,
  Checks: checkExamples,
  Sliders: sliderExamples,
  Meters: gaugeExamples,
  Tabs: tabExamples,
  Fields: fieldExamples,
  Accordion: accordionExamples,
  Toggles: [...binaryExamples, ...groupExamples],
};
const exampleSections = [
  "Buttons & badges",
  "Tabs",
  "Fields",
  "Accordion",
  "Toggles",
  "Radios",
  "Checks",
  "Sliders",
  "Meters",
];
const options = ["Next.js", "Vite", "Astro"];
const places = [
  "Amsterdam",
  "Berlin",
  "Copenhagen",
  "Dublin",
  "London",
  "Lisbon",
  "Montreal",
  "Paris",
  "Tokyo",
];
const names = ["Avery", "Kai", "Mia", "Roman"];
const paths = ["Home", "…", "Components", "Breadcrumb"];
type Example = [string, React.ReactElement];
type Report = (title: string, description?: string) => void;

function Signup({ report }: { report: Report }) {
  const [name, set] = React.useState("");
  const [status, feedback] = React.useState("");
  return (
    <C.Form
      submitLabel="Submit"
      onSubmit={() => {
        if (name.gsub("%s", "")[0] === "") {
          feedback("Enter an email to continue.");
          return;
        }
        feedback("Team invitation sent.");
        report("Invitation sent", name);
      }}
    >
      <C.Field label="Email">
        <C.Input
          value={name}
          placeholder="you@example.com"
          onValueChange={set}
        />
      </C.Field>
      {status !== "" && <Copy key="Status" order={2} text={status} />}
    </C.Form>
  );
}
function Trails() {
  const [depth, go] = React.useState(paths.size());
  return (
    <Stack>
      <C.Breadcrumb
        items={paths.filter((_, i) => i < depth)}
        onNavigate={(i) => go(i + 1)}
      />
      {depth < paths.size() && (
        <C.Button
          order={1}
          text="Open Breadcrumb"
          variant="outline"
          onClick={() => go(paths.size())}
        />
      )}
    </Stack>
  );
}
function Status({ value }: { value: string }) {
  const t = React.useContext(Context);
  const color =
    value === "Paid"
      ? Color3.fromRGB(0, 197, 142)
      : value === "Pending"
        ? Color3.fromRGB(254, 168, 0)
        : value === "Failed"
          ? Color3.fromRGB(242, 44, 54)
          : t.placeholder.label.TextColor3;
  return (
    <textlabel
      {...t.inputControl.surface}
      {...t.commandGroupLabel.label}
      TextColor3={t.input.label.TextColor3}
      Position={UDim2.fromOffset(0, 10)}
      Size={UDim2.fromOffset(0, 18)}
      AutomaticSize={Enum.AutomaticSize.X}
      Text={value}
    >
      <uicorner CornerRadius={new UDim(0, 6)} />
      <uistroke
        {...t.inputControl.stroke}
        ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
      />
      <uipadding PaddingLeft={new UDim(0, 13)} PaddingRight={new UDim(0, 5)} />
      <frame
        Size={UDim2.fromOffset(6, 6)}
        Position={UDim2.fromOffset(-10, 6)}
        BorderSizePixel={0}
        BackgroundColor3={color}
      >
        <uicorner />
      </frame>
    </textlabel>
  );
}
function EditorToolbar({ report }: { report: Report }) {
  const [align, set] = React.useState(0);
  const t = React.useContext(Context);
  return (
    <C.Toolbar>
      {[0, 1, 2].map((i) => (
        <textbutton
          key={tostring(i)}
          Text=""
          LayoutOrder={i}
          Size={UDim2.fromOffset(32, 32)}
          {...(align === i ? t.kbd : t.ghostButton).surface}
          Event={{ Activated: () => set(i) }}
        >
          <uicorner />
          {[0, 1, 2].map((j) => (
            <frame
              key={tostring(j)}
              Size={UDim2.fromOffset(j === 1 ? 8 : 13, 1)}
              BackgroundColor3={t.input.label.TextColor3}
              BorderSizePixel={0}
              Position={UDim2.fromOffset(9 + (j === 1 ? i * 2 : 0), 11 + j * 5)}
            />
          ))}
        </textbutton>
      ))}
      <frame
        LayoutOrder={3}
        Size={UDim2.fromOffset(1, 20)}
        {...t.separator.surface}
      />
      <C.Toggle order={4} text="$" square />
      <C.Toggle order={5} text="%" square />
      <frame
        LayoutOrder={6}
        Size={UDim2.fromOffset(1, 20)}
        {...t.separator.surface}
      />
      <frame
        LayoutOrder={7}
        BackgroundTransparency={1}
        Size={new UDim2(1, -276, 1, 0)}
      >
        <C.Select
          items={["Helvetica", "Arial", "Georgia"]}
          defaultValue="Helvetica"
        />
      </frame>
      <C.Button
        order={8}
        width={new UDim(0, 58)}
        text="Save"
        onClick={() => report("Formatting saved")}
      />
    </C.Toolbar>
  );
}
function examples(page: string, report: Report): Example[][] {
  const action = (label: string) => ({
    label,
    run: () => report(label, "Action selected"),
  });
  const actions = ["Duplicate", "Move", "Archive"].map(action);
  switch (page) {
    case "Forms":
      return [
        [
          [
            "Label",
            <Stack>
              <C.Label text="Email" />
              <C.Input order={1} placeholder="you@example.com" />
            </Stack>,
          ],
          [
            "Field",
            <C.Field label="Name" hint="Visible on your profile">
              <C.Input placeholder="Enter your name" />
            </C.Field>,
          ],
          [
            "Fieldset",
            <C.Fieldset legend="Billing Details">
              <C.Field
                label="Company"
                hint="The name that will appear on invoices."
              >
                <C.Input placeholder="Enter company name" />
              </C.Field>
              <C.Field
                order={1}
                label="Tax ID"
                hint="Your business tax identification number."
              >
                <C.Input placeholder="Enter tax identification number" />
              </C.Field>
            </C.Fieldset>,
          ],
          ["Form", <Signup report={report} />],
        ],
        [
          ["CheckboxGroup", <CheckboxGroup />],
          ["RadioGroup", <RadioGroup />],
          ["InputGroup", <C.InputGroup placeholder="Search" />],
          ["NumberField", <C.NumberField defaultValue={0} min={-100} />],
          [
            "OtpField",
            <C.OtpField onComplete={() => report("Six digits entered")} />,
          ],
        ],
      ];
    case "Pickers":
      return [
        [
          ["Select", <C.Select items={options} defaultValue="Next.js" />],
          [
            "Combobox",
            <C.Combobox items={places} placeholder="Select a item..." />,
          ],
          [
            "Autocomplete",
            <C.Autocomplete items={places} placeholder="Search items..." />,
          ],
          [
            "Composer",
            <C.Composer
              mentions={names}
              onSend={(message) => report("Note added", message)}
            />,
          ],
        ],
        [
          [
            "Command",
            <C.Command
              label="Open Command Palette"
              placeholder="Search for apps and commands..."
              hotkey={Enum.KeyCode.J}
              footer
              actions={[
                ["Linear", "⌘L"],
                ["Figma", "⌘F"],
                ["Slack", "⌘S"],
                ["YouTube", "⌘Y"],
                ["Raycast", "⌘R"],
                ["Clipboard History", "⌘⇧C"],
                ["Import Extension", "⌘I"],
                ["Create Snippet", "⌘N"],
                ["System Preferences", "⌘,"],
                ["Window Management", "⌘⇧W"],
              ].map(([label, shortcut], i) => ({
                ...action(label),
                shortcut,
                group: i < 5 ? "Suggestions" : "Commands",
              }))}
            />,
          ],
          [
            "Calendar",
            <C.Calendar
              onChange={(d) =>
                report(
                  "Date selected",
                  d.FormatLocalTime("D MMMM YYYY", "en-us"),
                )
              }
            />,
          ],
        ],
      ];
    case "Overlays":
      return [
        [
          [
            "Dialog",
            <C.Dialog
              label="Open Dialog"
              title="Share Atlas"
              description="Everyone on your team can view this project."
              confirm={action("Share")}
            />,
          ],
          ["AlertDialog", <C.AlertDialog />],
          ["AlertDialog · Bare", <C.AlertDialog variant="bare" />],
          [
            "Drawer",
            <C.Drawer
              label="Open drawer"
              title="Export project"
              description="Include the latest changes in the export."
              confirm={action("Export")}
            />,
          ],
          [
            "Sheet",
            <C.Sheet
              label="Open Sheet"
              title="Project details"
              description="Atlas · Design workspace · 4 members"
            />,
          ],
        ],
        [
          ["Menu", <C.Menu label="Open menu" actions={actions} />],
          [
            "ContextMenu",
            <C.ContextMenu label="Right click here" actions={actions} />,
          ],
          [
            "Popover",
            <C.Popover label="Open Popover">
              <Copy text="Remind me tomorrow" />
              <C.Switch order={1} />
            </C.Popover>,
          ],
          ["PreviewCard", <C.PreviewCard />],
          [
            "Tooltip",
            <C.Tooltip label="Hover me" text="Open command menu  ·  Ctrl K" />,
          ],
        ],
      ];
    case "Display":
      return [
        [
          [
            "Alert",
            <C.Alert
              title="Heads up!"
              description="Describe what can be done about it here."
            />,
          ],
          ["Avatar", <C.Avatar initials="AV" />],
          [
            "Card",
            <C.Card
              title="Create project"
              description="Deploy your new project in one-click."
            >
              <C.Field label="Name">
                <C.Input placeholder="Name of your project" />
              </C.Field>
              <C.Field order={1} label="Framework">
                <C.Select items={options} defaultValue="Next.js" />
              </C.Field>
              <C.Button
                order={2}
                width={fill}
                text="Deploy"
                onClick={() => report("Deploy selected")}
              />
              <Copy
                order={3}
                text="This will take a few seconds to complete."
                small
                muted
                wrap
              />
            </C.Card>,
          ],
          [
            "Frame",
            <C.Frame
              header="Section header"
              description="Brief description about the section"
              footer="Footer"
            >
              <Copy text="Section title" />
              <Copy order={1} text="Section description" muted />
            </C.Frame>,
          ],
        ],
        [
          [
            "Empty",
            <C.Empty
              title="No upcoming meetings"
              description="Create a meeting to get started."
            >
              <Row>
                <C.Button
                  text="Create meeting"
                  onClick={action("Create meeting").run}
                />
                <C.Button
                  text="View docs"
                  order={1}
                  variant="outline"
                  onClick={action("View docs").run}
                />
              </Row>
            </C.Empty>,
          ],
          [
            "Kbd",
            <Stack gap={10}>
              <Copy text="Single keys:" muted />
              <Row order={1} height={20}>
                {["K", "⌘", "Ctrl", "⇧"].map((v, i) => (
                  <C.Kbd text={v} order={i} key={v} />
                ))}
              </Row>
              <Copy order={2} text="Key combinations:" muted />
              <Row gap={4} order={3} height={20}>
                {["⌘", "K", "⌘", "Shift", "P", "Ctrl", "Alt", "Delete"].map(
                  (v, i) => (
                    <C.Kbd text={v} order={i} key={tostring(i)} />
                  ),
                )}
              </Row>
            </Stack>,
          ],
          ["Meter", <Meter />],
          [
            "Skeleton",
            <Stack gap={24}>
              {[0, 1, 2].map((i) => (
                <Row key={tostring(i)} height={40} order={i} gap={16}>
                  <C.Skeleton round width={new UDim(0, 40)} height={40} />
                  <Stack order={1} width={new UDim(1, -140)} gap={4}>
                    <C.Skeleton height={16} />
                    <Row height={16} gap={4} order={1}>
                      <C.Skeleton width={new UDim(0.5, -2)} />
                      <C.Skeleton width={new UDim(0.5, -2)} order={1} />
                    </Row>
                  </Stack>
                  <C.Skeleton order={2} width={new UDim(0, 68)} height={24} />
                </Row>
              ))}
            </Stack>,
          ],
          ["Spinner", <C.Spinner key="Wheel" size={24} />],
        ],
      ];
    case "Actions":
      return [
        [
          [
            "Group",
            <C.Group bordered>
              {["Files", "Media", "…"].map((v, i) => (
                <C.Button
                  text={v}
                  key={v}
                  order={i}
                  variant="ghost"
                  width={new UDim(0, [74, 86, 32][i])}
                  onClick={action(v).run}
                />
              ))}
            </C.Group>,
          ],
          ["Toggle", <Toggle />],
          ["ToggleGroup", <ToggleGroup />],
        ],
        [
          [
            "SegmentedControl",
            <C.SegmentedControl
              items={["Monthly", "Yearly"]}
              defaultValue="Monthly"
            />,
          ],
          ["Toolbar", <EditorToolbar report={report} />],
          [
            "Collapsible",
            <C.Collapsible title="Show recovery keys">
              <Copy text="Last edited by Avery Kim" muted />
            </C.Collapsible>,
          ],
        ],
      ];
    case "Data":
      return [
        [
          ["Breadcrumb", <Trails />],
          ["Pagination", <C.Pagination pages={12} defaultValue={2} />],
          ["Sidebar", <C.Sidebar items={["Projects", "Inbox", "Settings"]} />],
        ],
        [
          [
            "Table",
            <C.Table
              caption="A list of current projects."
              summary={["Total Budget", "$39,550"]}
              fractions={[0.353, 0.2, 0.276, 0.171]}
              renderCell={(value, i) =>
                i === 1 ? <Status value={value} /> : undefined
              }
              columns={["Project", "Status", "Team", "Budget"]}
              rows={[
                ["Website Redesign", "Paid", "Frontend Team", "$12,500"],
                ["Mobile App", "Unpaid", "Mobile Team", "$8,750"],
                ["API Integration", "Pending", "Backend Team", "$5,200"],
                ["Database Migration", "Paid", "DevOps Team", "$3,800"],
                ["User Dashboard", "Paid", "UX Team", "$7,200"],
                ["Security Audit", "Failed", "Security Team", "$2,100"],
              ]}
            />,
          ],
          [
            "ScrollArea",
            <C.ScrollArea height={256}>
              <Copy text="Tags" />
              {new Array<number>(30, 0).map((_, i) => (
                <Copy
                  order={i + 1}
                  key={tostring(i)}
                  text={"v1.0.0-alpha." + i}
                />
              ))}
            </C.ScrollArea>,
          ],
        ],
      ];
    default:
      return [[], []];
  }
}
// Each segment receives equal width. Switch to a picker when the longest
// compiled section label would overflow, independently of the column layout.
function ExampleNav({
  value,
  onChange,
}: {
  value: string;
  onChange: (name: string) => void;
}) {
  const t = React.useContext(Context);
  const longest = useTextWidth(exampleSections.join("\n"), t.tabsTab);
  const required =
    longest !== undefined
      ? (longest + t.tabsList.gap) * exampleSections.size() + 2 * t.tabsList.x
      : undefined;
  const [available, setAvailable] = React.useState(0);
  const ref = React.useRef<Frame>();
  React.useLayoutEffect(() => {
    setAvailable(ref.current!.AbsoluteSize.X);
  }, []);
  const Nav =
    required !== undefined && available >= required
      ? C.SegmentedControl
      : C.Select;
  return (
    <frame
      ref={ref}
      key="ExampleNav"
      BackgroundTransparency={1}
      Position={new UDim2(0.5, 0, 0, 122)}
      AnchorPoint={new Vector2(0.5, 0)}
      Size={new UDim2(1, -48, 0, 40)}
      Change={{ AbsoluteSize: (n) => setAvailable(n.AbsoluteSize.X) }}
    >
      <uisizeconstraint
        MaxSize={new Vector2(math.max(740, required ?? 740), 40)}
      />
      <Nav
        key="Sections"
        value={value}
        items={exampleSections}
        onValueChange={onChange}
      />
    </frame>
  );
}
export function Catalog({
  visible,
  page,
  small,
  report,
}: {
  visible: React.Binding<boolean>;
  page: string;
  small: boolean;
  report: Report;
}) {
  const t = React.useContext(Context);
  const width = small ? fill : new UDim(0.5, -16);
  const columns = examples(page, report);
  const [section, change] = React.useState("Buttons & badges");
  const scroll = React.useRef<ScrollingFrame>();
  if (page === "Examples") {
    const demos = compiled[section];
    if (demos) {
      demos.forEach(([name, Demo], i) =>
        columns[i % 2].push([
          name,
          <FormResult.Provider value={report}>
            <Demo />
          </FormResult.Provider>,
        ]),
      );
    } else {
      for (const row of registryExamples(t.particles)) {
        columns[row[0].sub(1, 7) === "p-badge" ? 0 : 1].push(row);
      }
    }
  }
  const limits: Record<string, number> = {
    Label: 256,
    Field: 256,
    Fieldset: 256,
    Form: 256,
    CheckboxGroup: 150,
    RadioGroup: 150,
    InputGroup: 256,
    NumberField: 256,
    OtpField: 232,
    Select: 256,
    Autocomplete: 256,
    Combobox: 256,
    Calendar: 252,
    Card: 320,
    Meter: 256,
    ScrollArea: 256,
    SegmentedControl: 142,
    Empty: 288,
    ContextMenu: 384,
    Skeleton: 368,
    Toolbar: 429,
    Group: 192,
    Pagination: 322,
    Collapsible: 156,
    Breadcrumb: 332,
    Kbd: 254,
  };
  const top = page === "Examples" ? 182 : 132;
  return (
    <>
      {page === "Examples" && (
        <ExampleNav
          value={section}
          onChange={(value) => {
            if (scroll.current) scroll.current.CanvasPosition = Vector2.zero;
            change(value);
          }}
        />
      )}
      <scrollingframe
        ref={scroll}
        key={page}
        Visible={visible}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={new UDim2(0.5, 0, 0, top)}
        AnchorPoint={new Vector2(0.5, 0)}
        Size={new UDim2(1, -48, 1, -top - 20)}
        ScrollBarThickness={4}
        CanvasSize={new UDim2()}
        AutomaticCanvasSize={Enum.AutomaticSize.Y}
      >
        <uisizeconstraint
          MaxSize={
            new Vector2(
              page === "Display" || page === "Data"
                ? 1404
                : page === "Pickers"
                  ? 1184
                  : 1080,
              10000,
            )
          }
        />
        <uilistlayout
          FillDirection={
            small ? Enum.FillDirection.Vertical : Enum.FillDirection.Horizontal
          }
          Padding={new UDim(0, 32)}
          SortOrder={Enum.SortOrder.LayoutOrder}
        />
        {columns.map((column, i) => (
          <Stack key={tostring(i)} gap={26} order={i} width={width}>
            {column.map(([name, component], j) => (
              <Stack key={name} gap={10} order={j}>
                {limits[name] !== undefined && (
                  <uisizeconstraint
                    MaxSize={new Vector2(limits[name], 10000)}
                  />
                )}
                <textlabel
                  key="Title"
                  {...t.accordionTrigger.label}
                  Text={name}
                  LayoutOrder={-1}
                  BackgroundTransparency={1}
                  TextXAlignment={Enum.TextXAlignment.Left}
                  Size={new UDim2(1, 0, 0, 20)}
                />
                {component}
              </Stack>
            ))}
          </Stack>
        ))}
      </scrollingframe>
    </>
  );
}
