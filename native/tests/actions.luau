-- Run in a fresh Play session. Each mode starts with a fresh component tree.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local demos = require(r.Coss.generated.actions).actionExamples
local link = require(r.Coss.Joined).LinkHandler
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
local function click(n, checkDown)
	local p = center(n)
	mouse:SendMousePosition(p)
	task.wait(0.06)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	if checkDown then
		task.wait(0.05)
		checkDown()
	end
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local function has(n, value)
	for _, v in n:GetDescendants() do
		if (v:IsA("TextLabel") or v:IsA("TextButton")) and v.Text == value then
			return true
		end
	end
	return false
end
local total = 0
local timing = {}
for _, mode in { "darkwide", "lightcompact", "lightwide", "darkcompact" } do
	local hosts = {}
	local requests = 0
	for i, pair in demos do
		local x = 220 + ((i - 1) % 5) * 220
		local y = 65 + math.floor((i - 1) / 5) * 140
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(x, y), Size = UDim2.fromOffset(210, 130), BackgroundTransparency = 1 },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(
		e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if mode:find("compact") then 390 else 1024 }, {
			e(link.Provider, {
				value = function(href)
					assert(href == "/")
					requests += 1
				end,
			}, hosts),
		})
	)
	task.wait(0.55)
	local function host(id)
		return assert(gui:FindFirstChild("p-" .. id), id)
	end
	local function button(id)
		return (assert(host(id):FindFirstChild("Button1", true), mode .. " " .. id))
	end
	local function icon(id)
		return assert(host(id):FindFirstChild("Icon", true), mode .. " " .. id .. " icon")
	end
	assert(#demos == 21)
	for _, p in demos do
		assert(#gui[p[1]]:GetDescendants() > 0, p[1])
		total += 1
	end
	click(button("badge-12"))
	local linkButton = button("button-17")
	local rim = assert(linkButton:FindFirstChild("Rim"), "missing inset highlight")
	local pressed = assert(linkButton:FindFirstChild("PressedRim"), "missing pressed highlight")
	assert(rim.Visible and not pressed.Visible and rim.BackgroundColor3.R > 0.95)
	click(linkButton, function()
		assert(pressed.Visible and not rim.Visible and pressed.BackgroundColor3.R < 0.05)
	end)
	assert(rim.Visible and not pressed.Visible, "highlight stuck after release")
	assert(requests == 2, "links")
	local badge = button("badge-19")
	local w = badge.AbsoluteSize.X
	click(badge)
	assert(button("badge-19").AbsoluteSize.X < w, "check removal")
	click(button("badge-19"))
	assert(button("badge-19").AbsoluteSize.X == w, "check restore")
	click(button("badge-20"))
	assert(not host("badge-20"):FindFirstChild("Button1", true), "remove")
	for _, id in { "button-18", "spinner-1" } do
		local n = icon(id)
		local a = n.Rotation
		task.wait(0.075)
		assert(a ~= n.Rotation, id .. " stopped")
	end
	assert(not button("button-18").Interactable)
	for _, pair in { { "button-19", "Show more", "Show less" }, { "button-26", "729", "730" } } do
		local id = pair[1]
		assert(has(host(id), pair[2]), id)
		click(button(id))
		assert(has(host(id), pair[3]), id .. " toggle")
		click(button(id))
		assert(has(host(id), pair[2]), id .. " reset")
	end
	for _, id in { "button-37", "button-39" } do
		local n = icon(id)
		click(button(id))
		assert(math.abs(n.Rotation) > 0.01, id .. " stalled")
		task.wait(0.55)
		local rotations = {}
		for _, v in host(id):GetDescendants() do
			if v.Name == "Icon" then
				table.insert(rotations, math.round(v.Rotation) % 360)
			end
		end
		table.sort(rotations)
		assert(
			table.concat(rotations, ",") == (if id == "button-37" then "135" else "45,135,315"),
			id .. " " .. table.concat(rotations, ",")
		)
		click(button(id))
		task.wait(0.55)
		assert(math.abs(icon(id).Rotation) < 0.01, id .. " reset")
	end
	click(button("button-41"))
	assert(not button("button-41").Interactable and icon("button-41"), "busy")
	task.wait(1.08)
	assert(button("button-41").Interactable and has(host("button-41"), "Submit"), "submit reset")
	if mode == "darkwide" then
		for _, active in { false, true } do
			local dt, sum = {}, 0
			for i = 1, 180 do
				local pos = center(button(if i % 2 == 0 then "button-19" else "button-26"))
				mouse:SendMousePosition(if active then pos else Vector2.new(90, pos.Y))
				local t = frame:Wait() * 1000
				sum += t
				dt[i] = t
			end
			table.sort(dt)
			timing[if active then "hover" else "outside"] =
				{ fps = math.round(180000 / sum), p95 = dt[171], max = dt[180] }
		end
	end
end
root:unmount()
gui:Destroy()
return { checked = total, timing = timing }
