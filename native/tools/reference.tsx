// Browser-only inputs. All classes and tokens come from the upstream components.
import * as Side from "ui/sidebar";
import { Fragment } from "react";
import { createRoot } from "react-dom/client";
import { Switch } from "ui/switch";
import { Checkbox } from "ui/checkbox";
import { Slider } from "ui/slider";
import { Tabs, TabsTab, TabsList, TabsPanel } from "ui/tabs";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionPanel,
} from "ui/accordion";
import { ToastProvider, toastManager } from "ui/toast";
import { Button } from "ui/button";
import { Badge } from "ui/badge";
import { Progress, ProgressTrack, ProgressIndicator } from "ui/progress";
import { Input } from "ui/input";
import { Textarea } from "ui/textarea";
import { Separator } from "ui/separator";
import { Alert, AlertTitle, AlertDescription } from "ui/alert";
import { Avatar, AvatarFallback } from "ui/avatar";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardPanel,
} from "ui/card";
import { Empty, EmptyTitle, EmptyDescription } from "ui/empty";
import { Frame, FrameHeader, FrameFooter, FramePanel } from "ui/frame";
import { Kbd, KbdGroup } from "ui/kbd";
import {
  Meter,
  MeterLabel,
  MeterValue,
  MeterTrack,
  MeterIndicator,
} from "ui/meter";
import { Skeleton } from "ui/skeleton";
import * as Cmd from "ui/command";
import * as Sel from "ui/select";
import * as Auto from "ui/autocomplete";
import * as Combo from "ui/combobox";
import { Field, FieldLabel, FieldDescription } from "ui/field";
import { Fieldset, FieldsetLegend } from "ui/fieldset";
import { Label } from "ui/label";
import { RadioGroup, Radio } from "ui/radio-group";
import { CheckboxGroup } from "ui/checkbox-group";
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
  NumberFieldIncrement,
  NumberFieldDecrement,
} from "ui/number-field";
import { OTPField, OTPFieldInput } from "ui/otp-field";
import { Toolbar, ToolbarButton } from "ui/toolbar";
import { Toggle } from "ui/toggle";

