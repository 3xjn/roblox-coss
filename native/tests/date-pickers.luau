-- Drive the real trigger, portal and day buttons against the browser capture date.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local demos = require(r.Coss.generated.calendars).datePickerExamples
local today = require(r.Coss.DateGrid).CalendarToday
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local frame = game:GetService("RunService").PreRender
local inset = game:GetService("GuiService"):GetGuiInset()
local clicks = 0
local function tap(point)
	mouse:SendMousePosition(point)
	frame:Wait()
	mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.12)
	clicks += 1
end
local function click(n)
	tap(n.AbsolutePosition + n.AbsoluteSize / 2 + inset)
end
local function find(n, name)
	return assert(n:FindFirstChild(name, true), n.Name .. " missing " .. name)
end
local function close()
	tap(Vector2.new(90, 300))
	assert(not gui.Parent:FindFirstChild("DatePickerPopup"), "outside press did not dismiss")
end
local cases = 0
local function editorWithText(parent, value)
	for _, node in parent:GetDescendants() do
		if node:IsA("TextBox") and node.Text == value then
			return node
		end
	end
	error("missing calendar input " .. value)
end
local function chooseCaption(parent, from, to)
	local box = editorWithText(parent, from)
	click(box)
	local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), "caption list wasn't opened")
	box.Text = "zzz"
	task.wait(0.12)
	assert(find(overlay, "Message").Text == "No items found.", "empty search")
	box.Text = to
	task.wait(0.12)
	click(find(overlay, to))
	assert(not overlay.Parent, "caption list stayed open")
	return editorWithText(parent, to)
