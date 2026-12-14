-- Browser geometry is injected by tests/schedules.mjs.
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(vendor.React).createElement
local Coss = require(r.Coss)
local views = require(r.Coss.generated.scheduleViews).scheduleExamples
local days = require(r.Coss.generated.schedule).days
local themes = require(r.Coss.styles).themes
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local frame = game:GetService("RunService").PreRender
local inset = game:GetService("GuiService"):GetGuiInset()
local function find(n, name)
	return assert(n:FindFirstChild(name, true), n.Name .. " missing " .. name)
end
local function click(n)
	local p = n.AbsolutePosition + n.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(p)
	frame:Wait()
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.12)
end
local function contains(node, value)
	for _, child in node:GetDescendants() do
		if child:IsA("TextLabel") and child.Text == value then
			return true
		end
	end
	return false
end
local function popup(bounds)
	local screen = assert(gui.Parent:WaitForChild("SchedulePopup", 2), "popup missing")
	local surface = find(screen, "Surface")
	assert(surface.AbsoluteSize == Vector2.new(bounds[3], bounds[4]), "popup size " .. tostring(surface.AbsoluteSize))
	return screen
end
local snapshot = nil
local checked = 0
local function rect(node, box, context)
	local pos = node.AbsolutePosition - gui.Host.AbsolutePosition
	local size = node.AbsoluteSize
	assert(
		math.abs(pos.X - box[1]) <= 1
			and math.abs(pos.Y - box[2]) <= 1
			and math.abs(size.X - box[3]) <= 1
			and math.abs(size.Y - box[4]) <= 1,
		context
			.. " "
			.. node.Name
			.. " "
			.. tostring(pos)
			.. " "
			.. tostring(size)
			.. " expected "
			.. table.concat(box, ",")
	)
	checked += 1
end
for _, mode in { "lightcompact", "darkcompact", "lightmedium", "darkmedium", "lightwide", "darkwide" } do
	for _, entry in views do
		local id = entry[1]
		if snapshot and (snapshot:split("/")[1] ~= mode or id ~= "p-switch-7") then
			continue
		end
		local spec = if snapshot then { width = if mode:find("compact") then 390 else 1024 } else layouts[mode][id]
		local key = mode .. id
		root:render(e(Coss.Provider, {
			dark = mode:find("dark") ~= nil,
			viewport = if mode:find("wide") then 1024 elseif mode:find("medium") then 700 else 390,
		}, {
			Host = e("Frame", {
				BorderSizePixel = 0,
				BackgroundColor3 = themes[mode:gsub("medium", "wide")].body.surface.BackgroundColor3,
				Position = UDim2.fromOffset(190, 70),
				Size = UDim2.fromOffset(spec.width, 900),
			}, {
				[key] = e(entry[2]),
			}),
		}))
		task.wait(0.22)
		local host = gui:WaitForChild("Host", 3)
		if snapshot then
			click(find(find(host, "Monday"), if snapshot:find("time") then "start" else "Copy"))
			local screen = assert(gui.Parent:WaitForChild("SchedulePopup", 2))
			mouse:SendMousePosition(Vector2.new(30, 450))
			task.wait(0.3)
			local surface = find(screen, "Surface")
			local pos = surface.AbsolutePosition - host.AbsolutePosition
			return {
				size = tostring(surface.AbsoluteSize),
				screen = tostring(surface.AbsolutePosition + inset),
				pos = tostring(pos),
				viewport = tostring(Vector2.new(spec.width, gui.AbsoluteSize.Y)),
			}
		end
		for i, day in days do
			local row = find(host, day)
			local expected = spec.days[i]
			rect(row, expected.row, key)
			rect(find(row, "Switch"), expected.track, key)
			rect(find(row, "Add"), expected.add, key)
			rect(find(row, "Copy"), expected.copy, key)
			if expected.start then
				rect(find(row, "start"), expected.start, key)
				rect(find(row, "finish"), expected.finish, key)
			end
		end
		if mode == "darkwide" or mode == "lightcompact" then
			local monday = find(host, "Monday")
			click(find(monday, "start"))
			local times = popup(spec.time)
			local search = find(times, "Editor")
			assert(search:IsFocused(), key .. " focus")
			local list = find(times, "Options")
			assert(#list:GetChildren() < 24, key .. " mounted offscreen options")
			list.CanvasPosition = Vector2.new(0, list.AbsoluteCanvasSize.Y - list.AbsoluteSize.Y)
			task.wait(0.12)
			assert(find(list, "11:30 PM") and not list:FindFirstChild("11:45 PM"), key .. " start limit")
			search.Text = "5:15pm"
			task.wait(0.12)
			assert(find(times, "Empty").Text == "No times found.", key .. " empty")
			search.Text = "5:15 pm"
			task.wait(0.12)
			click(find(times, "5:15 PM"))
			assert(
				not times.Parent and contains(monday, "5:15 PM") and contains(monday, "6:15 PM"),
				key .. " start adjustment"
			)
			click(find(monday, "finish"))
			local ends = assert(gui.Parent:WaitForChild("SchedulePopup", 2))
			local endSearch = find(ends, "Editor")
			endSearch.Text = "5:00 pm"
			task.wait(0.12)
			assert(find(ends, "Empty"), key .. " invalid finish")
			endSearch.Text = "6:45"
			task.wait(0.12)
			if mode == "darkwide" then
				mouse:SendKey(true, Enum.KeyCode.Return, false)
				task.wait(0.05)
				mouse:SendKey(false, Enum.KeyCode.Return, false)
				task.wait(0.15)
			else
				click(find(ends, "6:45 PM"))
			end
			assert(not ends.Parent and contains(monday, "6:45 PM"), key .. " finish")
			click(find(monday, "Copy"))
			local copy = popup(spec.copy)
			assert(
				not find(copy, "Confirm").Interactable and not copy:FindFirstChild("Monday", true),
				key .. " targets"
			)
			click(find(copy, "Sunday"))
			assert(find(copy, "Confirm").Interactable, key .. " confirm")
			click(find(copy, "Confirm"))
			assert(not copy.Parent and contains(find(host, "Sunday"), "6:45 PM"), key .. " copy")
			local original = monday.AbsoluteSize.Y
			click(find(monday, "Add"))
			assert(monday.AbsoluteSize.Y > original, key .. " add")
			click(find(monday, "remove"))
			assert(monday.AbsoluteSize.Y == original, key .. " remove")
			click(find(monday, "Toggle"))
			assert(find(monday, "Unavailable") and not find(monday, "Copy").Interactable, key .. " unavailable")
			click(find(monday, "Toggle"))
			assert(find(monday, "start"), key .. " restore")
			if mode == "darkwide" then
				click(find(find(host, "Sunday"), "Toggle"))
			end
		end
	end
end
mouse:SendMousePosition(Vector2.new(40, 420))
task.wait(0.3)
return { checked = checked }
