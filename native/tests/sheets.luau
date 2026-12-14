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

local function click(pos)
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.15)
end
local function find(host, name)
	return (assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name))
end
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end

-- Override to capture one case, e.g. "darkwide/inset".
local snapshot = nil
local checked = 0
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	local compact = mode:find("compact") ~= nil
	local width = if compact then 390 else 1024
	for _, item in { "default", "inset", "Right", "Left", "Top", "Bottom" } do
		local key = mode .. "/" .. item
		if snapshot and key ~= snapshot then
			continue
		end
		local form = item == "default" or item == "inset"
		local side = if form then "Right" else item
		local pad = if item == "inset" and not compact then 16 else 0
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			Host = e("Frame", {
				Position = UDim2.fromOffset(200, 80),
				Size = UDim2.fromOffset(width, 100),
				BackgroundTransparency = 1,
			}, { [key] = e(Coss.Sheet, { variant = if form then item else "sides" }) }),
		}))
		task.wait(0.25)
		local trigger = find(gui, "Open " .. (if form then "Sheet" else item))
		if not form then
			local first = find(gui, "Open Right")
			local last = find(gui, "Open Bottom")
			assert((last.AbsolutePosition.Y > first.AbsolutePosition.Y) == compact, key .. " wrap")
		end
		click(point(trigger))
		local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 1), key .. " missing popup")
		local viewport = find(overlay, "Viewport")
		viewport.Size = UDim2.new(0, width, 1, 0)
		viewport.Position = UDim2.fromOffset(math.floor((overlay.AbsoluteSize.X - width) / 2), 0)
		task.wait(0.32)
		local surface = find(overlay, "Surface")
		local pos = surface.AbsolutePosition - viewport.AbsolutePosition
		local height = viewport.AbsoluteSize.Y
		local across = side == "Top" or side == "Bottom"
		local w = if across then width elseif compact then 342 else 448
		local h = if across then (if compact then 357 else 209) else height - 2 * pad
		local x = if side == "Right" then width - w - pad else 0
		local y = if side == "Bottom" then height - h else pad
		local info = {
			key = key,
			size = tostring(surface.AbsoluteSize),
			pos = tostring(pos),
			screen = tostring(surface.AbsolutePosition + inset),
			viewport = tostring(viewport.AbsoluteSize),
		}
		if snapshot then
			return info
		end
		assert(surface.AbsoluteSize == Vector2.new(w, h), key .. " size " .. info.size)
		assert((pos - Vector2.new(x, y)).Magnitude < 1.1, key .. " position " .. info.pos)
		if form then
			local description = find(surface, "sheet-description")
			assert(description.Text.TextFits and description.AbsoluteSize.Y == 40, key .. " description")
			local header = find(surface, "sheet-header")
			assert(header.AbsoluteSize.Y == (if compact then 108 else 104), key .. " header " .. header.AbsoluteSize.Y)
			local footer = find(surface, "sheet-footer")
			local panel = find(surface, "Panel")
			local gap = footer.AbsolutePosition.Y - panel.AbsolutePosition.Y - panel.AbsoluteSize.Y
			assert(math.abs(gap) < 1.1, key .. " scroll gap " .. gap)
			assert(find(surface, "Editor"):IsFocused(), key .. " focus")
			local bottom = surface.AbsolutePosition.Y
				+ surface.AbsoluteSize.Y
				- footer.AbsolutePosition.Y
				- footer.AbsoluteSize.Y
			assert(math.abs(bottom - (if pad > 0 then 1 else 0)) < 1.1, key .. " footer " .. bottom)
			if item == "default" then
				viewport.Size = UDim2.fromOffset(width, 300)
				task.wait(0.2)
				assert(panel.AbsoluteCanvasSize.Y > panel.AbsoluteSize.Y, key .. " missing overflow")
				panel.CanvasPosition = Vector2.new(0, 100)
				task.wait(0.12)
				assert(panel.CanvasPosition.Y > 0, key .. " scroll")
			end
			click(point(find(surface, "Close")))
		else
			assert(find(surface, "sheet-title").Text.Text == side, key .. " title")
			assert(find(surface, "p").Text.TextFits, key .. " paragraph")
			click(Vector2.new(90, 200))
		end
		assert(not overlay.Parent, key .. " dismiss")
		checked += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = checked }
