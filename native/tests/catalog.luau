--!optimize 2
-- Fresh Play session, desktop viewport. Exercise real buttons and text changes.
local player = game.Players.LocalPlayer
local root = player.PlayerGui
local gallery = root:WaitForChild("NativeCoss", 8):WaitForChild("Gallery", 5)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local left = Enum.UserInputType.MouseButton1
local page
local seen = {}
local clicks = 0
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end
local function move(node)
	mouse:SendMousePosition(if node then point(node) else Vector2.new(140, 150))
	task.wait(0.08)
end
local function click(node, button)
	assert(node, "missing click target")
	move(node)
	local pos = point(node)
	mouse:SendMouseButton(pos, button or left, true, 0)
	task.wait(0.04)
	mouse:SendMouseButton(pos, button or left, false, 0)
	clicks += 1
	task.wait(0.14)
end
local function find(parent, name)
	return (assert(parent:FindFirstChild(name, true), parent.Name .. " missing " .. name))
end
local function text(parent, value)
	for _, n in parent:GetDescendants() do
		if (n:IsA("TextLabel") or n:IsA("TextButton")) and n.Text == value then
			return n
		end
	end
	error(parent.Name .. " has no " .. value)
end
local function open(name)
	click(gallery.Navigation.Sections[name])
	for _, child in gallery:GetChildren() do
		if child:IsA("ScrollingFrame") then
			assert(
				child.Visible == (child.Name == (if name == "Controls" then "Scroll" else name)),
				"unexpected visibility of " .. child.Name
			)
		end
	end
	if name == "Controls" then
		return
	end
	page = gallery:WaitForChild(name, 2)
	if name == "Examples" then return end
	for _, v in page:GetDescendants() do
		if v.Name == "Title" and v:IsA("TextLabel") then
			assert(v.TextFits and v.AbsoluteSize.X > 0, v.Text)
			seen[v.Text:split(" · ")[1]] = true
		end
	end
end
local function sample(name)
	local node = find(page, name)
	if
		point(node).Y < page.AbsolutePosition.Y + inset.Y
		or point(node).Y + node.AbsoluteSize.Y / 2 > page.AbsolutePosition.Y + inset.Y + page.AbsoluteSize.Y
	then
		page.CanvasPosition =
			Vector2.new(0, node.AbsolutePosition.Y - page.AbsolutePosition.Y + page.CanvasPosition.Y - 25)
		task.wait(0.1)
	end
	return node
end
local function button(name)
	return (assert(sample(name):FindFirstChildWhichIsA("TextButton", true), name))
end
local function input(name)
	return (assert(sample(name):FindFirstChildWhichIsA("TextBox", true), name))
end
local function overlay()
	return find(assert(root:WaitForChild("CossOverlay", 1), "missing overlay"), "Surface")
end
local function close()
	mouse:SendMousePosition(Vector2.new(80, 170))
	task.wait(0.08)
	if root:FindFirstChild("CossOverlay") then
		local p = Vector2.new(80, 170)
		mouse:SendMouseButton(p, left, true, 0)
		task.wait(0.05)
		mouse:SendMouseButton(p, left, false, 0)
	end
	task.wait(0.15)
	assert(not root:FindFirstChild("CossOverlay"), "overlay not dismissed")
end
open("Forms")
text(sample("Label"), "Email")
for _, name in { "Label", "Field", "Fieldset", "InputGroup" } do
	local box = input(name)
	box.Text = "Atlas"
	assert(box.Text == "Atlas")
end
click(text(sample("CheckboxGroup"), "Astro"))
find(find(sample("CheckboxGroup"), "Item3"), "Check")
local radio = find(sample("RadioGroup"), "Item2")
click(radio)
assert(find(radio, "Dot").BackgroundTransparency == 0, "radio did not select Vite")
click(find(sample("NumberField"), "Plus"))
assert(input("NumberField").Text == "1", "step")
input("OtpField").Text = "A12345678"
task.wait(0.1)
assert(input("OtpField").Text == "123456", "digits")
click(find(sample("Form"), "Submit"))
text(sample("Form"), "Enter an email to continue.")
input("Form").Text = "avery@example.com"
task.wait(0.1)
click(find(sample("Form"), "Submit"))
text(sample("Form"), "Team invitation sent.")
open("Pickers")
click(button("Select"))
click(text(overlay(), "Astro"))
text(sample("Select"), "Astro")
click(input("Combobox"))
input("Combobox").Text = "gr"
task.wait(0.1)
click(text(overlay(), "Grape"))
assert(input("Combobox").Text == "Grape")
local composerY = input("Composer").AbsolutePosition.Y
click(input("Autocomplete"))
assert(input("Composer").AbsolutePosition.Y == composerY, "suggestions moved the form")
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.04)
	mouse:SendKey(false, code, false)
	task.wait(0.14)
