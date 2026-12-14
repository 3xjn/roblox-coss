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
	if name == "Controls" then
		return
	end
	page = gallery:WaitForChild(name, 2)
	for _, v in page:GetDescendants() do
		if v.Name == "Title" and v:IsA("TextLabel") then
			assert(v.TextFits and v.AbsoluteSize.X > 0, v.Text)
			seen[v.Text] = true
		end
	end
end
local function sample(name)
	local node = find(page, name)
	if point(node).Y + node.AbsoluteSize.Y / 2 > page.AbsolutePosition.Y + inset.Y + page.AbsoluteSize.Y then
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
	return assert(root:WaitForChild("CossOverlay", 1), "missing overlay").Surface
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
click(text(sample("Label"), "Product updates"))
find(find(sample("Label"), "Check"), "Check")
for _, name in { "Field", "Fieldset", "InputGroup" } do
	local box = input(name)
	box.Text = "Atlas"
	assert(box.Text == "Atlas")
end
click(text(sample("CheckboxGroup"), "Research"))
find(find(sample("CheckboxGroup"), "Research"), "Check")
click(find(sample("RadioGroup"), "Private"))
find(find(sample("RadioGroup"), "Private"), "Dot")
click(find(sample("NumberField"), "Plus"))
assert(input("NumberField").Text == "4", "step")
input("OtpField").Text = "A12345678"
task.wait(0.1)
assert(input("OtpField").Text == "123456", "digits")
click(find(sample("Form"), "Submit"))
text(sample("Form"), "Enter a name to continue.")
input("Form").Text = "Avery"
task.wait(0.1)
click(find(sample("Form"), "Submit"))
text(sample("Form"), "Team invitation sent.")
open("Pickers")
click(button("Select"))
click(text(overlay(), "Research"))
assert(button("Select").Text == "Research")
click(input("Combobox"))
input("Combobox").Text = "par"
task.wait(0.1)
click(text(overlay(), "Paris"))
assert(input("Combobox").Text == "Paris")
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
key(Enum.KeyCode.Return)
assert(input("Autocomplete").Text == "Berlin", "keyboard selection")
click(input("Autocomplete"))
input("Autocomplete").Text = "Lon"
task.wait(0.1)
click(text(overlay(), "London"))
assert(input("Autocomplete").Text == "London")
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
search.Text = "xyz"
task.wait(0.15)
text(surface, "No results found.")
search.Text = "dup"
task.wait(0.15)
assert(surface.AbsoluteSize.Y < height, "command did not resize")
click(text(surface, "Duplicate"))
assert(not root:FindFirstChild("CossOverlay"))
local cell = find(sample("Calendar"), "Cell15")
click(find(sample("Calendar"), "Next"))
local oldTransparency = cell.BackgroundTransparency
local oldColor = cell.BackgroundColor3
click(cell)
assert(cell.BackgroundTransparency ~= oldTransparency or cell.BackgroundColor3 ~= oldColor, "calendar selection")
open("Overlays")
for _, name in { "Dialog", "AlertDialog", "Drawer", "Sheet" } do
	click(button(name))
	click(find(overlay(), "Cancel"))
	assert(not root:FindFirstChild("CossOverlay"))
end
for _, name in { "Menu", "ContextMenu" } do
	click(button(name), if name == "ContextMenu" then Enum.UserInputType.MouseButton2 else left)
	click(text(overlay(), "Move"))
	assert(not root:FindFirstChild("CossOverlay"))
end
click(button("Popover"))
click(overlay():FindFirstChildWhichIsA("TextButton", true))
close()
for _, name in { "PreviewCard", "Tooltip" } do
	move(button(name))
	overlay()
	close()
end
open("Actions")
click(text(sample("Group"), "Copy"))
local toggle = button("Toggle")
local old = toggle.BackgroundTransparency
click(toggle)
assert(toggle.BackgroundTransparency ~= old, "toggle")
click(text(sample("ToggleGroup"), "Bold"))
click(text(sample("SegmentedControl"), "Day"))
click(text(sample("Toolbar"), "Archive"))
click(button("Collapsible"))
text(sample("Collapsible"), "Last edited by Avery Kim")
open("Data")
click(button("Breadcrumb"))
click(text(sample("Breadcrumb"), "Open Atlas"))
click(find(sample("Pagination"), "Forward"))
text(sample("Pagination"), "Page 2 of 12")
click(find(sample("Sidebar"), "Collapse"))
text(sample("Sidebar"), "P")
click(text(sample("Table"), "Name"))
text(sample("Table"), "Name ↑")
local area = sample("ScrollArea"):FindFirstChildWhichIsA("ScrollingFrame", true)
area.CanvasPosition = Vector2.new(0, 60)
task.wait(0.1)
assert(area.CanvasPosition.Y > 0)
open("Display")
text(sample("Alert"), "All caught up")
text(sample("Avatar"), "AV")
text(sample("Empty"), "No drafts")
text(sample("Kbd"), "Ctrl")
click(button("Card"))
text(sample("Frame"), "Workspace")
local spinner = find(sample("Spinner"), "Wheel")
local rotation = spinner.Rotation
local gradient = sample("Skeleton"):FindFirstChildWhichIsA("UIGradient", true)
local offset = gradient.Offset
task.wait(0.15)
assert(gradient.Offset ~= offset)
assert(spinner.Rotation ~= rotation, "spinner stopped")
click(button("Meter"))
text(sample("Meter"), "50 GB of 100 GB")
local total = 0
local api = require(game.ReplicatedStorage.Coss)
for name in seen do
	assert(type(api[name]) == "function", name)
	total += 1
end
assert(total == 44, "incomplete catalog")
open("Controls")
return { families = total, clicks = clicks }
