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
click(gallery.Navigation.Sections.Pickers)
local function toggle()
	mouse:SendKey(true, Enum.KeyCode.LeftControl, false)
	mouse:SendKey(true, Enum.KeyCode.J, false)
	mouse:SendKey(false, Enum.KeyCode.J, false)
	mouse:SendKey(false, Enum.KeyCode.LeftControl, false)
	task.wait(0.2)
end
toggle()
local surface = overlay()
local field = surface:FindFirstChildWhichIsA("TextBox", true)
assert(field:IsFocused())
local function check(value, h)
	field.Text = value
	task.wait(0.15)
	assert(surface.AbsoluteSize == Vector2.new(576, h), value .. " size " .. tostring(surface.AbsoluteSize))
end
check("", 420)
check("lin", 172)
check("xyz", 164)
check("  Clipboard H  ", 172)
check("clipboard-h", 172)
text(surface, "Clipboard History")
toggle()
assert(not root:FindFirstChild("CossOverlay"))
click(assert(find(gallery.Pickers, "Command"):FindFirstChildWhichIsA("TextButton", true)))
surface = overlay()
move(nil)
task.wait(0.3)
return {
	position = tostring(surface.AbsolutePosition),
	size = tostring(surface.AbsoluteSize),
	canvas = tostring(surface.Panel.Items.CanvasSize),
	screen = tostring(workspace.CurrentCamera.ViewportSize),
}
