--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender

local function click(node)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local function find(host, name)
	return (assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name))
end

-- Optional screenshot selector, e.g. "lightcompact/default".
local snapshot = nil
local checked = 0
local timing = {}
local function sweep(points)
	local samples, total = {}, 0
	for i = 1, 180 do
		mouse:SendMousePosition(points[math.floor((i - 1) / 5) % #points + 1])
		local ms = frame:Wait() * 1000
		samples[i] = ms
		total += ms
	end
	table.sort(samples)
	return { fps = math.round(180000 / total), p95ms = samples[171], maxms = samples[180] }
end
for _, mode in { "lightcompact", "darkcompact", "lightwide", "darkwide" } do
	local compact = mode:find("compact") ~= nil
	local width = if compact then 390 else 1024
	for _, variant in { "bare", "default" } do
		local key = mode .. "/" .. variant
		if snapshot and key ~= snapshot then
			continue
		end
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			Host = e(
				"Frame",
				{ Position = UDim2.fromOffset(200, 30), Size = UDim2.fromOffset(256, 50), BackgroundTransparency = 1 },
				{ [key] = e(Coss.Dialog, { variant = variant }) }
			),
		}))
		local deadline = os.clock() + 3
		repeat
			frame:Wait()
		until gui:FindFirstChild("Open Dialog", true) or os.clock() >= deadline
		frame:Wait()
		click(find(gui, "Open Dialog"))
		local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2))
		local viewport = find(overlay, "Viewport")
		viewport.Size = UDim2.new(0, width, 1, 0)
		viewport.Position = UDim2.fromOffset(math.floor((overlay.AbsoluteSize.X - width) / 2), 0)
		task.wait(0.35)
		local surface = find(overlay, "Surface")
		local cancel, save = find(surface, "Cancel"), find(surface, "Save")
		local close = find(surface, "Close")
		local expected = Vector2.new(
			if compact then width else 384,
			(if compact then 390 else 327) - (if variant == "bare" then 17 else 0)
		)
		assert(surface.AbsoluteSize == expected, key .. " size " .. tostring(surface.AbsoluteSize))
		local pos = surface.AbsolutePosition - viewport.AbsolutePosition
		local top = if compact
			then viewport.AbsoluteSize.Y - expected.Y
			else 16 + (viewport.AbsoluteSize.Y - 32 - expected.Y) * 0.25
		assert(math.abs(pos.Y - top) < 1.1, key .. " y " .. pos.Y)
		assert(math.abs(pos.X - (width - expected.X) / 2) < 1, key .. " x " .. pos.X)
		assert((save.AbsolutePosition.Y < cancel.AbsolutePosition.Y) == compact, key .. " order")
		assert(math.abs(close.AbsolutePosition.Y - surface.AbsolutePosition.Y - 9) < 1, key .. " close")
		assert(find(surface, "dialog-description").Text.TextFits, key .. " wrap")
		assert(find(surface, "Editor"):IsFocused(), key .. " initial focus")
		checked += 1
		if snapshot then
			return {
				size = tostring(surface.AbsoluteSize),
				screen = tostring(surface.AbsolutePosition + inset),
				pos = tostring(pos),
				viewport = tostring(viewport.AbsoluteSize),
			}
		end
		local points = {}
		if key == "darkwide/default" then
			for _, b in { close, save, cancel, find(surface, "Editor") } do
				table.insert(points, b.AbsolutePosition + b.AbsoluteSize / 2 + inset)
			end
			timing.open = sweep(points)
		end
		click(close)
		assert(not overlay.Parent, key .. " close failed")
		if #points > 0 then
			task.wait(0.3)
			timing.closed = sweep(points)
		end
	end
end
root:unmount()
gui:Destroy()
return { checked = checked, timing = timing }
