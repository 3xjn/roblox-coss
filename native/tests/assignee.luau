-- Check the upstream member filter as one controlled group, including the
-- popup search, ordered summary badge, keyboard choice and clear button.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Provider = require(r.Coss).Provider
local example = assert(require(r.Coss.generated.pickers).Group23)
local gui = Instance.new("ScreenGui")
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.DisplayOrder = 40
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function click(n)
	local pos = n.AbsolutePosition + n.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	task.wait(0.06)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.04)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.16)
end
local function find(n, name)
	return assert(n:FindFirstChild(name, true), "missing " .. name)
end
local function text(n, value)
	for _, child in n:GetDescendants() do
		if child:IsA("TextLabel") and child.Text == value then
			return child
		end
	end
	error("missing text " .. value)
end
local function run()
	for _, width in { 1024, 390 } do
		root:render(e(Provider, { dark = width == 1024, viewport = width }, {
			Host = e("Frame", {
				Position = UDim2.fromOffset(120, 90),
				Size = UDim2.fromOffset(430, 70),
				BackgroundTransparency = 1,
			}, { [tostring(width)] = e(example) }),
		}))
		task.wait(0.3)
		local host = gui:WaitForChild("Host", 3)
		text(host, "Member")
		text(host, "Alex Chen")
		text(host, "+1")
		local trigger = find(host, "Trigger")
		click(trigger)
		local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2))
		local items = find(overlay, "Items")
		local editor = find(overlay, "Editor")
		assert(editor:IsFocused(), "focus")
		assert(find(items, "Alex Chen"):FindFirstChild("Selected"))
		assert(find(items, "Sarah Johnson"):FindFirstChild("Selected"))
		assert(not find(items, "Emma Davis"):FindFirstChild("Selected"))
		editor.Text = "missing member"
		task.wait(0.14)
		text(overlay, "No members found.")
		editor.Text = "davis"
		task.wait(0.15)
		assert(not items:FindFirstChild("Alex Chen") and items:FindFirstChild("Emma Davis"))
		mouse:SendKey(true, Enum.KeyCode.Return, false)
		task.wait(0.05)
		mouse:SendKey(false, Enum.KeyCode.Return, false)
		task.wait(0.18)
		assert(overlay.Parent and editor.Text == "" and editor:IsFocused(), "filtered choice")
		text(host, "+2")
		assert(find(items, "Emma Davis"):FindFirstChild("Selected"))
		click(find(items, "Alex Chen"))
		text(host, "Sarah Johnson")
		text(host, "+1")
		click(find(items, "Sarah Johnson"))
		text(host, "Emma Davis")
		assert(not host:FindFirstChild("badge", true))
		click(find(host, "RemoveFilter"))
		text(host, "Select")
		assert(not gui.Parent:FindFirstChild("CossOverlay"))
		click(trigger)
		local nextItems = find(assert(gui.Parent:WaitForChild("CossOverlay", 2)), "Items")
		assert(not nextItems:FindFirstChild("Selected", true), "clear left stale checks")
		for _, name in { "Marcus Williams", "Alex Chen", "Sarah Johnson", "Emma Davis", "James Miller" } do
			click(find(nextItems, name))
		end
		text(host, "Marcus Williams")
		text(host, "+4")
		click(trigger)
		assert(not gui.Parent:FindFirstChild("CossOverlay"))
	end
end
local ok, err = pcall(run)
root:unmount()
gui:Destroy()
assert(ok, err)
return "Member filter passed at both widths"
