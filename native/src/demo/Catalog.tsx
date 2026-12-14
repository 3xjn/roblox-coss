import React from "@rbxts/react";
import * as C from "../components";
import { Copy, Row, Stack } from "../components/Parts";
import { Context, fill } from "../components/shared";

export const groups = [
  "Controls",
  "Forms",
  "Pickers",
  "Overlays",
  "Display",
  "Actions",
  "Data",
];
const options = ["Design", "Engineering", "Research"];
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
const paths = ["Studio", "Projects", "Atlas"];
type Example = [string, React.ReactElement];
type Report = (title: string, description?: string) => void;

function Signup({ report }: { report: Report }) {
  const [name, set] = React.useState("");
  const [status, feedback] = React.useState("");
  return (
    <C.Form
      submitLabel="Join team"
      onSubmit={() => {
        if (name.gsub("%s", "")[0] === "") {
          feedback("Enter a name to continue.");
          return;
        }
        feedback("Team invitation sent.");
        report("Invitation sent", name);
      }}
    >
      <C.Input value={name} placeholder="Your name" onValueChange={set} />
      {status !== "" && <Copy key="Status" order={2} text={status} />}
    </C.Form>
  );
}
function LinkedLabel() {
  const [on, set] = React.useState(false);
  return (
    <Row>
      <C.Checkbox key="Check" checked={on} onCheckedChange={set} />
      <C.Label
        width={new UDim(1, -28)}
        order={1}
        text="Product updates"
        onClick={() => set(!on)}
      />
    </Row>
  );
}
function Trails() {
  const [depth, go] = React.useState(3);
  return (
    <Stack>
      <C.Breadcrumb
        items={paths.filter((_, i) => i < depth)}
        onNavigate={(i) => go(i + 1)}
      />
      {depth < 3 && (
        <C.Button
          order={1}
          text="Open Atlas"
          variant="outline"
          onClick={() => go(3)}
        />
      )}
    </Stack>
  );
}
function Usage() {
  const [v, set] = React.useState(65);
  return (
    <Stack>
      <Copy text={`${v} GB of 100 GB`} />
      <C.Meter order={1} value={v} />
      <C.Slider order={2} value={v} onValueChange={set} />
    </Stack>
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
          ["Label", <LinkedLabel />],
          [
            "Field",
            <C.Field label="Email" hint="Used for account recovery.">
              <C.Input placeholder="you@example.com" />
            </C.Field>,
          ],
          [
            "Fieldset",
            <C.Fieldset legend="Profile">
              <C.Input placeholder="Display name" />
              <C.Input order={1} placeholder="Location" />
            </C.Fieldset>,
          ],
          ["Form", <Signup report={report} />],
        ],
        [
          [
            "CheckboxGroup",
            <C.CheckboxGroup items={options} initial={["Design"]} />,
          ],
          [
            "RadioGroup",
            <C.RadioGroup items={["Everyone", "Team only", "Private"]} />,
          ],
          [
            "InputGroup",
            <C.InputGroup prefix="https://" placeholder="example.com" />,
          ],
          ["NumberField", <C.NumberField defaultValue={3} min={1} max={10} />],
          [
            "OtpField",
            <C.OtpField onComplete={() => report("Six digits entered")} />,
          ],
        ],
      ];
    case "Pickers":
      return [
        [
          ["Select", <C.Select items={options} placeholder="Choose a team" />],
          [
            "Combobox",
            <C.Combobox items={places} placeholder="Choose a city" />,
          ],
          [
            "Autocomplete",
            <C.Autocomplete items={places} placeholder="Type a city" />,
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
          ["Command", <C.Command actions={actions} label="Find a command" />],
          [
            "Calendar",
            <C.Calendar
              onChange={(d) =>
                report(
                  "Date selected",
                  d.FormatUniversalTime("D MMMM YYYY", "en-us"),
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
              label="Open dialog"
              title="Share Atlas"
              description="Everyone on your team can view this project."
              confirm={action("Share")}
            />,
          ],
          [
            "AlertDialog",
            <C.AlertDialog
              label="Delete project"
              title="Delete this project?"
              description="This is a preview. Your project will stay intact."
              confirm={action("Delete")}
            />,
          ],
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
              label="Open sheet"
              title="Project details"
              description="Atlas · Design workspace · 4 members"
            />,
          ],
        ],
        [
          ["Menu", <C.Menu label="Project actions" actions={actions} />],
          [
            "ContextMenu",
            <C.ContextMenu label="Right-click for actions" actions={actions} />,
          ],
          [
            "Popover",
            <C.Popover label="Set a reminder">
              <Copy text="Remind me tomorrow" />
              <C.Switch order={1} />
            </C.Popover>,
          ],
          [
            "PreviewCard",
            <C.PreviewCard label="Hover to preview Avery">
              <C.Avatar initials="AK" />
              <Copy order={1} text="Avery Kim · Product designer" />
            </C.PreviewCard>,
          ],
          [
            "Tooltip",
            <C.Tooltip
              label="Hover for shortcut"
              text="Open command menu  ·  Ctrl K"
            />,
          ],
        ],
      ];
    case "Display":
      return [
        [
          [
            "Alert",
            <C.Alert
              title="All caught up"
              description="Your changes are up to date."
            />,
          ],
          [
            "Avatar",
            <Row>
              {names.map((name, i) => (
                <C.Avatar
                  key={name}
                  order={i}
                  initials={name.sub(1, 2).upper()}
                />
              ))}
            </Row>,
          ],
          [
            "Card",
            <C.Card
              title="Design review"
              description="Friday at 10 AM · Studio 4"
            >
              <C.Button
                text="Join review"
                onClick={() => report("Joining review")}
              />
            </C.Card>,
          ],
          [
            "Frame",
            <C.Frame>
              <Copy text="Workspace" />
              <C.Separator order={1} />
              <Copy order={2} text="Atlas · 4 collaborators" muted />
            </C.Frame>,
          ],
        ],
        [
          [
            "Empty",
            <C.Empty
              title="No drafts"
              description="New drafts will appear here."
            />,
          ],
          [
            "Kbd",
            <Row>
              <C.Kbd text="Ctrl" />
              <C.Kbd order={1} text="K" />
            </Row>,
          ],
          ["Meter", <Usage />],
          [
            "Skeleton",
            <Stack>
              <C.Skeleton width={new UDim(0.8, 0)} />
              <C.Skeleton order={1} width={new UDim(0.55, 0)} />
            </Stack>,
          ],
          [
            "Spinner",
            <Row>
              <C.Spinner key="Wheel" />
              <Copy order={1} text="Syncing files" muted />
            </Row>,
          ],
        ],
      ];
    case "Actions":
      return [
        [
          [
            "Group",
            <C.Group>
              {["Copy", "Paste", "Undo"].map((v, i) => (
                <C.Button
                  text={v}
                  key={v}
                  order={i}
                  variant="outline"
                  onClick={action(v).run}
                />
              ))}
            </C.Group>,
          ],
          ["Toggle", <C.Toggle text="Bold" />],
          [
            "ToggleGroup",
            <C.ToggleGroup
              items={["Bold", "Italic", "Underline"]}
              initial={["Italic"]}
            />,
          ],
        ],
        [
          [
            "SegmentedControl",
            <C.SegmentedControl
              items={["Day", "Week", "Month"]}
              defaultValue="Week"
            />,
          ],
          ["Toolbar", <C.Toolbar actions={actions} />],
          [
            "Collapsible",
            <C.Collapsible title="Show details">
              <Copy text="Last edited by Avery Kim" muted />
            </C.Collapsible>,
          ],
        ],
      ];
    case "Data":
      return [
        [
          ["Breadcrumb", <Trails />],
          ["Pagination", <C.Pagination pages={12} />],
          ["Sidebar", <C.Sidebar items={["Projects", "Inbox", "Settings"]} />],
        ],
        [
          [
            "Table",
            <C.Table
              columns={["Name", "Team", "Role"]}
              rows={[
                ["Kai", "Studio", "Owner"],
                ["Avery", "Design", "Editor"],
                ["Mia", "Research", "Viewer"],
              ]}
            />,
          ],
          [
            "ScrollArea",
            <C.ScrollArea>
              {places.map((place, i) => (
                <Copy order={i} key={place} text={place} />
              ))}
            </C.ScrollArea>,
          ],
        ],
      ];
    default:
      return [[], []];
  }
}
export function Catalog({
  page,
  small,
  report,
}: {
  page: string;
  small: boolean;
  report: Report;
}) {
  const t = React.useContext(Context);
  const width = small ? fill : new UDim(0.5, -20);
  const columns = examples(page, report);
  return (
    <scrollingframe
      key={page}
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
        Padding={new UDim(0, 32)}
        SortOrder={Enum.SortOrder.LayoutOrder}
      />
      {columns.map((column, i) => (
        <Stack key={tostring(i)} gap={26} order={i} width={width}>
          {column.map(([name, component], j) => (
            <Stack key={name} gap={10} order={j}>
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
  );
}
