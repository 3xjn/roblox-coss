-- Run in a fresh Play session. Each mode starts with a fresh component tree.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local demos = require(r.Coss.generated.calendars).calendarExamples
local today = require(r.Coss.DateGrid).CalendarToday
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local frame = game:GetService("RunService").PreRender
local inset = game:GetService("GuiService"):GetGuiInset()
local function center(n)
	return n.AbsolutePosition + n.AbsoluteSize / 2 + inset
end
local function click(n)
	local p = center(n)
	mouse:SendMousePosition(p)
	frame:Wait()
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local function find(n, name)
	return assert(n:FindFirstChild(name, true), n.Name .. " missing " .. name)
end
local checks, clicks = 0, 0
local timing = {}
local function benchmark(month)
	for _, hover in { false, true } do
		local t, sum = {}, 0
		for i = 1, 180 do
			local pos = center(find(month, "Cell" .. (i % 28 + 3)))
			mouse:SendMousePosition(if hover then pos else Vector2.new(110, pos.Y))
			local dt = frame:Wait() * 1000
			t[i] = dt
			sum += dt
		end
		table.sort(t)
		timing[if hover then "hover" else "outside"] = { fps = math.round(180000 / sum), p95 = t[171], max = t[180] }
	end
end
local function tap(n)
	click(n)
	mouse:SendMousePosition(Vector2.new(100, 140))
	task.wait(0.055)
	clicks += 1
end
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
	tap(box)
	local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), "caption list wasn't opened")
	box.Text = "zzz"
	task.wait(0.12)
	assert(find(overlay, "Message").Text == "No items found.", "empty search")
	box.Text = to
	task.wait(0.12)
	tap(find(overlay, to))
	assert(not overlay.Parent, "caption list stayed open")
	return editorWithText(parent, to)
end
local function chooseSelect(parent, from, to, first, expected)
	for _, node in parent:GetDescendants() do
		if node:IsA("TextLabel") and node.Text == from and node.Parent.Name == "Trigger" then
			local trigger = node.Parent
			tap(trigger)
			local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), "missing Select popup")
			if first then
				find(overlay, "Items").CanvasPosition = Vector2.zero
				task.wait(0.12)
			end
			for _, option in overlay:GetDescendants() do
				if option:IsA("TextLabel") and option.Text == to then
					tap(option.Parent)
					assert(not overlay.Parent, "Select popup stayed open")
					assert(find(trigger, "Value").Text == (expected or to), "Select value didn't update")
					return
				end
			end
			error("missing Select option " .. to)
		end
	end
	error("missing Select trigger " .. from)
