local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local step = game:GetService("RunService").PreRender
local variants = { "vertical", "horizontal", "both", "fade", "gutter" }
local sizes = {
	{ 344, 256, 342, 1240 },
	{ 344, 114, 2896, 112 },
	{ 320, 320, 400, 512 },
	{ 344, 256, 342, 1240 },
	{
		344,
		124,
		2896,
		122,
	},
}
local samples = {
	Vector2.new(100, 100),
	Vector2.new(100, 390),
	Vector2.new(500, 100),
	Vector2.new(890, 100),
	Vector2.new(890, 390),
}
local snapshot = nil
local passed = 0
local timing = {}
local function sweep(panel, start, delta, pressed)
	local samples, total, peak = {}, 0, 0
	mouse:SendMousePosition(start)
	step:Wait()
	if pressed then
		mouse:SendMouseButton(start, Enum.UserInputType.MouseButton1, true, 0)
	end
	task.wait(0.12)
	for i = 1, 180 do
		mouse:SendMousePosition(start + delta * (math.min(i % 60, 60 - i % 60) / 30))
		local dt = step:Wait() * 1000
		samples[i] = dt
		total += dt
		peak = math.max(peak, panel.CanvasPosition.Y)
	end
	if pressed then
		mouse:SendMouseButton(start, Enum.UserInputType.MouseButton1, false, 0)
	end
	task.wait(0.15)
	assert(if pressed then peak > 980 else peak == 0, "peak " .. peak)
	table.sort(samples)
	return { fps = math.round(180000 / total), p95ms = samples[171], maxms = samples[180], travel = peak }
end
local function drag(panel, track, x)
	local thumb = track.Thumb
	local start = thumb.AbsolutePosition + thumb.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
	mouse:SendMousePosition(start)
	task.wait(0.25)
	assert(
		math.abs(thumb.BackgroundTransparency - 0.8) < 0.02,
		track:GetFullName()
			.. " hover "
			.. thumb.BackgroundTransparency
			.. " "
			.. tostring(start)
			.. " "
			.. tostring(thumb.AbsoluteSize)
	)
	local delta = track.AbsoluteSize - thumb.AbsoluteSize + (if x then Vector2.new(2, 0) else Vector2.new(0, 2))
	if track.Parent.Parent.Parent.Name == "fade" then
		timing.hover = sweep(panel, start, delta, false)
		timing.drag = sweep(panel, start, delta, true)
	end
	local before = panel.CanvasPosition
	mouse:SendMouseButton(start, Enum.UserInputType.MouseButton1, true, 0)
	step:Wait()
	for i = 1, 12 do
		mouse:SendMousePosition(start + delta * (i / 12))
		step:Wait()
	end
	mouse:SendMouseButton(start + delta, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.15)
	local pos = panel.CanvasPosition
	local max = panel.AbsoluteCanvasSize - panel.AbsoluteWindowSize
	assert(
		math.abs((if x then pos.X - max.X else pos.Y - max.Y)) < 3,
		track.Name .. " drag " .. tostring(pos) .. " max " .. tostring(max)
	)
	assert((if x then pos.Y == before.Y else pos.X == before.X), "axis leaked")
end
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	if snapshot and snapshot ~= mode then
		continue
	end
	local dark = mode:find("dark") ~= nil
	local items = {}
	for i, v in variants do
		items[v] = e("Frame", {
			BackgroundTransparency = 1,
			Position = UDim2.fromOffset(samples[i].X, samples[i].Y),
			Size = UDim2.fromOffset(344, 340),
		}, { e(Coss.ScrollArea, { variant = v }) })
	end
	mouse:SendMousePosition(Vector2.new(20, 600))
	root:render(e(Coss.Provider, { dark = dark, viewport = if mode:find("compact") then 390 else 1024 }, {
		Host = e("Frame", {
			BackgroundColor3 = if dark then Color3.fromRGB(20, 20, 20) else Color3.new(1, 1, 1),
			Size = UDim2.fromScale(1, 1),
		}, items),
	}))
	task.wait(0.5)
	if snapshot then
		return { mode = mode }
	end
	for i, v in variants do
		local area = assert(gui.Host[v]:FindFirstChild("ScrollArea", true), v)
		local panel = area.Viewport
		local s = sizes[i]
		assert(area.AbsoluteSize == Vector2.new(s[1], s[2]), v .. " size " .. tostring(area.AbsoluteSize))
		assert(
			panel.AbsoluteCanvasSize == Vector2.new(s[3], s[4]),
			v .. " canvas " .. tostring(panel.AbsoluteCanvasSize)
		)
		panel.CanvasPosition = Vector2.zero
		task.wait(0.1)
		if v == "fade" then
			assert(area.FadeTop.AbsoluteSize.Y == 0 and area.FadeBottom.AbsoluteSize.Y == 24)
			panel.CanvasPosition = Vector2.new(0, 9)
			task.wait(0.1)
			assert(area.FadeTop.AbsoluteSize.Y == 9)
			panel.CanvasPosition = Vector2.zero
			task.wait(0.1)
		end
		if mode == "darkwide" then
			if area:FindFirstChild("Horizontal") then
				drag(panel, area.Horizontal, true)
			end
			if area:FindFirstChild("Vertical") then
				drag(panel, area.Vertical, false)
			end
			if v == "fade" then
				assert(area.FadeTop.AbsoluteSize.Y == 24 and area.FadeBottom.AbsoluteSize.Y == 0)
			end
			mouse:SendMousePosition(Vector2.new(20, 600))
			task.wait(1.1)
			assert((area:FindFirstChild("Vertical") or area.Horizontal).Thumb.BackgroundTransparency == 1, v .. " hide")
		end
		if v == "horizontal" or v == "gutter" then
			gui.Host[v].Size = UDim2.fromOffset(500, 340)
			task.wait(0.13)
			assert(area.AbsoluteSize.X == 384, v .. " cap " .. area.AbsoluteSize.X)
			gui.Host[v].Size = UDim2.fromOffset(240, 340)
			task.wait(0.13)
			assert(area.AbsoluteSize.X == 240 and panel.AbsoluteCanvasSize.X == 2896, v .. " shrink")
			gui.Host[v].Size = UDim2.fromOffset(344, 340)
		end
		passed += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = passed, timing = timing }