end
key(Enum.KeyCode.Down)
text(overlay(), "Apple")
key(Enum.KeyCode.Down)
key(Enum.KeyCode.Return)
assert(input("Autocomplete").Text == "Apple", "keyboard selection")
click(input("Autocomplete"))
input("Autocomplete").Text = "Man"
task.wait(0.1)
click(text(overlay(), "Mango"))
assert(input("Autocomplete").Text == "Mango")
input("Composer").Text = "Hello @Mi"
task.wait(0.12)
click(text(sample("Composer"), "@Mia"))
assert(input("Composer").Text == "Hello @Mia ")
click(find(sample("Composer"), "Send"))
assert(input("Composer").Text == "")
click(button("Command"))
local surface = overlay()
local search = surface:FindFirstChildWhichIsA("TextBox", true)
assert(search:IsFocused(), "command autofocus")
local height = surface.AbsoluteSize.Y
text(surface, "Suggestions")
text(surface, "Commands")
text(surface, "Navigate")
text(surface, "⌘L")
key(Enum.KeyCode.Up)
assert(surface.Panel.Items.CanvasPosition.Y > 0, "last command not scrolled into view")
key(Enum.KeyCode.Down)
assert(surface.Panel.Items.CanvasPosition.Y == 0, "first command not scrolled into view")
search.Text = "xyz"
task.wait(0.15)
text(surface, "No results found.")
search.Text = "lin"
task.wait(0.15)
assert(surface.AbsoluteSize.Y < height, "command did not resize")
click(text(surface, "Linear"))
assert(not root:FindFirstChild("CossOverlay"))
local cell = find(sample("Calendar"), "Cell15")
click(find(sample("Calendar"), "Next"))
local oldTransparency = cell.BackgroundTransparency
local oldColor = cell.BackgroundColor3
click(cell)
assert(cell.BackgroundTransparency ~= oldTransparency or cell.BackgroundColor3 ~= oldColor, "calendar selection")
open("Overlays")
for _, name in { "Dialog", "Dialog · Bare", "AlertDialog", "AlertDialog · Bare", "Drawer", "Sheet", "Sheet · Inset" } do
	click(button(name))
	local surface = overlay()
	if name:match("^Dialog") or name:match("^Sheet") then
		task.wait(0.22)
		click(text(surface, "Edit profile"))
		assert(surface.Parent, name .. " header clicked through to backdrop")
		local expected = Vector2.new(384, if name == "Dialog" then 327 else 310)
		if name:match("^Sheet") then
			expected = Vector2.new(448, surface.Parent.AbsoluteSize.Y - (if name == "Sheet" then 0 else 32))
		end
		assert(surface.AbsoluteSize == expected, name .. " " .. tostring(surface.AbsoluteSize))
		local fields = {}
		for _, child in surface:GetDescendants() do
			if child:IsA("TextBox") then fields[child.Text] = child end
		end
		local box = assert(fields["Margaret Welsh"])
		assert(fields["@maggie.welsh"] and box.AbsoluteSize.X > 300)
		click(text(surface, "Name"))
		assert(box:IsFocused(), "label did not focus editor")
		box.Text = "Ada"
		click(find(surface, "Save"))
		assert(surface.Parent and box.Text == "Ada", "submit must preserve draft")
	elseif name:find("AlertDialog") then
		task.wait(0.2) -- Measure after the 200 ms scale transition.
		text(surface,"Are you absolutely sure?")
		assert(surface.AbsoluteSize == Vector2.new(512, if name=="AlertDialog" then 183 else 174),tostring(surface.AbsoluteSize))
		local description = find(surface, "alert-dialog-description").Text
		assert(description.TextFits and description.Parent.AbsoluteSize.Y == 40, "alert wrapping")
		local submit = text(surface,"Delete Account")
		assert(math.abs(surface.AbsolutePosition.X + surface.AbsoluteSize.X - submit.AbsolutePosition.X - submit.AbsoluteSize.X - 25) < 2, "alert footer alignment")
		assert((surface:FindFirstChild("Rule", true) ~= nil) == (name == "AlertDialog"), "alert footer variant")
	end
	if name == "Drawer" then
		task.wait(0.4)
		text(surface, "Notifications")
		find(surface, "Handle")
		click(find(surface, "Close"))
		task.wait(0.45)
	else
		click(find(surface, "Cancel"))
	end
	assert(not root:FindFirstChild("CossOverlay"))
	if name:match("^Dialog") or name:match("^Sheet") then
		click(button(name))
		local fresh = overlay()
		task.wait(.22)
		assert(find(fresh, "Editor").Text ~= "Ada", "draft survived close")
		click(find(fresh, "Close"))
		assert(not root:FindFirstChild("CossOverlay"))
		click(button(name))
		close()
	elseif name:find("AlertDialog") then
		click(button(name))
		click(text(overlay(), "Delete Account"))
		assert(not root:FindFirstChild("CossOverlay"))
	end