end
assert(#demos == 9)
for _, width in { 1024, 390 } do
	for _, dark in { true, false } do
		for _, pair in demos do
			local id = pair[1]
			local n = tonumber(id:match("%d+$"))
			local range = n == 2 or n == 9
			local key = id .. width .. tostring(dark)
			root:render(e(Coss.Provider, { dark = dark, viewport = width }, {
				[key] = e("Frame", {
					Position = UDim2.fromOffset(320, 80),
					Size = UDim2.fromOffset(320, 48),
					BackgroundTransparency = 1,
				}, { e(today.Provider, { value = DateTime.fromUniversalTime(2026, 12, 14) }, { e(pair[2]) }) }),
			}))
			local host = assert(gui:WaitForChild(key, 5), id)
			frame:Wait()
			local trigger = find(host, "DateTrigger")
			local value = if n == 5
				then assert(host:FindFirstChildWhichIsA("TextBox", true))
				else find(trigger, "Value")
			assert(not value:FindFirstChild("Rim", true), id .. " duplicate inset shadow")
			local function expect(expected)
				assert(value.Text == expected, id .. " expected " .. expected .. " got " .. value.Text)
			end
			expect(
				if n == 5
					then ""
					elseif n == 7 then "Pick dates"
					elseif n == 4 then "December 14th, 2026"
					elseif range then "Pick a date range"
					else "Pick a date"
			)
			assert(
				(if n == 5 then find(host, "DateField") else trigger).AbsoluteSize
					== Vector2.new(
						if n == 3 then (if width == 390 then 128 else 116) else 320,
						if width == 390 then 36 else 32
					),
				id
			)
			local function open()
				click(if n == 3 then find(host, "LabelHit") else trigger)
				local popup = assert(gui.Parent:WaitForChild("DatePickerPopup", 2), id)
				local surface = find(popup, "Surface")
				assert(
					math.abs(
						if n == 5
							then surface.AbsolutePosition.X - host.AbsolutePosition.X
							else surface.AbsolutePosition.X
								+ surface.AbsoluteSize.X / 2
								- trigger.AbsolutePosition.X
								- trigger.AbsoluteSize.X / 2
					) < 2,
					id .. " placement"
				)
				local grid = find(surface, "Calendar")
				assert((grid:FindFirstChild("Month2", true) ~= nil) == (n == 9), id .. " months")
				assert(grid.AbsolutePosition - surface.AbsolutePosition == Vector2.new(9, 9), id .. " padding")
				return grid, find(grid, "Month1")
			end
			local grid, month = open()
			if n == 3 then
				assert(find(host, "FieldLabel").Text == "Start date")
				assert(not find(grid, "Next").Interactable, "current month limit")
				chooseCaption(month, "2026", "2024")
				chooseCaption(month, "Dec", "Feb")
				expect("Pick a date")
				click(find(month, "Cell33"))
				expect("February 29th, 2024")
				assert(
					trigger.AbsoluteSize.X > 145 and trigger.AbsoluteSize.X < 260,
					"date width " .. trigger.AbsoluteSize.X
				)
				close()
				grid, month = open()
				editorWithText(month, "2024")
				editorWithText(month, "Feb")
				close()
				cases += 1
				continue
			end
			assert(find(month, "Heading").Text == "December 2026")
			local function day(d)
				local cell = find(month, "Cell" .. (d + 2))
				assert(cell.Text == tostring(d))
				click(cell)
				assert((gui.Parent:FindFirstChild("DatePickerPopup") == nil) == (n == 6), id .. " close behavior")
			end
			if n == 5 then
				day(14)
				expect("12/14/2026")
				day(14)
				expect("")
				close()
				click(value)
				assert(value:IsFocused() and not gui.Parent:FindFirstChild("DatePickerPopup"), "input focus")
				value.Text = "2024-02-29"
				task.wait(0.12)
				value:ReleaseFocus()
				task.wait(0.12)
				expect("02/29/2024")
				grid, month = open()
				assert(find(month, "Heading").Text == "February 2024", "typed navigation")
				click(find(month, "Cell33"))
				expect("")
				close()
				cases += 1
				continue
			elseif n == 7 then
				for _, d in { 14, 1, 3, 8, 5 } do
					day(d)
				end
				local function badges(texts)
					for i, text in texts do
						local label = find(trigger, "Badge" .. (i - 1))
						assert(label.Text == text, label.Text .. " expected " .. text)
					end
				end
				badges({ "Dec 14", "Dec 1", "Dec 3", "+2" })
				local first, last = find(trigger, "Badge0"), find(trigger, "Badge3")
				assert(first.AbsolutePosition.Y == last.AbsolutePosition.Y, "unexpected wrap")
				host.Size = UDim2.fromOffset(157, 48)
				task.wait(0.1)
				assert(last.AbsolutePosition.Y > first.AbsolutePosition.Y, "badges did not wrap")
				host.Size = UDim2.fromOffset(320, 48)
				task.wait(0.1)
				assert(last.AbsolutePosition.Y == first.AbsolutePosition.Y, "badges stayed wrapped")
				day(1)
				badges({ "Dec 14", "Dec 3", "Dec 8", "+1" })
				close()
				grid, month = open()
				for _, d in { 14, 3, 8, 5 } do
					day(d)
				end
				assert(find(trigger, "Value").Text == "Pick dates", "empty multi")
				close()
				cases += 1
				continue
			end
			if n == 4 then
				day(14)
				expect("Pick a date")
				click(find(grid, "Preset3"))
				expect("December 21st, 2026")
			end
			day(1)
			if range then
				expect("Dec 01, 2026 - Dec 01, 2026")
				day(14)
				expect("Dec 01, 2026 - Dec 14, 2026")
			else
				expect("December 1st, 2026")
				if n == 6 then
					grid, month = open()
				end
				day(12)
				expect("December 12th, 2026")
			end
			if n == 6 then
				grid, month = open()
			end
			click(find(grid, "Next"))
			assert(find(month, "Heading").Text ~= "December 2026", id .. " navigate")
			close()
			grid, month = open()
			if n == 4 then
				assert(find(month, "Heading").Text == "January 2027", id .. " controlled month")
				click(find(grid, "Previous"))
			end
			assert(find(month, "Heading").Text == "December 2026", id .. " reopen")
			if range then
				day(1)
			end
			day(if range then 1 else 12)
			expect(if range then "Pick a date range" else "Pick a date")
			if n ~= 6 then
				close()
			end
			cases += 1
		end
	end
end
root:unmount()
gui:Destroy()
return { cases = cases, clicks = clicks }
