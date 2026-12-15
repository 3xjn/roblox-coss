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

local snapshot = nil
local count = 0
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local compact = mode:find("compact") ~= nil
	local width = if compact then 390 else 1024
	for _, variant in { "feedback", "notifications" } do
		local key = mode .. "/" .. variant
		if snapshot and snapshot ~= key then
			continue
		end
		local feedback = variant == "feedback"
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			[key] = e(
				"Frame",
				{
					BackgroundTransparency = 1,
					Position = UDim2.fromOffset(if compact then 130 else 325, 100),
					Size = UDim2.fromOffset(210, 60),
				},
				{
					e(Coss.Popover, { variant = variant }),
				}
			),
		}))
		local host = assert(gui:WaitForChild(key, 5), key)
		task.wait(0.12)
		local trigger = find(host, "Button")
		for attempt = 1, 2 do
			click(trigger)
			local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), key)
			local panel = find(overlay, "Surface")
			task.wait(0.25)
			local h = if feedback then (if compact then 230 else 214) else (if compact then 122 else 118)
			local expected = trigger.AbsolutePosition
				+ Vector2.new((trigger.AbsoluteSize.X - 320) / 2, trigger.AbsoluteSize.Y + 4)
			if attempt == 2 then
				expected -= Vector2.new(0, h + trigger.AbsoluteSize.Y + 8)
			end
			assert(panel.AbsoluteSize == Vector2.new(320, h), key .. " size " .. tostring(panel.AbsoluteSize))
			assert(
				(panel.AbsolutePosition - expected).Magnitude < 1,
				key .. " placement " .. tostring(panel.AbsolutePosition) .. " expected " .. tostring(expected)
			)
			if snapshot then
				local pos = panel.AbsolutePosition + inset
				return {
					screen = tostring(pos),
					pos = tostring(pos),
					size = tostring(panel.AbsoluteSize),
					viewport = tostring(Vector2.new(width, overlay.AbsoluteSize.Y)),
					trigger = tostring(trigger.AbsolutePosition + inset),
				}
			end
			if feedback then
				local box = find(panel, "Editor")
				assert(box:IsFocused() and box.Text == "" and box.MultiLine, key .. " focus")
				box.Text = "Draft"
				click(find(panel, "Button"))
				assert(overlay.Parent and box.Text == "Draft", key .. " submit")
				local p = Vector2.new(80, 475)
				mouse:SendMousePosition(p)
				frame:Wait()
				mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
				frame:Wait()
				mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
			else
				local buttons = {}
				for _, n in panel:GetDescendants() do
					if n:IsA("TextButton") then
						table.insert(buttons, n)
					end
				end
				table.sort(buttons, function(a, b)
					return a.AbsolutePosition.Y < b.AbsolutePosition.Y
				end)
				assert(#buttons == 2 and buttons[2].Text == "Close", key .. " buttons")
				click(buttons[attempt])
			end
			task.wait(0.18)
			assert(not overlay.Parent, key .. " dismissal " .. attempt)
			host.Position = UDim2.fromOffset(325, game.Workspace.CurrentCamera.ViewportSize.Y - inset.Y - 70)
			task.wait(0.1)
			count += 1
		end
	end
end
root:unmount()
gui:Destroy()
return { cases = count }
