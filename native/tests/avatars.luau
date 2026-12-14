-- Run in a fresh Play session. Each mode starts with a fresh component tree.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local demos = require(r.Coss.generated.avatars).avatarExamples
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
local count, photos, hovers = 0, 0, 0
local textures = {}
local timings = {}
assert(#demos == 21)
for _, mode in { "darkwide", "lightcompact", "lightwide", "darkcompact" } do
	local hosts = {}
	local href
	for _, pair in demos do
		local id = pair[1]
		local i = tonumber(id:match("%d+$")) - 1
		hosts[id] = e("Frame", {
			BackgroundTransparency = 1,
			Size = UDim2.fromOffset(256, 150),
			Position = UDim2.fromOffset(185 + i % 5 * 260, 80 + math.floor(i / 5) * 125),
		}, { [mode] = e(pair[2]) })
	end
	root:render(
		e(
			Coss.Provider,
			{ dark = mode:find("dark") ~= nil, viewport = if mode:find("compact") then 390 else 1024 },
			{ e(link.Provider, {
				value = function(to)
					href = to
				end,
			}, hosts) }
		)
	)
	task.wait(0.65)
	local function host(i)
		return gui["p-avatar-" .. i]
	end
	local seen = 0
	for i = 1, 21 do
		local h = host(i)
		for _, node in h:GetDescendants() do
			if node.Name == "avatar-image" and node:IsA("GuiObject") then
				assert(node:IsA("ImageLabel"), node:GetFullName() .. " class " .. node.ClassName)
				local texture = assert(node.ImageContent.Object, h.Name .. " image")
				assert(texture.Size == node.AbsoluteSize, h.Name .. " size " .. tostring(node.AbsoluteSize))
				textures[texture] = true
				seen += 1
			end
		end
		count += 1
	end
	assert(seen == 38, mode .. " expected 38 photos, got " .. seen)
	photos += seen
	assert(find(host(2), "avatar-fallback").Text == "LT")
	assert(find(host(19), "avatar-fallback").Text == "EW")
	find(host(6), "Icon")
	click(find(host(17), "Button1"))
	click(find(host(18), "Button1"))
	assert(href == "#people", "profile navigation")
	for i, name in { "Frida Kahlo", "Nadia Ekman", "Eli Wren" } do
		local anchor = find(host(21), "Button" .. i)
		mouse:SendMousePosition(center(anchor))
		local tip = assert(gui.Parent:WaitForChild("CossTooltip", 2), "missing " .. name)
		assert(tip.Surface.Text == name, tip.Surface.Text .. " vs " .. name)
		hovers += 1
		mouse:SendMousePosition(Vector2.new(110, 270))
		task.wait(0.25)
	end
	if mode == "darkwide" then
		for _, active in { false, true } do
			local times, total = {}, 0
			for i = 1, 180 do
				local p = center(find(host(21), "Button" .. (i % 3 + 1)))
				mouse:SendMousePosition(if active then p else Vector2.new(115, p.Y))
				local ms = frame:Wait() * 1000
				total += ms
				times[i] = ms
			end
			table.sort(times)
			timings[if active then "hover" else "outside"] =
				{ fps = math.round(180000 / total), p95 = times[171], max = times[180] }
		end
	end
end
local distinct = 0
for _ in textures do
	distinct += 1
end
assert(distinct < 38, "textures not shared")
root:unmount()
gui:Destroy()
return { count = count, photos = photos, hovers = hovers, textures = distinct, timing = timings }