end
click(button("Dialog · Terms"))
local terms = overlay()
task.wait(0.5)
assert(find(terms, "Panel").ScrollingEnabled)
click(find(terms, "Cancel"))
assert(not root:FindFirstChild("CossOverlay"))
click(button("Drawer · Menu"))
local menu = overlay()
task.wait(0.5)
click(find(menu, "Profile"))
task.wait(0.5)
assert(not root:FindFirstChild("CossOverlay"))
for _, footer in {"Default footer","Bare footer"} do
    click(text(sample("Drawer · Profile footers"), footer))
    local profile = overlay()
    task.wait(.5)
    local editor = find(profile, "Editor")
    assert(editor.Text == "Margaret Welsh")
    editor.Text = "Ada"
    click(find(profile, "Save"))
    assert(profile.Parent and editor.Text == "Ada",footer.." changed draft")
    click(find(profile, "Cancel"))
    task.wait(.55)
    assert(not root:FindFirstChild("CossOverlay"),footer.." close")
end
for _, name in { "Menu", "ContextMenu" } do
	click(button(name), if name == "ContextMenu" then Enum.UserInputType.MouseButton2 else left)
	click(text(overlay(), if name=="ContextMenu" then "Forward" else "Billing"))
	assert(not root:FindFirstChild("CossOverlay"))
end
click(button("Popover"))
local feedbackPanel=overlay()
local feedbackEditor=find(feedbackPanel,"Editor")
feedbackEditor.Text="A suggestion"
click(text(feedbackPanel,"Send feedback"))
assert(feedbackPanel.Parent and feedbackEditor.Text=="A suggestion","feedback submit")
close()
click(button("Popover · Notifications"))
click(text(overlay(),"Close"))
assert(not root:FindFirstChild("CossOverlay"),"notification close")
local shared=sample("Popover · Shared")
click(find(shared,"Trigger1"))
text(overlay(),"Notifications")
click(find(shared,"Trigger2"))
text(overlay(),"Mark Andersson")
close()
click(find(sample("Popover · Booking"),"Trigger"))
click(text(overlay(),"9:00 – 9:30am"))
assert(text(overlay(),"2").TextFits,"booking count")
click(text(overlay(),"Confirm selected"))
assert(not root:FindFirstChild("CossOverlay"),"booking close")
for _, name in { "PreviewCard", "Tooltip" } do
	move(button(name))
	local card = if name=="Tooltip" then assert(root:WaitForChild("CossTooltip",2)).Surface else overlay()
	if name == "Tooltip" then assert(card.Text=="Helpful hint") end
	if name == "PreviewCard" then
		task.wait(0.1)
		assert(card.AbsoluteSize == Vector2.new(256,150), "preview bounds")
		for _,value in {"coss.com/ui","TypeScript","58.2k","5.1k"} do
			assert(text(card,value).TextFits,value)
		end
		move(card)
		task.wait(0.35)
		assert(card.Parent,"preview lost hover")
		move(nil)
		task.wait(0.35)
	end
	close()
