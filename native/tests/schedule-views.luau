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
		local spec = layouts[mode][id]
		local key = mode .. id
		local picked, copied = false, false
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
				[key] = e(entry[2], {
					pickTime = function(_, options, value, apply)
						assert(#options == 95 and value == "9:00 AM")
						picked = true
						apply("5:15 PM")
					end,
					copyTimes = function(_, day, apply)
						assert(day == "Monday")
						copied = true
						apply({ "Sunday" })
					end,
				}),
			}),
		}))
		task.wait(0.22)
		local host = gui:WaitForChild("Host", 3)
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
		if mode == "darkwide" then
			local monday = find(host, "Monday")
			click(find(monday, "start"))
			assert(picked, key .. " time")
			click(find(monday, "Copy"))
			assert(copied and find(host, "Sunday"):FindFirstChild("start", true), key .. " copy")
			local original = monday.AbsoluteSize.Y
			click(find(monday, "Add"))
			assert(monday.AbsoluteSize.Y > original, key .. " add")
			click(find(monday, "remove"))
			assert(monday.AbsoluteSize.Y == original, key .. " remove")
			click(find(monday, "Toggle"))
			assert(find(monday, "Unavailable") and not find(monday, "Copy").Interactable, key .. " unavailable")
			click(find(monday, "Toggle"))
			assert(find(monday, "start"), key .. " restore")
			click(find(find(host, "Sunday"), "Toggle"))
		end
	end
end
mouse:SendMousePosition(Vector2.new(40, 420))
task.wait(0.3)
return { checked = checked }
