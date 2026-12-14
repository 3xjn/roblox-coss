--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.fields).fieldExamples
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender

local function click(node)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local checks = 0
local function away()
	mouse:SendMousePosition(Vector2.new(100, 450))
	task.wait(0.08)
end
local function tip(host, expected)
	local button = host:FindFirstChild("HintAnchor", true).Parent
	mouse:SendMousePosition(button.AbsolutePosition + inset + button.AbsoluteSize / 2)
	local layer = assert(game.Players.LocalPlayer.PlayerGui:WaitForChild("CossTooltip", 2), expected)
	assert(layer.Surface.Text == expected, layer.Surface.Text)
	away()
end
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	for _, pair in examples do
		local id = pair[1]
		if not table.find({ "p-field-4", "p-field-6", "p-input-group-19", "p-input-group-23", "p-group-12" }, id) then
			continue
		end
		away()
		local key = mode .. id
		root:render(
			e(
				Coss.Provider,
				{ dark = mode:find("dark") ~= nil, viewport = if mode:find("compact") then 390 else 1024 },
				{
					[key] = e("Frame", {
						Position = UDim2.fromOffset(245, 150),
						Size = UDim2.fromOffset(320, 230),
						BackgroundTransparency = 1,
					}, { Demo = e(pair[2]) }),
				}
			)
		)
		local host = assert(gui:WaitForChild(key, 4), key)
		task.wait(0.12)
		local box = assert(host:FindFirstChildWhichIsA("TextBox", true), key)
		if id == "p-group-12" then
			tip(host, "Voice Mode")
			local group = host:FindFirstChild("group", true)
			assert(
				group.AbsoluteSize.X == (if mode:find("wide") then 260 else 290),
				"composer width " .. group.AbsoluteSize.X
			)
		elseif id == "p-input-group-19" then
			local corners = host:FindFirstChild("input-group-addon", true):FindFirstChildOfClass("UICorner")
			assert(
				corners.TopLeftRadius.Offset == 10
					and corners.TopRightRadius.Offset == 10
					and corners.BottomLeftRadius.Offset == 0
					and corners.BottomRightRadius.Offset == 0,
				key .. " toolbar corners"
			)
			local list = {}
			for _, n in host:GetDescendants() do
				if n.Name == "Button" and n:IsA("TextButton") then
					table.insert(list, n)
				end
			end
			table.sort(list, function(a, b)
				return a.AbsolutePosition.X < b.AbsolutePosition.X
			end)
			assert(#list == 3, "format buttons " .. #list)
			box.Text = "Draft"
			for step, i in { 1, 2, 1, 2 } do
				click(list[i])
				away()
				local a = list[1].BackgroundTransparency < 1
				local b = list[2].BackgroundTransparency < 1
				assert(
					a == (step <= 2) and b == (step == 2 or step == 3),
					"format " .. step .. " " .. tostring(a) .. " " .. tostring(b)
				)
				assert(box.Text == "Draft", "draft lost")
			end
		elseif id == "p-input-group-23" then
			tip(host, "Voice search")
			click(box)
			box.Text = "a"
			task.wait(0.28)
			local function spinning()
				for _, n in host:GetDescendants() do
					if n.Name == "Icon" and n.Rotation ~= 0 then
						return n
					end
				end
			end
			local spinner = assert(spinning(), "spinner not mounted")
			local angle = spinner.Rotation
			box.Text = "ab"
			task.wait(0.31)
			assert(box:IsFocused() and spinner.Parent and spinner.Rotation ~= angle, "search did not restart")
			task.wait(0.31)
			assert(not spinning() and box.Text == "ab", "search did not settle")
			box.Text = "abc"
			task.wait(0.12)
			assert(spinning(), "no second spinner")
			box.Text = ""
			task.wait(0.12)
			assert(not spinning(), "clear")
			box:ReleaseFocus()
		else
			local field = host:FindFirstChild("field", true)
			local height = field.AbsoluteSize.Y
			click(box)
			box.Text = "abc@-invalid"
			box:ReleaseFocus(false)
			task.wait(0.1)
			assert(not host:FindFirstChild("field-error", true), "blur")
			click(box)
			box:ReleaseFocus(true)
			task.wait(0.15)
			local err = assert(host:FindFirstChild("field-error", true), key .. " missing email error")
			assert(
				err.Text == "Please enter a valid email address." and field.AbsoluteSize.Y == height + 24,
				key .. " invalid layout"
			)
			click(box)
			box.Text = "example+demo@site.test"
			task.wait(0.15)
			assert(box:IsFocused() and not err.Parent and field.AbsoluteSize.Y == height, key .. " correction")
			box:ReleaseFocus()
		end
		checks += 1
	end
end
root:unmount()
gui:Destroy()
return { checks = checks }
