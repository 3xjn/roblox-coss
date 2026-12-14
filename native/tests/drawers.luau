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

-- Override for a single visual reference such as "darkwide/inset-Right".
local snapshot = nil
local checked = 0
local timing = {}
local function sweep(origin, surface)
	local samples, total = {}, 0
	local start = if surface then surface.AbsolutePosition.Y else 0
	mouse:SendMousePosition(origin)
	frame:Wait()
	if surface then
		mouse:SendMouseButton(origin, Enum.UserInputType.MouseButton1, true, 0)
		task.wait(0.08)
	end
	local peak = 0
	for i = 1, 180 do
		local offset = 2 * math.min(i % 60, 60 - i % 60)
		mouse:SendMousePosition(origin + Vector2.new(0, offset))
		local dt = frame:Wait() * 1000
		samples[i] = dt
		total += dt
		if surface then
			peak = math.max(peak, surface.AbsolutePosition.Y - start)
		end
	end
	if surface then
		mouse:SendMouseButton(origin, Enum.UserInputType.MouseButton1, false, 0)
		task.wait(0.52)
		assert(
			peak >= 54 and math.abs(surface.AbsolutePosition.Y - start) < 1,
			"sweep failed "
				.. peak
				.. " start "
				.. start
				.. " end "
				.. surface.AbsolutePosition.Y
				.. " anchor "
				.. tostring(surface.AnchorPoint)
				.. " parent "
				.. tostring(surface.Parent)
		)
	end
	table.sort(samples)
	return { fps = math.round(180000 / total), p95ms = samples[171], maxms = samples[180], travel = peak }
end
local function drag(surface, from, offset, shouldClose, targetY)
	local start = surface.AbsolutePosition
	mouse:SendMousePosition(from)
	frame:Wait()
	mouse:SendMouseButton(from, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.08)
	for i = 1, 6 do
		mouse:SendMousePosition(from + offset * (i / 6))
		frame:Wait()
	end
	task.wait(0.08)
	local travel = surface.AbsolutePosition - start
	local expected = offset * (5 / 6)
	assert((travel - expected).Magnitude < 3, "drag " .. tostring(travel) .. " expected " .. tostring(expected))
	mouse:SendMouseButton(from + offset, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.54)
	if shouldClose then
		assert(not surface.Parent, "long drag did not dismiss")
	elseif targetY then
		assert(
			surface.Parent and math.abs(surface.AbsolutePosition.Y - targetY) < 1,
			"snap expected " .. targetY .. " actual " .. surface.AbsolutePosition.Y
		)
	else
		assert(surface.Parent and (surface.AbsolutePosition - start).Magnitude < 1, "short drag did not restore")
	end
end

