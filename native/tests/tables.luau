local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.selections)
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local frame = game:GetService("RunService").PreRender
local inset = game:GetService("GuiService"):GetGuiInset()
local function point(n)
	return n.AbsolutePosition + inset + n.AbsoluteSize / 2
end
local function click(n)
	local pos = point(n)
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local function find(host, name)
	return assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name)
end
local passed = 0
local timing = {}
local function sweep(tableGui)
	local origin = point(find(tableGui, "Row1"))
	local last = point(find(tableGui, "Row6"))
	local times, total = {}, 0
	local function sample(active)
		total = 0
		for i = 1, 180 do
			local p = origin:Lerp(last, math.min(i % 60, 60 - i % 60) / 30)
			mouse:SendMousePosition(if active then p else Vector2.new(100, p.Y))
			local dt = frame:Wait() * 1000
			times[i] = dt
			total += dt
		end
		table.sort(times)
		return { fps = math.round(180000 / total), p95ms = times[171], maxms = times[180] }
	end
	timing.outside = sample(false)
	timing.hover = sample(true)
end
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	local compact = mode:find("compact") ~= nil
	for _, number in { 1, 2, 3, 5, 6, 7 } do
		local key = mode .. "/" .. number
		local selectable = number == 3 or number == 6
		local framed = number == 2 or number == 3
		mouse:SendMousePosition(Vector2.new(100, 100))
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 }, {
			Host = e(
				"Frame",
				{ Size = UDim2.fromOffset(590, 400), Position = UDim2.fromOffset(280, 100), BackgroundTransparency = 1 },
				{ e(examples["Table" .. number]) }
			),
		}))
		task.wait(0.18)
		local host = gui.Host
		local panel = find(host, "table-container")
		local row = find(panel, "Row1")
		local normal = row.BackgroundColor3
		local fade = row.BackgroundTransparency
		local function hover()
			mouse:SendMousePosition(point(row))
			task.wait(0.15)
		end
		hover()
		assert(normal ~= row.BackgroundColor3 or fade ~= row.BackgroundTransparency, key .. " hover")
		local hot = row.BackgroundColor3
		mouse:SendMousePosition(Vector2.new(100, 100))
		task.wait(0.1)
		assert(normal == row.BackgroundColor3 and fade == row.BackgroundTransparency, key .. " leave")
		assert(row.AbsoluteSize.X == 590 - (if framed then 8 else 0), key .. " wide " .. tostring(row.AbsoluteSize))
		if selectable then
			local header = find(panel, "SelectAll")
			local first = find(row, "Select1")
			click(first)
			assert(first.Checked.Visible and header.Mixed.Visible and not header.Checked.Visible, key .. " partial")
			assert(row.BackgroundColor3 ~= hot and row.BackgroundColor3 ~= normal, key .. " selected paint")
			click(header)
			assert(header.Checked.Visible and not header.Mixed.Visible, key .. " all")
			for i = 1, 6 do
				assert(find(panel, "Select" .. i).Checked.Visible, key .. " row " .. i)
			end
			click(header)
			assert(
				not header.Checked.Visible and not header.Mixed.Visible and not first.Checked.Visible,
				key .. " cleared"
			)
			if mode == "darkwide" and number == 3 then
				sweep(panel)
			end
			click(first)
		end
		host.Size = UDim2.fromOffset(344, 400)
		task.wait(0.15)
		local minimum = if selectable
			then (if compact then 467 else 458)
			else (if compact then 439 else 432) + (if compact and number == 1 then 1 else 0)
		assert(row.AbsoluteSize.X == minimum, key .. " min " .. row.AbsoluteSize.X)
		panel.CanvasPosition = Vector2.new(5000, 0)
		task.wait(0.1)
		assert(
			panel.CanvasPosition.X == minimum - panel.AbsoluteWindowSize.X,
			key .. " overflow " .. tostring(panel.CanvasPosition)
		)
		if selectable then
			assert(
				find(panel, "Select1").Checked.Visible and find(panel, "SelectAll").Mixed.Visible,
				key .. " selection lost after resize"
			)
		end
		local budget = find(panel, "table-footer"):GetDescendants()
		local found = false
		for _, v in budget do
			if v:IsA("TextLabel") and v.Text == "$39,550" then
				assert(
					v.TextXAlignment == Enum.TextXAlignment.Right
						and v.AbsolutePosition.X + v.AbsoluteSize.X
							<= panel.AbsolutePosition.X + panel.AbsoluteSize.X + 1,
					key .. " right edge"
				)
				found = true
			end
		end
		assert(found, key .. " total")
		host.Size = UDim2.fromOffset(590, 400)
		passed += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = passed, timing = timing }