end
assert(#demos == 25)
for _, viewport in { 1024, 390, 700 } do
	for _, dark in { true, false } do
		for _, pair in demos do
			local id = pair[1]
			local no = tonumber(id:match("%d+$"))
			if viewport == 700 and no ~= 23 and no ~= 24 then
				continue
			end
			local chosen
			local draws = 0
			root:render(e(Coss.Provider, { dark = dark, viewport = viewport }, {
				Host = e("Frame", {
					Position = UDim2.fromOffset(210, if no == 21 then 60 else 96),
					Size = UDim2.fromOffset(900, 500),
					BackgroundTransparency = 1,
				}, {
					[id .. viewport .. tostring(dark)] = e(
						today.Provider,
						{ value = DateTime.fromUniversalTime(2026, 12, 14) },
						{
							if no == 24
								then e(require(r.Coss.DateGrid).CalendarRandom.Provider, {
									value = function()
										draws += 1
										return (if draws % 2 == 1 then 19.5 else 20.5) / 121
									end,
								}, { e(pair[2]) })
								else e(
									pair[2],
									if no == 25
										then {
											onSelect = function(d)
												chosen = d:ToUniversalTime()
											end,
										}
										else nil
								),
						}
					),
				}),
			}))
			task.wait(0.19)
			local host = gui:WaitForChild("Host", 3)
			local month = find(host, "Month1")
			if no == 24 then
				local second = find(host, "Month2")
				local past = find(month, "Cell15")
				local selected = find(month, "Cell16")
				local nextDay = find(month, "Cell17")
				assert(not past.Interactable and not past:FindFirstChild("Price", true), "past day priced")
				assert(not selected:FindFirstChild("Today", true), "unexpected today marker")
				assert(find(selected, "Day").Text == "14" and find(selected, "Price").Text == "$99", "today price")
				assert(find(nextDay, "Price").Text == "$100", "threshold")
				assert(not month:FindFirstChild("Cell1", true), "outside day shown")
				assert(
					second.AbsolutePosition.Y - month.AbsolutePosition.Y
						== (if viewport == 390 then 406 elseif viewport == 700 then 394 else 0),
					"price layout"
				)
				local baseDraws = draws
				assert(baseDraws >= 180)
				local lowSelected = find(selected, "Price").TextColor3
				local regular = find(nextDay, "Price").TextColor3
				tap(nextDay)
				assert(find(nextDay, "Price").TextTransparency > 0.25, "selected price opacity")
				assert(
					find(selected, "Price").TextColor3 ~= regular and find(selected, "Price").TextColor3 ~= lowSelected,
					"discount"
				)
				tap(find(host, "Next"))
				assert(find(month, "Heading").Text == "February 2027")
				assert(
					find(host, "Calendar").AbsoluteSize.Y
						== (if viewport == 390 then 780 elseif viewport == 700 then 756 else 362),
					"empty weeks"
				)
				tap(find(host, "Next"))
				tap(find(host, "Next"))
				assert(find(month, "Heading").Text == "June 2027")
				assert(
					find(month, "Cell13").Interactable and not find(month, "Cell14").Interactable,
					"180-day boundary"
				)
				for _ = 1, 3 do
					tap(find(host, "Previous"))
				end
				assert(find(find(month, "Cell17"), "Price").Text == "$100" and draws == baseDraws, "prices regenerated")
				checks += 1
				continue
			end
			if no == 19 then
				local list = find(host, "Viewport")
				local heading = find(list, "AppointmentHeading")
				assert(heading.Text == "Monday, 14", heading.Text)
				assert(not find(month, "Cell15").Interactable, "past day enabled")
				assert(find(month, "Cell16").Interactable, "today disabled")
				assert(not find(list, "09:00").Interactable, "unavailable time enabled")
				local first = find(list, "10:00")
				local second = find(list, "10:30")
				assert((first.AbsolutePosition.Y == second.AbsolutePosition.Y) == (viewport == 390))
				local idle = first.BackgroundTransparency
				local bg = first.BackgroundColor3
				local function marked(slot)
					return slot.BackgroundTransparency ~= idle or slot.BackgroundColor3 ~= bg
				end
				tap(first)
				assert(marked(first), "time not selected")
				tap(second)
				assert(not marked(first) and marked(second), "multiple times selected")
				tap(second)
				assert(not marked(second), "cannot clear time")
				list.CanvasPosition = Vector2.new(0, list.AbsoluteCanvasSize.Y)
				task.wait(0.12)
				local last = find(list, "17:30")
				tap(last)
				assert(marked(last), "last time not selectable")
				tap(find(month, "Cell17"))
				assert(heading.Text == "Tuesday, 15", heading.Text)
				assert(list.CanvasPosition.Y > 0 and not marked(find(list, "17:30")), "day reset")
				checks += 1
				continue
			end
			if no == 25 then
				local editor = editorWithText(host, "12:00")
				local function typeValue(text)
					editor.Text = text
					task.wait(0.15)
				end
				tap(editor)
				local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), "missing times")
				find(overlay, "00:00")
				assert(not overlay:FindFirstChild("23:45", true), "times not virtualized")
				typeValue("61")
				assert(not overlay:FindFirstChild("00:00", true), "time filter not applied")
				tap(find(overlay, "06:15"))
				assert(
					editor.Text == "06:15" and chosen.Hour == 6 and chosen.Minute == 15,
					"time choice " .. editor.Text
				)
				tap(editor)
				typeValue("215")
				assert(editor.Text == "2:15", "live formatting " .. editor.Text)
				tap(find(month, "Cell17"))
				assert(editor.Text == "02:15", "blur normalization " .. editor.Text)
				assert(chosen.Day == 15 and chosen.Hour == 2 and chosen.Minute == 15, "day lost time")
				tap(editor)
				typeValue("2357")
				assert(editor.Text == "23:57" and chosen.Hour == 23 and chosen.Minute == 57, "custom time")
				assert(not gui.Parent:FindFirstChild("CossOverlay"), "empty time popup")
				typeValue("9999")
				editor:ReleaseFocus()
				task.wait(0.1)
				assert(editor.Text == "23:57", "invalid time did not revert")
				checks += 1
				continue
			end
			if no == 4 then
				local function checkCaption()
					local buttons = {}
					for _, n in month:GetDescendants() do
						if n.Name == "Trigger" and n:IsA("TextButton") then
							table.insert(buttons, n)
						end
					end
					assert(#buttons == 2)
					table.sort(buttons, function(a, b)
						return a.AbsolutePosition.X < b.AbsolutePosition.X
					end)
					local left = buttons[1].AbsolutePosition.X
					local right = buttons[2].AbsolutePosition.X + buttons[2].AbsoluteSize.X
					assert(math.abs((right + left) / 2 - center(month).X + inset.X) == 0, "caption not centered")
					assert(
						math.abs(buttons[2].AbsolutePosition.X - left - buttons[1].AbsoluteSize.X - 6) == 0,
						"caption gap"
					)
					return buttons[1].AbsoluteSize.X
				end
				local december = checkCaption()
				chooseSelect(month, "Dec", "Jul")
				assert(checkCaption() < december, "month did not resize")
				chooseSelect(month, "2026", "1930", true)
				chooseSelect(month, "Jul", "Jan")
				assert(not find(host, "Previous").Interactable, "lower bound")
				tap(find(host, "Next"))
				chooseSelect(month, "Feb", "Dec")
				local year = find(month, "Trigger")
				for _, n in month:GetDescendants() do
					if n:IsA("TextLabel") and n.Text == "1930" then
						year = n.Parent
					end
				end
				tap(year)
				local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2))
				local items = find(overlay, "Items")
				items.CanvasPosition = Vector2.new(0, items.AbsoluteCanvasSize.Y)
				task.wait(0.15)
				tap(find(items, "Option101"))
				assert(not overlay.Parent and not find(host, "Next").Interactable, "upper bound")
				checkCaption()
				checks += 1
				continue
			end
			if no == 5 or no == 14 then
				chooseSelect(month, "Dec", "Nov")
				chooseSelect(month, "2026", "2025")
				assert(find(month, "Cell7").Text == "1", id .. " November 2025")
				if no == 14 then
					chooseSelect(month, "2025", "1980", true)
					chooseSelect(month, "Nov", "Jan", true, "Jul")
					assert(not host:FindFirstChild("Previous", true) and not host:FindFirstChild("Next", true))
				else
					tap(find(host, "Next"))
					chooseSelect(month, "Dec", "Nov")
				end
				checks += 1
				continue
			end
			if no == 6 or no == 13 then
				chooseCaption(month, "2026", "2030")
				assert(not find(host, "Next").Interactable, id .. " upper limit")
				chooseCaption(month, "2030", "1930")
				if no == 6 then
					chooseCaption(month, "Dec", "Jan")
					assert(not find(host, "Previous").Interactable, id .. " lower limit")
					tap(find(host, "Next"))
					editorWithText(month, "Feb")
				else
					assert(find(month, "MonthName").Text == "Dec")
					tap(find(host, "Previous"))
					assert(find(month, "MonthName").Text == "Nov")
				end
				checks += 1
				continue
			end
			local title = find(month, "Heading")
			if no == 15 or no == 16 then
				assert(title.Text == "November 2026", id .. " initial month")
				local selected = find(month, "Cell16")
				assert(selected.Text == "16" and selected.BackgroundTransparency < 0.01)
				local reset = find(host, "Reset")
				assert(reset.Text == (if no == 15 then "Current month" else "Today"))
				tap(reset)
				assert(title.Text == "December 2026", id .. " reset")
				assert((selected.BackgroundTransparency < 0.01) == (no == 16), id .. " reset selection")
				tap(find(host, "Previous"))
				assert((selected.BackgroundTransparency < 0.01) == (no == 15), id .. " previous selection")
				tap(reset)
			end
			assert(title.Text == "December 2026", id .. " caption " .. title.Text)
			local function day(d)
				return assert(
					month:FindFirstChild("Cell" .. (d + 2), true),
					id .. " " .. viewport .. " missing day " .. d
				)
			end
			local function marked(d)
				return day(d).BackgroundTransparency < 0.01
			end
			assert(day(14).Text == "14" and find(day(14), "Today"), id .. " today")
			if no == 1 and viewport == 1024 and dark then
				benchmark(month)
			end
			if no == 20 or no == 21 then
				local range = no == 21
				local first = find(host, "Preset0")
				assert(first.TextXAlignment == Enum.TextXAlignment.Left, id .. " preset alignment")
				if viewport < 640 then
					assert(
						first.AbsolutePosition.Y >= day(28).AbsolutePosition.Y + day(28).AbsoluteSize.Y,
						id .. " below grid"
					)
				else
					assert(
						first.AbsolutePosition.X + first.AbsoluteSize.X <= day(1).AbsolutePosition.X,
						id .. " beside grid"
					)
				end
				assert(not day(15).Interactable and day(14).Interactable, id .. " future limit")
				assert(marked(14) and marked(8) == range, id .. " initial")
				local function preset(i)
					tap(find(host, "Preset" .. i))
				end
				preset(1)
				assert(marked(13) and not marked(14), id .. " yesterday")
				tap(day(13))
				assert(marked(13), id .. " guarded clear")
				preset(2)
				assert(marked(if range then 8 else 7), id .. " week")
				if range then
					preset(3)
					assert(marked(14) and day(1).BackgroundTransparency < 1, id .. " 30 days")
					preset(4)
					assert(marked(1) and marked(14), id .. " month to date")
					preset(6)
					assert(marked(14) and day(1).BackgroundTransparency < 1, id .. " year to date")
				end
				preset(if range then 5 else 3)
				assert(title.Text == "November 2026", id .. " last month")
				preset(if range then 7 else 4)
				assert(title.Text == "December 2025", id .. " last year")
				preset(0)
				assert(title.Text == "December 2026" and marked(14), id .. " today")
			elseif no == 7 then
				assert(
					not day(14).Interactable and not day(19).Interactable and not day(29).Interactable,
					id .. " exclusions"
				)
				tap(day(18))
				assert(marked(18), id .. " start")
				tap(day(21))
				assert(not marked(18) and marked(21), id .. " exclude weekend")
			elseif no == 8 then
				assert(marked(16) and marked(20) and marked(22), id .. " initial set")
				tap(day(16))
				tap(day(14))
				assert(not marked(16) and marked(14) and marked(20), id .. " multi")
			elseif no == 3 or no == 10 or no == 22 or no == 23 then
				assert(marked(14) and day(15).BackgroundTransparency < 1, id .. " range")
				tap(day(16))
				assert(marked(14) and marked(16) and not marked(17), id .. " change range")
				tap(day(16))
				assert(not marked(14) and marked(16), id .. " collapse")
				tap(day(16))
				assert(not marked(16), id .. " clear")
				if no == 22 or no == 23 then
					assert(not month:FindFirstChild("Cell1", true), id .. " outside")
					local second = find(host, "Month2")
					assert(find(second, "Heading").Text == "January 2027")
					assert(
						(second.AbsolutePosition.Y > month.AbsolutePosition.Y)
							== (viewport < 640 or no == 23 and viewport < 768),
						id .. " orientation"
					)
				end
			else
				assert(marked(14) == (no ~= 15), id .. " initial")
				if no == 17 or no == 18 then
					local editor = find(host, "Editor")
					assert(editor.Text == (if no == 17 then "12/14/2026" else "12:00:00 PM"), editor.Text)
					tap(find(host, "Focus"))
					assert(editor:IsFocused(), id .. " label focus")
					if no == 17 then
						editor.Text = "2025-02-29"
						task.wait(0.1)
						assert(title.Text == "December 2026", "invalid leap day")
						editor.Text = "2024-02-29"
						task.wait(0.1)
						assert(title.Text == "February 2024", title.Text)
						editor.Text = "12/14/2026"
					else
						editor.Text = "23:01:59"
					end
					task.wait(0.1)
					editor:ReleaseFocus()
					task.wait(0.1)
					assert(title.Text == "December 2026" and marked(14))
					assert(editor.Text == (if no == 17 then "12/14/2026" else "11:01:59 PM"), editor.Text)
				end
				tap(day(18))
				assert(marked(18) and not marked(14), id .. " change")
				if no == 17 then assert(find(host, "Editor").Text == "12/18/2026") end
				tap(day(18))
				assert(not marked(18), id .. " clear")
				if no == 17 then assert(find(host, "Editor").Text == "") end
				if no == 18 then assert(find(host, "Editor").Text == "11:01:59 PM") end
				if no == 12 then
					assert(find(month, "Week0").Text == "49" and find(month, "Week4").Text == "1", id .. " weeks")
				end
			end
			tap(find(host, "Next"))
			local nextTitle = if no == 23 then "March 2027" elseif no == 22 then "February 2027" else "January 2027"
			assert(title.Text == nextTitle, id .. " navigation " .. title.Text)
			tap(find(host, "Previous"))
			assert(title.Text == "December 2026")
			checks += 1
		end
	end
end
-- Match the browser's March 31 -> February 29 behavior at a leap boundary.
for _, pair in demos do
	local single = pair[1] == "p-calendar-20"
	if single or pair[1] == "p-calendar-21" then
		root:render(e(Coss.Provider, { dark = true, viewport = 1024 }, {
			Leap = e(
				"Frame",
				{ Position = UDim2.fromOffset(210, 96), Size = UDim2.fromOffset(900, 500), BackgroundTransparency = 1 },
				{
					[pair[1]] = e(today.Provider, { value = DateTime.fromUniversalTime(2024, 3, 31) }, { e(pair[2]) }),
				}
			),
		}))
		task.wait(0.25)
		local host = gui:WaitForChild("Leap", 3)
		tap(find(host, if single then "Preset3" else "Preset5"))
		assert(find(host, "Heading").Text == "February 2024")
		local last = find(host, "Cell33")
		assert(last.Text == "29" and last.BackgroundTransparency < 0.01, pair[1] .. " leap day")
		assert((find(host, "Cell5").BackgroundTransparency < 0.01) == not single)
	end
end
root:unmount()
gui:Destroy()
return { checks = checks, clicks = clicks, timing = timing }