for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	local compact = mode:find("compact") ~= nil
	local width = if compact then 390 else 1024
	for _, variant in { "default", "plain", "right", "scroll", "snap", "inset", "straight", "profile" } do
		local profile = variant == "profile"
		local grouped = variant == "inset" or variant == "straight" or profile
		local directions = if profile
			then { "Default footer", "Bare footer" }
			elseif grouped then { "Right", "Left", "Top", "Bottom" }
			else { if variant == "right" then "Right" else "Bottom" }
		for _, side in directions do
			local key = mode .. "/" .. variant .. (if grouped then "-" .. side else "")
			if snapshot and snapshot ~= key then
				continue
			end
			root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
				Host = e("Frame", {
					Position = UDim2.fromOffset(200, 80),
					Size = UDim2.fromOffset(width, 100),
					BackgroundTransparency = 1,
				}, { [key] = e(Coss.Drawer, { variant = variant }) }),
			}))
			task.wait(0.18)
			assert(gui:WaitForChild("Host", 5), key .. " missing host")
			local trigger = find(
				gui,
				if grouped
					then side
					elseif variant == "snap" then "With snap points"
					elseif variant == "scroll" then "Scrollable content"
					else "Open drawer"
			)
			click(point(trigger))
			local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 1), key .. " missing overlay")
			local viewport = find(overlay, "Viewport")
			viewport.Size = UDim2.new(0, width, 1, 0)
			viewport.Position = UDim2.fromOffset(math.floor((overlay.AbsoluteSize.X - width) / 2), 0)
			local surface = find(overlay, "Surface")
			local initial = surface.AnchorPoint
			task.wait(0.48)
			local height = viewport.AbsoluteSize.Y
			local pos = surface.AbsolutePosition - viewport.AbsolutePosition
			if snapshot then
				return {
					screen = tostring(surface.AbsolutePosition + inset),
					pos = tostring(pos),
					size = tostring(surface.AbsoluteSize),
					viewport = tostring(viewport.AbsoluteSize),
				}
			end
			assert((surface.AnchorPoint - initial).Magnitude > 0.001, key .. " no transition")
			local pad = if (variant == "inset" or profile) and not compact then 16 else 0
			local horizontal = profile or side == "Right" or side == "Left"
			local w = if horizontal then math.min(448, width - 48) else width - 2 * pad
			local h = if horizontal
				then height - 2 * pad
				elseif variant == "scroll" or variant == "snap" then height - 8
				elseif grouped then (if compact then 109 elseif pad == 16 then 106 else 105)
				else (if compact then 165 else 169) + (if variant == "default" then 8 else 0)
			local target = Vector2.new(
				if profile or side == "Right" then width - w - pad else pad,
				if variant == "snap" then height - 300 elseif side == "Bottom" then height - h - pad else pad
			)
			assert(surface.AbsoluteSize == Vector2.new(w, h), key .. " size " .. tostring(surface.AbsoluteSize))
			assert((pos - target).Magnitude < 1.1, key .. " position " .. tostring(pos))
			local handle = surface:FindFirstChild("Handle")
			assert(
				(handle ~= nil) == (variant == "default" or variant == "scroll" or variant == "snap"),
				key .. " handle"
			)
			if handle then
				assert(handle:FindFirstChildOfClass("Frame").AbsoluteSize == Vector2.new(48, 4), key .. " grip")
			end
			if profile then
				local panel = find(surface, "Panel")
				local footer = find(surface, "drawer-footer")
				assert(
					math.abs(footer.AbsolutePosition.Y - panel.AbsolutePosition.Y - panel.AbsoluteSize.Y) < 1.1,
					key .. " panel gap"
				)
				local footerHeight = (if compact then 113 else 65) + (if side == "Bare footer" then 3 else 0)
				assert(footer.AbsoluteSize.Y == footerHeight, key .. " footer height " .. footer.AbsoluteSize.Y)
				local save, cancel = find(surface, "Save"), find(surface, "Cancel")
				assert((save.AbsolutePosition.Y < cancel.AbsolutePosition.Y) == compact, key .. " footer direction")
				local editor = find(surface, "Editor")
				assert(editor.Text == "Margaret Welsh", key .. " initial value")
				click(point(editor))
				assert(editor:IsFocused(), key .. " focus")
				editor.Text = "Edited profile"
				click(point(find(surface, "Save")))
				task.wait(0.5)
				assert(overlay.Parent and editor.Text == "Edited profile", key .. " passive save")
				click(point(find(surface, "Cancel")))
				task.wait(0.5)
				assert(not overlay.Parent, key .. " cancel")
				click(point(trigger))
				local reopened = assert(gui.Parent:WaitForChild("CossOverlay", 2))
				task.wait(0.55)
				assert(find(reopened, "Editor").Text == "Margaret Welsh", key .. " reset")
				click(point(find(reopened, "Cancel")))
				task.wait(0.5)
				assert(not reopened.Parent, key .. " second cancel")
			elseif variant == "scroll" then
				local panel = find(surface, "Panel")
				local footer = find(surface, "drawer-footer")
				local y = footer.AbsolutePosition.Y
				local count = 0
				for _, n in panel:GetDescendants() do
					if n:IsA("Frame") and n.AbsoluteSize.Y == 48 then
						count += 1
					end
				end
				assert(count == 48, key .. " row count " .. count)
				assert(panel.AbsoluteCanvasSize.Y == 2708, key .. " canvas " .. panel.AbsoluteCanvasSize.Y)
				local top = find(surface, "FadeTop")
				local bottom = find(surface, "FadeBottom")
				assert(top.AbsoluteSize.Y == 0 and bottom.AbsoluteSize.Y == 24, key .. " initial fade")
				panel.CanvasPosition = Vector2.new(0, 10)
				task.wait(0.1)
				assert(top.AbsoluteSize.Y == 10 and bottom.AbsoluteSize.Y == 24, key .. " partial fade")
				panel.CanvasPosition = Vector2.new(0, 5000)
				task.wait(0.12)
				assert(top.AbsoluteSize.Y == 24 and bottom.AbsoluteSize.Y == 0, key .. " end fade")
				assert(panel.CanvasPosition.Y > 2000 and footer.AbsolutePosition.Y == y, key .. " scroll")
			end
			if variant == "snap" then
				local base = viewport.AbsolutePosition.Y
				local backdrop = find(overlay, "Backdrop")
				local panel = find(surface, "Panel")
				local function checkScrollEdge()
					assert(
						math.abs(panel.AbsolutePosition.Y + panel.AbsoluteSize.Y - base - height) < 1,
						key .. " snap panel edge " .. tostring(panel.AbsoluteSize)
					)
					assert(find(surface, "FadeBottom").AbsoluteSize.Y == 24, key .. " snap fade")
				end
				checkScrollEdge()
				assert(backdrop.BackgroundTransparency > 0.99, key .. " backdrop")
				local description = find(surface, "drawer-description").Text
				assert(description.TextFits, key .. " description")
				if compact then
					viewport.Size = UDim2.fromOffset(438, height - 90)
					task.wait(0.54)
					assert(description.Text:find("full-\nheight", 1, true), key .. " lost hyphen " .. description.Text)
					assert(math.abs(surface.AbsolutePosition.Y - base - height + 390) < 1, key .. " resized peek")
					viewport.Size = UDim2.fromOffset(width, height)
					task.wait(0.54)
				end
				drag(surface, point(handle), Vector2.new(0, -300), false, base + 8)
				assert(backdrop.BackgroundTransparency < 0.99, key .. " expanded backdrop")
				checkScrollEdge()
				drag(surface, point(handle), Vector2.new(0, 300), false, base + height - 300)
				checkScrollEdge()
				drag(surface, point(handle), Vector2.new(0, 200), true)
			elseif mode == "darkwide" and variant == "default" then
				local start = point(handle)
				timing.drag = sweep(start, surface)
				drag(surface, start, Vector2.new(0, 20), false)
				drag(surface, start, Vector2.new(0, 108), true)
				timing.closed = sweep(start, nil)
			elseif mode == "darkwide" and variant == "inset" and horizontal then
				local start = point(find(surface, "drawer-header"))
				start += Vector2.new(if side == "Right" then -125 else 125, 0)
				drag(surface, start, Vector2.new(if side == "Right" then 300 else -300, 0), true)
			else
				click(if grouped then Vector2.new(90, 200) else point(find(surface, "Close")))
				task.wait(0.42)
			end
			assert(not overlay.Parent, key .. " failed to dismiss")
			checked += 1
		end
	end
end
root:unmount()
gui:Destroy()
return { checked = checked, timing = timing }
