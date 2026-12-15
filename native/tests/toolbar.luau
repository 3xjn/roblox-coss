-- Exercise the real toolbar row, including the composed Tooltip/Select trigger.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local demo = require(storage.Coss.generated.fields).Toolbar1
local provider = require(storage.Coss).Provider
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 81
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function hover(button)
	local p = if button then button.AbsolutePosition + button.AbsoluteSize / 2 + inset else Vector2.new(80, 470)
	mouse:SendMousePosition(p)
	task.wait(0.09)
	return p
end
local function click(button)
	local p = hover(button)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.05)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.14)
end
local function text(host, label)
	for _, n in host:GetDescendants() do
		if (n:IsA("TextLabel") or n:IsA("TextButton")) and n.Text == label then
			return n
		end
	end
	error("Missing " .. label)
end
local function check(compact)
	hover(nil)
	root:render(e(provider, { dark = not compact, viewport = if compact then 390 else 1024 }, {
		Host = e(
			"Frame",
			{ Position = UDim2.fromOffset(170, 160), Size = UDim2.fromOffset(550, 100), BackgroundTransparency = 1 },
			{
				[tostring(compact)] = e(demo),
			}
		),
	}))
	local host = assert(gui:WaitForChild("Host", 4))
	task.wait(0.2)
	local bar = assert(host:FindFirstChild("Toolbar", true), "toolbar")
	local view = assert(host:FindFirstChildWhichIsA("ScrollingFrame", true), "toolbar viewport")
	local width = if compact then 453 else 429
	assert(
		bar.AbsoluteSize == Vector2.new(width, if compact then 46 else 42),
		"default toolbar size " .. tostring(bar.AbsoluteSize)
	)
	local anchors = {}
	for _, n in bar:GetDescendants() do
		if n.Name == "HintAnchor" then
			table.insert(anchors, n.Parent)
		end
	end
	table.sort(anchors, function(a, b)
		return a.AbsolutePosition.X < b.AbsolutePosition.X
	end)
	assert(#anchors == 6, "missing composed tooltip " .. #anchors)
	local function alignment(index)
		hover(nil)
		for i = 1, 3 do
			assert((anchors[i].BackgroundTransparency < 1) == (index == i), "alignment " .. index .. " control " .. i)
		end
	end
	alignment(1)
	for i, label in
		{
			"Align left",
			"Align center",
			"Align right",
			"Format as currency",
			"Format as percent",
			"Select a different font",
		}
	do
		local button = anchors[i]
		hover(button)
		if i == 1 then
			assert(not playerGui:FindFirstChild("CossTooltip"), "tooltip opened early")
			task.wait(0.62)
		end
		local popup = playerGui:WaitForChild("CossTooltip", 1)
		if not popup then
			local p = button.AbsolutePosition + button.AbsoluteSize / 2
			local hits = playerGui:GetGuiObjectsAtPosition(p.X, p.Y)
			error(
				label
					.. " "
					.. tostring(compact)
					.. " "
					.. button:GetFullName()
					.. " "
					.. tostring(button.GuiState)
					.. " at "
					.. tostring(p)
					.. " top "
					.. (if hits[1] then hits[1]:GetFullName() else "none")
			)
		end
		local surface = assert(popup:WaitForChild("Surface", 1))
		assert(surface.Text == label, "wrong tooltip " .. surface.Text)
		assert(
			math.abs(button.AbsolutePosition.Y - surface.AbsolutePosition.Y - surface.AbsoluteSize.Y - 8) <= 1,
			"gap " .. label
		)
	end
	click(anchors[2])
	alignment(2)
	click(anchors[2])
	alignment(0)
	click(anchors[3])
	alignment(3)
	for _, font in { "Times New Roman", "Arial", "Helvetica" } do
		click(
			text(
				host,
				if font == "Times New Roman" then "Helvetica" elseif font == "Arial" then "Times New Roman" else "Arial"
			)
		)
		click(text(assert(playerGui:WaitForChild("CossOverlay", 1), "picker"), font))
		assert(not playerGui:FindFirstChild("CossOverlay"), "font picker still open")
		text(host, font)
		local expanded = if compact then 494 else 451
		assert(
			bar.AbsoluteSize.X == (if font == "Times New Roman" then expanded else width),
			"font reflow " .. font .. " " .. bar.AbsoluteSize.X
		)
		alignment(3)
	end
	host.Size = UDim2.fromOffset(280, 100)
	task.wait(0.1)
	assert(view.AbsoluteSize.X == 280 and view.AbsoluteCanvasSize.X == width, "narrow toolbar")
	view.CanvasPosition = Vector2.new(width - 280, 0)
	task.wait(0.1)
	local save = text(host, "Save")
	assert(save.AbsolutePosition.X + save.AbsoluteSize.X <= host.AbsolutePosition.X + 280, "clipped Save")
	click(save)
	alignment(3)
	-- The host survives the breakpoint switch, including imperative changes.
	host.Size = UDim2.fromOffset(550, 100)
end
local ok, err = pcall(function()
	check(false)
	check(true)
end)
root:unmount()
gui:Destroy()
assert(ok, err)
return { tooltips = 12, fontChanges = 6, alignments = 8 }
