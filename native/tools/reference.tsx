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
    <ToastProvider />
  </>,
);
window.showToast = () =>
  toastManager.add({
    title: "Saved",
    description: "Changes saved.",
    timeout: 0,
  });
