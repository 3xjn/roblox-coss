local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local demos = require(r.Coss.generated.joined)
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
	task.wait(0.06)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.15)
end
local function find(host, name)
	return assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name)
end
local function text(host, value)
	local seen = {}
	for _, n in host:GetDescendants() do
		if n:IsA("TextLabel") and n.Text ~= "" then
			if n.Text == value then
				return n
			end
			table.insert(seen, n.Text)
		end
	end
	error(host.Name .. " missing " .. value .. " found " .. table.concat(seen, ","))
end
local sorts = {
	{ "Flight", "AA1234", "4U9012" },
	{ "Time", "WN4567", "TP9012" },
	{ "Destination", "NK8901", "YX5678" },
	{ "Status", "FX0123", "AA1234" },
	{ "Terminal", "AA1234", "SW3456" },
	{ "Gate", "LX7890", "VS3456" },
}
local timing = {}
local function sweep(tableGui)
	local origin = point(find(tableGui, "Row1"))
	local last = point(find(tableGui, "Row10"))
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
local count = 0
local snapshot = nil
for _, mode in { "darkwide", "lightcompact", "lightwide", "darkcompact" } do
	for _, id in { 4, 8 } do
		local key = mode .. "/" .. id
		if snapshot and snapshot ~= key then
			continue
		end
		local dark = mode:find("dark") ~= nil
		local compact = mode:find("compact") ~= nil
		mouse:SendMousePosition(Vector2.new(45, 460))
		root:render(e(Coss.Provider, { dark = dark, viewport = if compact then 390 else 1024 }, {
			Canvas = e("Frame", {
				Size = UDim2.fromScale(1, 1),
				BackgroundColor3 = if dark then Color3.fromRGB(20, 20, 20) else Color3.new(1, 1, 1),
			}, {
				Host = e("Frame", {
					BackgroundTransparency = 1,
					Position = UDim2.fromOffset(220, 66),
					Size = UDim2.fromOffset(960, 600),
				}, { [key] = e(demos["Table" .. id]) }),
			}),
		}))
		task.wait(0.45)
		local host = gui.Canvas.Host
		local panel = find(host, "table-container")
		local first = find(panel, "Row1")
		local function check(value)
			text(first, value)
		end
		check("WN4567")
		if snapshot then
			return { size = tostring(find(host, "Flights").AbsoluteSize) }
		end
		if key == "darkwide/4" then
			sweep(panel)
		end
		local all = find(panel, "SelectAll")
		local nextButton = find(host, "Next")
		local prev = find(host, "Previous")
		local selector = find(host, "Trigger")
		assert(not prev.Interactable and nextButton.Interactable, key .. " initial controls")
		click(find(panel, "Select1"))
		assert(all.Mixed.Visible, key .. " mixed")
		click(nextButton)
		check("UA9012")
		text(selector, "11-20")
		assert(not all.Mixed.Visible and not all.Checked.Visible, key .. " page leaked selection")
		click(all)
		assert(all.Checked.Visible, key .. " all page 2")
		click(nextButton)
		check("G40123")
		assert(not nextButton.Interactable and prev.Interactable, key .. " end controls")
		click(prev)
		check("UA9012")
		assert(all.Checked.Visible, key .. " page 2 lost")
		click(all)
		click(selector)
		local menu = assert(gui.Parent:WaitForChild("CossOverlay", 1), key .. " menu")
		click(find(menu, "Option1"))
		check("WN4567")
		assert(find(panel, "Select1").Checked.Visible and all.Mixed.Visible, key .. " lost page 1")
		click(nextButton)
		for _, entry in sorts do
			local button = find(panel, "Sort" .. entry[1])
			click(button)
			check(entry[2])
			if entry[1] == "Flight" then
				assert(not find(panel, "Select1").Checked.Visible, key .. " selection followed position")
			end
			click(button)
			check(entry[3])
			if entry[1] == "Flight" then
				assert(find(panel, "Select3").Checked.Visible, key .. " selection lost on sort")
			end
			if mode ~= "darkwide" then
				break
			end
		end
		host.Size = UDim2.fromOffset(390, 600)
		task.wait(0.2)
		panel.CanvasPosition = Vector2.new(5000, 0)
		task.wait(0.15)
		assert(
			panel.CanvasPosition.X == 798 - panel.AbsoluteWindowSize.X,
			key .. " overflow " .. tostring(panel.CanvasPosition)
		)
		host.Size = UDim2.fromOffset(960, 600)
		count += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = count, timing = timing }