end
open("Actions")
click(text(sample("Group"), "Files"))
local toggle = button("Toggle")
local old = toggle.Parent.BackgroundTransparency
click(toggle)
move(nil)
assert(toggle.Parent.BackgroundTransparency ~= old, "toggle")
local group=sample("ToggleGroup")
local boldButton=find(group,"Item1")
local italicButton=find(group,"Item2")
local pressed=boldButton.BackgroundTransparency
click(italicButton)
move(nil)
assert(italicButton.BackgroundTransparency==pressed and boldButton.BackgroundTransparency~=pressed,"toggle group selection")
click(text(sample("SegmentedControl"),"Settings"))
task.wait(.25)
local nav=sample("SegmentedControl")
assert((find(nav,"segmented-control-indicator").AbsolutePosition-find(nav,"Link3").AbsolutePosition).Magnitude<2)
click(text(sample("Toolbar"), "Save"))
click(button("Collapsible"))
task.wait(.15)
local keys=sample("Collapsible")
assert(find(keys,"collapsible-panel").AbsoluteSize.Y==108,"panel did not expand")
text(keys, "4829-1735-6621")
click(button("Collapsible"))
task.wait(.15)
assert(not find(keys,"collapsible-panel").Visible,"panel stayed visible")
open("Data")
click(find(sample("Breadcrumb"),"Button1"))
assert(gallery.Scroll.Visible,"Home route")
open("Data")
click(find(sample("Breadcrumb"),"Trigger"))
click(text(overlay(),"Docs"))
page=gallery:WaitForChild("Examples",2)
assert(page.Visible,"Docs route")
click(text(sample("Breadcrumbs"),"View Breadcrumbs"))
click(find(sample("p-breadcrumb-1"),"Trigger"))
click(text(overlay(),"Particles"))
assert(button("p-button-1").Text=="Button","Particles route")
open("Data")
click(find(sample("Pagination"),"Link2"))
text(sample("Pagination"),"11-20")
click(find(sample("Sidebar"), "Collapse"))
text(sample("Sidebar"), "P")
text(sample("Table"), "Project")
text(sample("Table"), "A list of current projects.")
text(sample("Table"), "$39,550")
assert(sample("Table · Row selection"):FindFirstChild("SelectAll", true))
assert(text(sample("Table · Flights"), "WN4567"))
assert(sample("Table · Flights with card frame"):FindFirstChild("SortFlight", true))
local area = sample("ScrollArea"):FindFirstChildWhichIsA("ScrollingFrame", true)
area.CanvasPosition = Vector2.new(0, 60)
task.wait(0.1)
assert(area.CanvasPosition.Y > 0)
open("Display")
text(sample("Alert"), "Heads up!")
find(sample("Avatar"),"avatar-image")
text(sample("Empty"), "No upcoming meetings")
text(sample("Kbd"), "Ctrl")
click(text(sample("Card"), "Deploy"))
text(sample("Frame"), "Section title")
local spinner = find(sample("Spinner"), "Icon")
local rotation = spinner.Rotation
local gradient = sample("Skeleton"):FindFirstChildWhichIsA("UIGradient", true)
local shimmer = gradient.Transparency
task.wait(0.15)
assert(spinner.Rotation ~= rotation, "spinner stopped")
local deadline = os.clock()+2.25
while gradient.Transparency == shimmer and os.clock() < deadline do task.wait() end
assert(gradient.Transparency ~= shimmer, "fixed skeleton gradient stopped")
text(sample("Meter"), "75%")
local total = 0
local api = require(game.ReplicatedStorage.Coss)
for name in seen do
	assert(type(api[name]) == "function", name)
	total += 1
end
assert(total == 44, "incomplete catalog")
open("Forms")
assert(input("NumberField").Text == "1", "field lost when switching pages")
rotation = spinner.Rotation
offset = gradient.Offset
task.wait(0.15)
assert(spinner.Rotation == rotation and gradient.Offset == offset, "hidden animations still running")
mouse:SendKey(true, Enum.KeyCode.LeftControl, false)
key(Enum.KeyCode.J)
mouse:SendKey(false, Enum.KeyCode.LeftControl, false)
assert(not root:FindFirstChild("CossOverlay"), "hidden command shortcut fired")
open("Examples")
for _, node in gallery.ExampleNav.Sections:GetChildren() do
 if node:IsA("TextButton") then assert(node.TextFits,"section label clipped "..node.Text) end
