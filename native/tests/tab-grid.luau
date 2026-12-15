-- Fresh disposable Play session only. The runner injects the theme and cell geometry.
-- SETTINGS
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local e = React.createElement
local theme = require(r.Coss.styles).themes[mode]
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 50
gui.ScreenInsets = Enum.ScreenInsets.None
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local items = {}
local selections = require(r.Coss.generated.selections)
local examples = if skeletons then require(r.Coss.generated.actions).skeletonExamples elseif calendars then require(r.Coss.generated.calendars).calendarExamples elseif avatars then require(r.Coss.generated.avatars).avatarExamples elseif actions
	then require(r.Coss.generated.actions).actionExamples
	elseif cards then require(r.Coss.generated.fields).cardExamples
	elseif content then selections.contentExamples
	elseif gauges then selections.gaugeExamples
	elseif sliders then selections.sliderExamples
	elseif checks then selections.checkExamples
	elseif radios then selections.radioExamples
	elseif groups then selections.groupExamples
	elseif binary then selections.binaryExamples
	elseif accordion then selections.accordionExamples
	elseif flights then require(r.Coss.generated.joined).flightExamples
	elseif routes then require(r.Coss.generated.joined).routeExamples
	elseif joined then require(r.Coss.generated.joined).joinedExamples
	elseif numbers then require(r.Coss.generated.fields).quantityExamples
	elseif otp then require(r.Coss.generated.fields).otpExamples
	elseif fields then require(r.Coss.generated.fields).fieldExamples
	else selections.tabExamples
local byName = {}
for _, pair in examples do
	byName[pair[1]] = pair[2]
end
if calendars then
  for _,pair in require(r.Coss.generated.calendars).datePickerExamples do
    byName[pair[1]]=pair[2]
  end
end
if mixed then
	local editors = require(r.Coss.generated.fields)
	local overlays = require(r.Coss.generated.examples)
	byName["p-input-5"] = editors.Input5
	byName["p-toolbar-1"] = editors.Toolbar1
	byName["p-group-23"] = require(r.Coss.generated.pickers).Group23
	byName["p-drawer-13"] = overlays.PDrawer13
	byName["p-drawer-14"] = overlays.PDrawer14
end
if wrappers then
	local pickers = require(r.Coss.generated.pickers)
	for _, group in
		{
			pickers.autocompleteExamples,
			pickers.comboboxExamples,
			pickers.selectExamples,
			selections.binaryExamples,
			selections.checkExamples,
			selections.radioExamples,
			selections.sliderExamples,
			require(r.Coss.generated.fields).quantityExamples,
		}
	do
		for _, pair in group do
			byName[pair[1]] = pair[2]
		end
	end
end
for i, cell in cells do
	assert(byName[cell.name], cell.name)
	items[cell.key] = e("Frame", {
		Size = UDim2.fromOffset(w - (if sliders or gauges or content then 40 elseif fields then 24 else 0), h),
		Position = UDim2.fromOffset(
			left + (if sliders or gauges or content then 20 elseif fields then 12 else 0) + ((i - 1) % columns) * w,
			top - sliceY
				+ (if sliders or gauges or content then 20 elseif fields then 4 else 0)
				+ math.floor((i - 1) / columns) * h
		),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
	}, { if calendars then e(require(r.Coss.DateGrid).CalendarToday.Provider,{value=DateTime.fromUniversalTime(2026,12,14)},{e(require(r.Coss.DateGrid).CalendarRandom.Provider,{value=function() return 0.5 end},{e(byName[cell.name])})}) else e(byName[cell.name]) })
end
root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = viewport }, {
	Canvas = e(
		"Frame",
		{ Size = UDim2.fromScale(1, 1), BorderSizePixel = 0, BackgroundColor3 = theme.body.surface.BackgroundColor3 },
		items
	),
}))
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
mouse:SendMousePosition(Vector2.new(48, 180))
task.wait(if gauges then 0.3 else 0.9)
local canvas = gui:WaitForChild("Canvas", 3)
assert(
	canvas.AbsoluteSize.X >= left + w * columns and canvas.AbsoluteSize.Y >= top + sliceHeight,
	tostring(canvas.AbsoluteSize)
)
if cells[1].expanded ~= nil then
	for _, cell in cells do
		local host = canvas[cell.key]
		if cell.expanded then
			local trigger = assert(host:FindFirstChild("Trigger", true))
			local p = trigger.AbsolutePosition - canvas.AbsolutePosition + trigger.AbsoluteSize / 2
			mouse:SendMousePosition(p)
			task.wait(0.04)
			mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
			task.wait(0.04)
			mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
			task.wait(0.05)
			local h = host:FindFirstChild("collapsible-panel", true).AbsoluteSize.Y
			assert(h > 0 and h < cell.panel, cell.key .. " skipped animation " .. h)
		end
	end
	mouse:SendMousePosition(Vector2.new(48, 180))
	task.wait(0.35)
	for _, cell in cells do
		local host = canvas[cell.key]
		local panel = assert(host:FindFirstChild("collapsible-panel", true))
		local height = host:FindFirstChild("Content", true).AbsoluteSize.Y
		assert(height == cell.height, cell.key .. " height " .. height .. " expected " .. cell.height)
		assert(
			panel.Visible == cell.expanded and panel.AbsoluteSize.Y == (if cell.expanded then cell.panel else 0),
			cell.key
		)
		assert(
			host:FindFirstChild("Chevron", true).Rotation == (if cell.expanded then 180 else 0),
			cell.key .. " chevron"
		)
	end
