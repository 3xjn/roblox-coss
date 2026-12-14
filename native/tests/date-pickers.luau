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
assert(#demos == 6)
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
			local value = find(trigger, "Value")
			assert(not value:FindFirstChild("Rim", true), id .. " duplicate inset shadow")
			local function expect(expected)
				assert(value.Text == expected, id .. " expected " .. expected .. " got " .. value.Text)
			end
			expect(if n == 4 then "December 14th, 2026" elseif range then "Pick a date range" else "Pick a date")
			assert(trigger.AbsoluteSize == Vector2.new(320, if width == 390 then 36 else 32), id)
			local function open()
				click(trigger)
				local popup = assert(gui.Parent:WaitForChild("DatePickerPopup", 2), id)
				local surface = find(popup, "Surface")
				assert(
					math.abs(surface.AbsolutePosition.X + surface.AbsoluteSize.X / 2 - trigger.AbsolutePosition.X - 160)
						< 2,
					id .. " placement"
				)
				local grid = find(surface, "Calendar")
				assert((grid:FindFirstChild("Month2", true) ~= nil) == (n == 9), id .. " months")
				assert(grid.AbsolutePosition - surface.AbsolutePosition == Vector2.new(9, 9), id .. " padding")
				return grid, find(grid, "Month1")
			end
			local grid, month = open()
			assert(find(month, "Heading").Text == "December 2026")
			local function day(d)
				local cell = find(month, "Cell" .. (d + 2))
				assert(cell.Text == tostring(d))
				click(cell)
				assert((gui.Parent:FindFirstChild("DatePickerPopup") == nil) == (n == 6), id .. " close behavior")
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
