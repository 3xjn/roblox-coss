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
local clicks = 0
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local compact = mode:find("compact") ~= nil
	local width = if compact then 390 else 1024
	for _, variant in { "terms", "menu" } do
		local key = mode .. "/" .. variant
		if snapshot and snapshot ~= key then
			continue
		end
		local terms = variant == "terms"
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			Host = e(
				"Frame",
				{ Position = UDim2.fromOffset(200, 100), Size = UDim2.fromOffset(250, 60), BackgroundTransparency = 1 },
				{
					[key] = e(if terms then Coss.Dialog else Coss.Drawer, { variant = variant }),
				}
			),
		}))
		local title = if terms then "Terms & Conditions" else "Open menu"
		local deadline = os.clock() + 5
		repeat
			frame:Wait()
		until gui:FindFirstChild(title, true) or os.clock() >= deadline
		frame:Wait()
		local trigger = find(gui, title)
		for i, action in (if terms then { "Cancel" } else { "Home", "Profile", "Settings", "Sign out", "Close" }) do
			click(trigger)
			local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), key)
			local viewport = find(overlay, "Viewport")
			viewport.Size = UDim2.new(0, width, 1, 0)
			viewport.Position = UDim2.fromOffset(math.floor((overlay.AbsoluteSize.X - width) / 2), 0)
			local surface = find(overlay, "Surface")
			mouse:SendMousePosition(Vector2.new(90, 400))
			task.wait(0.55)
			local pos = surface.AbsolutePosition - viewport.AbsolutePosition
			if snapshot then
				return {
					screen = tostring(surface.AbsolutePosition + inset),
					pos = tostring(pos),
					size = tostring(surface.AbsoluteSize),
					viewport = tostring(viewport.AbsoluteSize),
				}
			end
			local button = find(surface, action)
			if terms then
				local panel = find(surface, "Panel")
				local footer = find(surface, "dialog-footer")
				local y = footer.AbsolutePosition.Y
				local gap = y - panel.AbsolutePosition.Y - panel.AbsoluteSize.Y
				assert(math.abs(gap) <= 1, key .. " panel gap " .. gap)
				assert(
					math.abs(footer.AbsoluteSize.Y - (if compact then 113 else 65)) <= 1,
					key .. " footer " .. footer.AbsoluteSize.Y
				)
				local markers = 0
				for _, n in surface:GetDescendants() do
					if n.Name == "Marker" then
						markers += 1
					end
				end
				assert(markers == 4, key .. " list " .. markers)
				panel.CanvasPosition = Vector2.new(0, 5000)
				task.wait(0.16)
				assert(panel.CanvasPosition.Y > 0 and footer.AbsolutePosition.Y == y, key .. " scroll")
				click(find(surface, "I agree"))
				assert(overlay.Parent, key .. " upstream has no accept handler")
			elseif action ~= "Close" then
				local offset = button.AbsolutePosition - surface.AbsolutePosition
				local expected = Vector2.new(13, (if compact then 64 else 60) + (i - 1) * (if compact then 38 else 34))
				assert((offset - expected).Magnitude <= 1, key .. " " .. action .. " at " .. tostring(offset))
				assert(
					button.TextXAlignment == Enum.TextXAlignment.Left
						and button.AbsoluteSize.X == (if compact then 315 else 421),
					key .. " action size " .. tostring(button.AbsoluteSize)
				)
			end
			click(button)
			local timeout = os.clock() + 1
			repeat
				frame:Wait()
			until not overlay.Parent or os.clock() > timeout
			assert(not overlay.Parent, key .. " " .. action .. " did not close")
			clicks += 1
		end
	end
end
root:unmount()
gui:Destroy()
return { dismissals = clicks }
