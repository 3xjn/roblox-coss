-- Render the same selection in all four compiled modes in one desktop session.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local examples = require(storage.Coss.generated.pickers).comboboxExamples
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
local function render(dark, compact)
	local items = {}
	for _, id in { 9, 12, 14, 19, 20 } do
		local pair
		for _, entry in examples do
			if entry[1] == "p-combobox-" .. id then pair = entry break end
		end
		assert(pair[1] == "p-combobox-" .. id)
		local col = if id == 9 or id == 19 then 0 elseif id == 12 or id == 20 then 1 else 2
		items["Demo" .. id] = e("Frame", {
			Size = UDim2.fromOffset(256, 270),
			Position = UDim2.fromOffset(270 + col * 300, if id >= 19 then 380 else 90),
			BackgroundTransparency = 1,
		}, { e(pair[2]) })
	end
	root:render(e(provider, { dark = dark, viewport = if compact then 390 else 1024 }, items))
	task.wait(0.32)
end
render(true, false)
click(get(gui.Demo12, "Editor"))
for _, fruit in { "Apple", "Banana", "Orange", "Grape", "Strawberry", "Mango", "Pineapple", "Kiwi", "Peach", "Pear" } do
	local overlay = gui.Parent:WaitForChild("CossOverlay", 1)
	click(get(assert(overlay, "popup missing at " .. fruit), fruit))
end
click(gui.Demo14)
for _, dark in { true, false } do
	for _, compact in { false, true } do
		render(dark, compact)
		local field = get(gui.Demo12, "Control")
		local h = if compact then 164 else 116
		assert(field.AbsoluteSize.Y == h, "wrapped height " .. field.AbsoluteSize.Y)
		local editor = get(field, "Editor")
		assert(
			math.abs(editor.AbsolutePosition.Y - field.AbsolutePosition.Y - (if compact then 132 else 88)) <= 1,
			"editor row"
		)
		local button = get(gui.Demo12, "Submit")
		assert(button.AbsolutePosition.Y - field.AbsolutePosition.Y - h == 16, "submit gap")
		for i = 19, 20 do
			local demo = gui["Demo" .. i]
			local paul = get(demo, "Paul Smith")
			local expected = if not compact then "Paul Smith" elseif i == 19 then "Paul …" else "Paul Sm…"
			assert(get(paul, "Name").Text == expected, "truncation " .. get(paul, "Name").Text)
			assert(get(paul, "Remove").AbsolutePosition.X > get(paul, "Name").AbsolutePosition.X)
		end
	end
end
root:unmount()
gui:Destroy()
return { modes = 4, examples = 5 }