end
assert(button("p-button-1").Text=="Button")
local download = sample("p-button-40")
click(find(download, "Report"))
click(find(download, "DownloadGroup"):FindFirstChildWhichIsA("TextButton", true))
text(download, "Download")
local function section(name)
 local sections = gallery.ExampleNav.Sections
 if sections:IsA("TextButton") then
  click(sections)
  local target = text(overlay(), name)
  local list = target:FindFirstAncestorWhichIsA("ScrollingFrame")
  assert(sections.AbsoluteSize.X <= 280, "section picker too wide")
  if list then
   assert(list.AbsoluteSize.Y <= 368 and list.AbsoluteSize.X <= 280, "section list covers gallery")
   assert(list.AbsolutePosition.Y >= sections.AbsolutePosition.Y + sections.AbsoluteSize.Y, "section list obscures navigation")
   list.CanvasPosition = Vector2.new(0, list.CanvasPosition.Y + target.AbsolutePosition.Y - list.AbsolutePosition.Y)
   task.wait(0.1)
  end
  click(target)
  -- React may spread the first mount of a large example section over several frames.
  local deadline = os.clock() + 3
  while sections.Text ~= name and os.clock() < deadline do
   task.wait()
  end
  assert(sections.Text == name, "expected section " .. name .. " got " .. sections.Text)
 else
  click(sections[name])
 end
end
section("Tooltips")
local hints = sample("p-tooltip-2")
move(find(hints, "Item1"))
assert(root:WaitForChild("CossTooltip", 2).Surface.Text == "Bold")
move(find(hints, "Item2"))
task.wait(0.12)
assert(root.CossTooltip.Surface.Text == "Italic")
section("Commands")
assert(not root:FindFirstChild("CossTooltip"), "hint leaked across sections")
click(button("p-command-1"))
text(overlay(),"Linear")
close()
section("Tabs")
local upstream = sample("p-tabs-1")
click(find(upstream,"Tab2"))
text(upstream,"Tab 2 content")
assert(find(sample("p-tabs-15"),"Tab3"))
section("Fields")
click(find(sample("p-input-10"),"Trigger"))
text(overlay(),"Your connection is not secure.")
close()
local chat=sample("p-input-group-17")
click(find(chat,"Trigger"))
click(text(overlay(),"Create image"))
local primary=sample("p-input-group-18")
click(find(primary,"Trigger"))
click(text(overlay(),"Delete"))
assert(input("p-input-group-18").Text=="hello@coss.com","email example changed")
local subscriber = input("p-field-6")
click(subscriber)
subscriber.Text = "abc"
subscriber:ReleaseFocus(true)
task.wait(.15)
text(sample("p-field-6"),"Please enter a valid email address.")
assert(input("p-input-group-19").MultiLine)
assert(input("p-input-group-23").Text == "")
local email=input("p-input-6")
click(find(sample("p-input-6"),"Focus"))
assert(email:IsFocused(),"email label did not focus field")
email.Text="test@example.org"
email:ReleaseFocus()
assert(input("p-textarea-13").MultiLine)
assert(not input("p-input-4").TextEditable)
section("Field controls")
for _, id in {7,8,9} do
 local demo=sample("p-field-"..id)
 local editor=find(demo,"Editor")
 local description=find(demo,"Description")
 click(find(demo,"Label"))
 assert(editor:IsFocused(),"Field label "..id)
 editor.Text="Ban"
 task.wait(.18)
 click(text(overlay(),"Banana"))
 if id==9 then
  assert(find(demo,"Banana") and find(demo,"Apple") and find(demo,"Strawberry"))
  local chips=find(demo,"Control")
  assert(description.AbsolutePosition.Y>=chips.AbsolutePosition.Y+chips.AbsoluteSize.Y,"overlapping chip description")
 else
  assert(editor.Text=="Banana","selection "..id.." "..editor.Text)
 end
 close()
end
local country=sample("p-field-11")
click(find(country,"Trigger"))
click(text(overlay(),"United States"))
text(country,"United States")
local terms=sample("p-field-12")
click(find(terms,"Hit"))
assert(find(terms,"Check"))
for _, id in {13,14} do
 local demo=sample("p-field-"..id)
 click(find(demo,"Item2"))
