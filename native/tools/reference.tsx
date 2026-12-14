// Browser-only inputs. All classes and tokens come from the upstream components.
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
import { Frame, FramePanel } from "ui/frame";
import { Kbd } from "ui/kbd";
import { Meter } from "ui/meter";
import { Skeleton } from "ui/skeleton";
import * as Cmd from "ui/command";
import * as Sel from "ui/select";
import * as Auto from "ui/autocomplete";
import * as Combo from "ui/combobox";
import { Toggle } from "ui/toggle";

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
      <FramePanel>Content</FramePanel>
    </Frame>
    <Kbd>K</Kbd>
    <Meter value={60} />
    <Skeleton className="h-4" />
    <Toggle>Bold</Toggle>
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
        <Cmd.Command items={["Duplicate", "Move", "Archive"]}>
          <Cmd.CommandInput placeholder="Search commands…" />
          <Cmd.CommandPanel data-slot="command-panel">
            <Cmd.CommandList>
              {(v) => (
                <Cmd.CommandItem key={v} value={v}>
                  {v}
                </Cmd.CommandItem>
              )}
            </Cmd.CommandList>
          </Cmd.CommandPanel>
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
