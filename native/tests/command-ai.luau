--!optimize 2
-- Fresh Play session, desktop viewport. Exercise real buttons and text changes.
local player = game.Players.LocalPlayer
local root = player.PlayerGui
local gallery = root:WaitForChild("NativeCoss", 8):WaitForChild("Gallery", 5)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local left = Enum.UserInputType.MouseButton1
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
local function overlay()
	return find(assert(root:WaitForChild("CossOverlay", 1)), "Surface")
end
click(gallery.Navigation.Sections.Examples)
local sections = gallery.ExampleNav.Sections
if sections:IsA("TextButton") then
	click(sections)
	local target = text(overlay(), "Commands")
	local list = target:FindFirstAncestorWhichIsA("ScrollingFrame")
	list.CanvasPosition = Vector2.new(0, list.CanvasSize.Y.Offset)
	task.wait(0.2)
	click(target)
else
	click(sections.Commands)
end
local trigger = text(gallery.Examples, "Cmdk with AI")
click(trigger)
local surface = overlay()
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.04)
	mouse:SendKey(false, code, false)
	task.wait(0.2)
end
local search = find(surface, "Search")
search.Text = "docs"
task.wait(0.15)
text(surface, "Documentation")
search.Text = ""
task.wait(0.2)
-- VirtualInput reserves Tab for CoreGui. Exercise the visible button.
click(text(surface, "Ask AI"))
local query = find(surface, "Query")
assert(query:IsFocused(), "AI input lost focus")
assert(surface.AbsoluteSize.Y == 253, "idle height " .. tostring(surface.AbsoluteSize))
query.Text = "cancel me"
task.wait(0.15)
key(Enum.KeyCode.Return)
text(surface, "Generating response…")
assert(not query.TextEditable)
click(text(surface, "Back to search"))
move(nil)
task.wait(1.6)
text(surface, "Dashboard")
search = find(surface, "Search")
assert(search:IsFocused())
search.Text = "how to create?"
task.wait(0.2)
text(surface, "No results found.")
text(surface, "how to create?")
key(Enum.KeyCode.Return)
text(surface, "Generating response…")
task.wait(1.6)
text(surface, "Creating Projects")
text(surface, "Team Collaboration")
text(surface, "Project Settings")
text(surface, '"how to create?"')
local reply = find(surface, "Query")
assert(reply:IsFocused())
assert(surface.AbsoluteSize == Vector2.new(576, 409))
local canvas = surface.Panel:FindFirstChildWhichIsA("ScrollingFrame")
assert(canvas.CanvasSize.Y.Offset == 313, "response layout height")
for _, n in canvas:GetDescendants() do
	if n:IsA("TextLabel") then
		assert(n.TextFits, "response clipped " .. n.Text)
	end
end
move(nil)
local back = text(surface, "Back to search"):FindFirstAncestorWhichIsA("TextButton")
assert(back.BackgroundTransparency == 1, "hover leaked from previous header")
return {
	size = tostring(surface.AbsoluteSize),
	canvas = tostring(surface.Panel:FindFirstChildWhichIsA("ScrollingFrame").CanvasSize),
}