end
local notifications=sample("p-field-15")
click(find(notifications,"Hit"))
task.wait(.18)
assert(find(notifications,"Thumb").Position.X.Offset>1)
local slider=find(sample("p-field-16"),"Track1")
assert(slider.Thumb.AbsoluteSize.X>0)
local quantity=sample("p-field-17")
click(find(quantity,"Plus"))
assert(find(quantity,"Number").Text=="2")
find(quantity,"Number"):ReleaseFocus()
section("Groups")
local voice=sample("p-group-12")
move(find(voice,"HintAnchor").Parent)
assert(root:WaitForChild("CossTooltip",2).Surface.Text=="Voice Mode")
move(nil)
click(find(sample("p-group-1"),"Trigger"))
click(text(overlay(),"Archive"))
assert(not root:FindFirstChild("CossOverlay"),"group action stayed open")
click(find(sample("p-group-11"),"Trigger"))
assert(text(overlay(),"Existing forks").TextFits,"fork info")
close()
assert(input("p-group-7").Text=="coss.com")
local urlGroup=sample("p-group-15")
click(find(find(urlGroup,"Picker0"),"Trigger"))
click(find(overlay(),"Option1"))
text(find(urlGroup,"Picker0"),"http")
assert(input("p-group-15").Text=="coss.com")
section("Accordion")
local controlled=sample("p-accordion-4")
click(find(controlled,"Action"))
task.wait(.25)
text(controlled,"Open items: item-1, item-2")
assert(find(controlled,"Item1").Panel.AbsoluteSize.Y>0 and find(controlled,"Item2").Panel.AbsoluteSize.Y>0)
section("Toggles")
local acceptance=sample("p-checkbox-1")
click(find(acceptance,"Hit"))
assert(find(acceptance,"Check"))
assert(not find(sample("p-checkbox-2"),"Hit").Interactable)
local marketing=sample("p-switch-1")
click(find(marketing,"Hit"))
task.wait(.2)
assert(find(marketing,"Thumb").Position.X.Offset>1)
local terms=sample("p-checkbox-5")
click(find(terms,"Hit"))
click(find(terms,"Submit"))
task.wait(.85)
text(root,"Terms: null")
local format=sample("p-toggle-7")
local bold=find(format,"Hit")
local original=bold.Parent.BackgroundTransparency
click(bold)
move(nil)
assert(bold.Parent.BackgroundTransparency~=original)
local bookmark=find(sample("p-toggle-8"),"Anchor")
click(bookmark)
text(assert(root:WaitForChild("CossAnchoredToast",1)),"Bookmarked!")
click(bookmark)
task.wait(.35)
assert(not root:FindFirstChild("CossAnchoredToast"))
section("Toasts")
click(text(sample("p-toast-1"),"Default Toast"))
local notifications = assert(root:WaitForChild("CossToasts",2))
text(notifications,"Event has been created")
section("Calendars")
local calendar=sample("p-calendar-1")
local heading=find(calendar,"Heading")
local month=heading.Text
click(find(calendar,"Next"))
assert(heading.Text~=month,"calendar navigation")
click(find(calendar,"Previous"))
assert(heading.Text==month,"calendar back")
do
	local trigger = find(sample("p-date-picker-6"), "DateTrigger")
	assert(trigger.Value.Text == "Pick a date", "date picker placeholder")
	click(trigger)
	local popup = assert(root:WaitForChild("DatePickerPopup", 2))
	click(find(popup, "Today").Parent)
	assert(not popup.Parent and trigger.Value.Text ~= "Pick a date", "date picker selection")