end
if cells[1].path then
	for _, cell in cells do
		local host = canvas[cell.key]
		for _, index in cell.path do
			local b = host:FindFirstChild("Item" .. (index + 1), true)
			local p = b.AbsolutePosition - canvas.AbsolutePosition + b.AbsoluteSize / 2
			mouse:SendMousePosition(p)
			task.wait(0.03)
			mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
			task.wait(0.03)
			mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
			task.wait(0.04)
		end
	end
	mouse:SendMousePosition(Vector2.new(48, 180))
	task.wait(0.35)
	for _, cell in cells do
		if checks then
			for i, expected in cell.marks do
				local b = canvas[cell.key]:FindFirstChild("Item" .. i, true)
				assert(
					(b:FindFirstChild("Check", true) ~= nil) == (expected == "true")
						and (b:FindFirstChild("Mixed", true) ~= nil) == (expected == "mixed"),
					cell.key
				)
			end
			continue
		end
		for i, fade in cell.paint do
			local b = canvas[cell.key]:FindFirstChild("Item" .. i, true)
			assert(
				math.abs((b:FindFirstChild("Fill") or b).BackgroundTransparency - fade) < 0.01,
				"Studio state mismatch "
					.. cell.key
					.. " button "
					.. i
					.. " expected "
					.. fade
					.. " got "
					.. (b:FindFirstChild("Fill") or b).BackgroundTransparency
			)
		end
	end
end
for name in items do
	if content then
		assert(canvas[name]:FindFirstChild("Content", true), name)
	elseif gauges then
		assert(canvas[name]:FindFirstChild("Indicator", true), name)
	elseif sliders then
		assert(canvas[name]:FindFirstChild("Track1", true), name)
	elseif radios or checks then
		assert(canvas[name]:FindFirstChild("Item2", true), name)
	elseif groups then
		assert(canvas[name]:FindFirstChild("Item3", true), name)
	elseif binary then
		assert(canvas[name]:FindFirstChild("Hit", true), name)
	elseif accordion then
		assert(canvas[name]:FindFirstChild("Trigger", true), name)
	elseif calendars and name:match("^p%-date%-picker%-") then
		assert(canvas[name]:FindFirstChild("DateTrigger",true),name)
	elseif calendars and name == "p-calendar-24" then
		assert(canvas[name]:FindFirstChild("Price", true).Text == "$140", name)
		assert(not canvas[name]:FindFirstChild("Today", true), name)
	elseif calendars then
		local controlled = name == "p-calendar-15" or name == "p-calendar-16"
		assert(canvas[name]:FindFirstChild(if controlled then "Reset" else "Today", true), name)
	elseif avatars then
		assert(canvas[name]:FindFirstChild("avatar-image",true) or canvas[name]:FindFirstChild("avatar-fallback",true),name)
	elseif skeletons then
		assert(canvas[name]:FindFirstChildWhichIsA("UIGradient", true), name)
	elseif actions then
		assert(canvas[name]:FindFirstChild(name == "p-spinner-1" and "Icon" or "Button1", true), name)
	elseif wrappers then
		assert(#canvas[name]:GetDescendants() > 2, name)
	elseif routes or joined then
		assert(
			canvas[name]:FindFirstChildWhichIsA("GuiButton", true)
				or canvas[name]:FindFirstChildWhichIsA("TextBox", true),
			name
		)
	elseif cards then
		assert(canvas[name]:FindFirstChild("card", true), name)
		local marker = if name == "p-card-11" then "empty-title"
			elseif name == "p-card-2" or name == "p-card-3" then "Mask"
			else "Trigger"
		assert(canvas[name]:FindFirstChild(marker, true), name)
	elseif mixed and name ~= "p-composer-13" then
		local marker = ({
			["p-input-5"] = "Filename",
			["p-toolbar-1"] = "Toolbar",
			["p-drawer-14"] = "SwipeArea",
			["p-group-23"] = "RemoveFilter",
		})[name]
		if marker then
			assert(canvas[name]:FindFirstChild(marker, true), name)
		else
			assert(name == "p-drawer-13" and canvas[name]:FindFirstChildWhichIsA("GuiButton", true), name)
		end
	elseif fields then
		assert(canvas[name]:FindFirstChildWhichIsA("TextBox", true), name)
	else
		assert(canvas[name].tabs["tabs-content"].p.Text ~= "", name)
	end
end
return { viewport = tostring(canvas.AbsoluteSize), count = #canvas:GetChildren() }