function SidebarExample() {
  return (
    <Side.SidebarProvider style={{ minHeight: 0 }}>
      <Side.Sidebar collapsible="none">
        <Side.SidebarGroup>
          <Side.SidebarMenu>
            {["‹  Collapse", "Projects", "Inbox", "Settings"].map((v, i) => (
              <Side.SidebarMenuItem key={v}>
                <Side.SidebarMenuButton isActive={i === 1}>
                  {v}
                </Side.SidebarMenuButton>
              </Side.SidebarMenuItem>
            ))}
          </Side.SidebarMenu>
        </Side.SidebarGroup>
      </Side.Sidebar>
    </Side.SidebarProvider>
  );
}
createRoot(document.querySelector("main")!).render(
  <>
    <Switch />
    <Switch defaultChecked />
    <Switch disabled />
    <Checkbox />
    <Checkbox defaultChecked />
    <Slider defaultValue={50} />
    <Tabs defaultValue="one">
      <TabsList>
        <TabsTab value="one">Tab 1</TabsTab>
        <TabsTab value="two">Tab 2</TabsTab>
      </TabsList>
      <TabsPanel value="one">Content</TabsPanel>
    </Tabs>
    <Accordion defaultValue={["one"]}>
      <AccordionItem value="one">
        <AccordionTrigger>Title</AccordionTrigger>
        <AccordionPanel>Body</AccordionPanel>
      </AccordionItem>
      <AccordionItem value="two">
        <AccordionTrigger>Title</AccordionTrigger>
      </AccordionItem>
    </Accordion>
    <Button>Save</Button>
    <Button variant="outline">Save</Button>
    <Badge>Badge</Badge>
    {[
      "default",
      "outline",
      "ghost",
      "secondary",
      "destructive",
      "destructive-outline",
      "link",
    ].map((variant) => (
      <span key={variant} data-button={variant}>
        <Button variant={variant}>Save</Button>
        <Button variant={variant} data-pressed="">
          Save
        </Button>
      </span>
    ))}
    <Progress value={50}>
      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </Progress>
    <Input placeholder="Enter text" />
    <Textarea placeholder="Enter text" />
    <Separator />
    <Alert>
      <AlertTitle>Update</AlertTitle>
      <AlertDescription>Done</AlertDescription>
    </Alert>
    <Avatar>
      <AvatarFallback>AK</AvatarFallback>
    </Avatar>
    <Card>
      <CardHeader>
        <CardTitle>Title</CardTitle>
        <CardDescription>Body</CardDescription>
      </CardHeader>
      <CardPanel>Content</CardPanel>
    </Card>
    <Empty>
      <EmptyTitle>Title</EmptyTitle>
      <EmptyDescription>Body</EmptyDescription>
    </Empty>
    <Frame>
      <FrameHeader>Section header</FrameHeader>
      <FramePanel>Content</FramePanel>
      <FrameFooter>Footer</FrameFooter>
    </Frame>
    <Kbd>K</Kbd>
    <Meter value={75}>
      <MeterLabel>Storage usage</MeterLabel>
      <MeterValue />
      <MeterTrack>
        <MeterIndicator />
      </MeterTrack>
    </Meter>
    <Skeleton className="h-4" />
    <Toggle>Bold</Toggle>
    <Fieldset>
      <FieldsetLegend>Billing Details</FieldsetLegend>
      <Field>
        <FieldLabel>Company</FieldLabel>
        <Input />
        <FieldDescription>Company name</FieldDescription>
      </Field>
    </Fieldset>
    <CheckboxGroup>
      <Label>
        <Checkbox value="Next.js" />
        Next.js
      </Label>
    </CheckboxGroup>
    <RadioGroup defaultValue="Next.js">
      <Radio value="Next.js" />
      <Radio value="Vite" />
    </RadioGroup>
    <NumberField defaultValue={0}>
      <NumberFieldGroup>
        <NumberFieldDecrement />
        <NumberFieldInput />
        <NumberFieldIncrement />
      </NumberFieldGroup>
    </NumberField>
    <OTPField length={6}>
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <OTPFieldInput key={n} />
      ))}
    </OTPField>
    <Toolbar>
      <ToolbarButton>Save</ToolbarButton>
    </Toolbar>
    <SidebarExample />
    <ToastProvider />
    <Sel.Select open modal={false}>
      <Sel.SelectTrigger>
        <Sel.SelectValue placeholder="Choose a team" />
      </Sel.SelectTrigger>
      <Sel.SelectPopup>
        <Sel.SelectItem value="Design">Design</Sel.SelectItem>
      </Sel.SelectPopup>
    </Sel.Select>
    <Auto.Autocomplete open items={["London"]}>
      <Auto.AutocompleteInput placeholder="Type a city" />
      <Auto.AutocompletePopup>
        <Auto.AutocompleteList>
          {(v) => (
            <Auto.AutocompleteItem key={v} value={v}>
              {v}
            </Auto.AutocompleteItem>
          )}
        </Auto.AutocompleteList>
      </Auto.AutocompletePopup>
    </Auto.Autocomplete>
    <Combo.Combobox open items={["London"]}>
      <Combo.ComboboxInput placeholder="Choose a city" />
      <Combo.ComboboxPopup>
        <Combo.ComboboxList>
          {(v) => (
            <Combo.ComboboxItem key={v} value={v}>
              {v}
            </Combo.ComboboxItem>
          )}
        </Combo.ComboboxList>
      </Combo.ComboboxPopup>
    </Combo.Combobox>
    <Cmd.CommandDialog open modal={false}>
      <Cmd.CommandDialogPopup>
        <Cmd.Command
          items={[
            {
              value: "Suggestions",
              items: ["Linear", "Figma", "Slack", "YouTube", "Raycast"],
            },
            {
              value: "Commands",
              items: [
                "Clipboard History",
                "Import Extension",
                "Create Snippet",
                "System Preferences",
                "Window Management",
              ],
            },
          ]}
        >
          <Cmd.CommandInput placeholder="Search for apps and commands..." />
          <Cmd.CommandPanel data-slot="command-panel">
            <Cmd.CommandList>
              {(group) => (
                <Fragment key={group.value}>
                  <Cmd.CommandGroup items={group.items}>
                    <Cmd.CommandGroupLabel>{group.value}</Cmd.CommandGroupLabel>
                    <Cmd.CommandCollection>
                      {(v) => (
                        <Cmd.CommandItem key={v} value={v}>
                          {v}
                          <Cmd.CommandShortcut>⌘L</Cmd.CommandShortcut>
                        </Cmd.CommandItem>
                      )}
                    </Cmd.CommandCollection>
                  </Cmd.CommandGroup>
                  <Cmd.CommandSeparator />
                </Fragment>
              )}
            </Cmd.CommandList>
          </Cmd.CommandPanel>
          <Cmd.CommandFooter>
            <KbdGroup>
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
            </KbdGroup>
            Navigate<Kbd>↵</Kbd>Open<Kbd>Esc</Kbd>Close
          </Cmd.CommandFooter>
        </Cmd.Command>
      </Cmd.CommandDialogPopup>
    </Cmd.CommandDialog>
  </>,
);
window.showToast = () =>
  toastManager.add({
    title: "Saved",
    description: "Changes saved.",
    timeout: 0,
  });