end
section("Schedules")
local schedule=sample("p-switch-7")
local monday=find(schedule,"Monday")
click(find(monday,"Copy"))
local copy=assert(root:WaitForChild("SchedulePopup",2))
click(find(copy,"Sunday"))
click(find(copy,"Confirm"))
assert(not copy.Parent and find(find(schedule,"Sunday"),"start"),"schedule copy")
section("Avatars")
find(sample("p-avatar-1"),"avatar-image")
text(sample("p-avatar-2"),"LT")
move(find(sample("p-avatar-20"),"HintAnchor").Parent)
assert(root:WaitForChild("CossTooltip",2).Surface.Text=="Frida Kahlo")
move(nil)
section("Cards")
local project=sample("p-card-1")
click(find(project,"OpenSelect"))
click(find(overlay(),"Option3"))
text(find(project,"Trigger"),"Remix")
click(text(project,"Deploy"))
text(sample("p-card-11"),"No projects yet")
section("Content")
local notice=sample("p-alert-3")
local dismiss=text(notice,"Dismiss")
local restingNotice=dismiss.BackgroundTransparency
move(dismiss)
assert(dismiss.BackgroundTransparency~=restingNotice,"alert hover paint")
move(nil)
assert(dismiss.BackgroundTransparency==restingNotice,"alert paint stuck")
text(sample("p-frame-4"),"Stacked panel")
local folding=sample("p-frame-2")
local panel=find(folding,"collapsible-panel")
assert(not panel.Visible)
click(find(folding,"Trigger"))
task.wait(.15)
assert(panel.Visible and panel.AbsoluteSize.Y==82,"frame did not open")
section("Tables")
text(sample("p-table-1"),"Project")
text(sample("p-table-4"),"WN4567")
assert(find(sample("p-table-8"), "SortFlight"))
section("Meters")
local bandwidth = sample("p-meter-4")
text(bandwidth,"Bandwidth (Mbps)")
local bar=find(bandwidth,"Indicator")
assert(math.abs(bar.AbsoluteSize.X-.4*bar.Parent.AbsoluteSize.X)<=1)
text(sample("p-progress-3"),"502 / 512")
local full=gallery.Size
gallery.Size=UDim2.new(0,390,1,0)
task.wait(.25)
assert(text(gallery.ExampleNav,"Meters").TextFits,"narrow section selection clipped")
assert(not gallery.ExampleNav:FindFirstChild("Sliders",true),"narrow section bar did not collapse")
gallery.Size=UDim2.new(0,6000,1,0)
task.wait(.25)
assert(gallery.ExampleNav.Sections:FindFirstChild("Sliders"), "wide section bar did not expand")
gallery.Size=full
task.wait(.25)
section("Sliders")
local volume=sample("p-slider-2")
local track=find(volume,"Track1")
assert(find(volume,"Readout").Text=="50")
local p=point(track)+Vector2.new(track.AbsoluteSize.X*.25,0)
mouse:SendMousePosition(p)
task.wait(.05)
mouse:SendMouseButton(p,left,true,0)
task.wait(.05)
mouse:SendMouseButton(p,left,false,0)
task.wait(.05)
assert(tonumber(find(volume,"Readout").Text)>70)
section("Checks")
local permissions=sample("p-checkbox-group-4")
click(find(permissions,"Item5"))
find(find(permissions,"Item1"),"Mixed")
local parent=find(permissions,"Item4")
find(parent,"Mixed")
click(parent)
find(parent,"Check")
click(parent)
assert(not parent:FindFirstChild("Check",true))
click(parent)
find(parent,"Mixed")
find(find(permissions,"Item5"),"Check")
section("Radios")
local picker=sample("p-radio-group-6")
local light=find(picker,"Item2")
click(light)
assert(find(light,"Vector").GroupTransparency==0,"theme preview did not select Light")
local frameworks=sample("p-radio-group-5")
click(find(frameworks,"Item2"))
local submit=find(frameworks,"Submit")
click(submit)
assert(not submit.Interactable and find(submit,"Icon"))
task.wait(.85)
text(root,"Selected: vite")
open("Controls")
assert(not gallery:FindFirstChild("Examples"), "hidden example masks still mounted")
local notify = gallery.Scroll.Panels.Notify
local resting = notify.BackgroundTransparency
move(notify)
assert(notify.BackgroundTransparency ~= resting, "hover paint missing")
move(nil)
assert(notify.BackgroundTransparency == resting, "hover paint stuck")
click(gallery.Scroll.Panels.Button)
local feedback=text(assert(root:WaitForChild("CossToasts",2)),"Button clicked")
local card=assert(feedback:FindFirstAncestorWhichIsA("CanvasGroup"))
assert(card.AbsoluteSize.Y==46,"title-only toast height")
return { families = total, clicks = clicks }
