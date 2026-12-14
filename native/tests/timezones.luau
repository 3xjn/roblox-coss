-- Exercise the variable-height timezone row in both virtual list adapters.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local examples = require(storage.Coss.generated.pickers)
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local function click(n)
	local p = n.AbsolutePosition + n.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
	mouse:SendMousePosition(p)
	task.wait(0.05)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.035)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.14)
end
local function get(n, name)
	return assert(n:FindFirstChild(name, true), n.Name .. " missing " .. name)
end
local function text(root, value)
	for _, node in root:GetDescendants() do
		if (node:IsA("TextLabel") or node:IsA("TextBox")) and node.Text == value then
			return node
		end
	end
	error(root.Name .. " missing " .. value)
end

local full = "(GMT-6) America/North Dakota/New Salem"
local checks = 0
for _, dark in { true, false } do
	for _, id in { "p-select-13", "p-combobox-16", "p-combobox-17" } do
		local select = id == "p-select-13"
		local list = if select then examples.selectExamples else examples.comboboxExamples
		for _, pair in list do
			if pair[1] ~= id then continue end
			root:render(e(provider, { dark = dark, viewport = 390 }, {
				Host = e("Frame", {
					Position = UDim2.fromOffset(390, 90),
					Size = UDim2.fromOffset(358, 90),
					BackgroundTransparency = 1,
				}, { [id .. tostring(dark)] = e(pair[2]) })
			}))
			task.wait(0.3)
			click(get(gui.Host, if id == "p-combobox-16" then "Editor" else "Trigger"))
			local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2))
			local items = get(overlay, "Items")
			items.CanvasPosition = Vector2.new(0, 1500)
			task.wait(0.25)
			local second = text(items, "Salem")
			local first = text(items, "(GMT-6) America/North Dakota/New")
			assert(second.AbsolutePosition.Y - first.AbsolutePosition.Y == 24, id .. " line spacing")
			assert(first.Parent.AbsoluteSize.Y == 56, id .. " row height")
			assert(#items:GetChildren() < 40, id .. " virtualization")
			click(second)
			text(gui.Host, full)
			checks += 1
		end
	end
end
assert(checks == 6)
root:unmount()
gui:Destroy()
return {checks = checks}
