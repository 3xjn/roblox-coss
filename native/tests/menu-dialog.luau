-- p-dialog-2 hands control from an anchored menu to the Settings modal.
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(vendor.React).createElement
local Coss = require(r.Coss)
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 81
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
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
	task.wait(0.12)
end
local function text(host, value)
	for _, child in host:GetDescendants() do
		if (child:IsA("TextLabel") or child:IsA("TextButton")) and child.Text == value and child.Visible then
			return child
		end
	end
	error(host.Name .. " missing " .. value)
end

local snapshot = nil
local checked = 0
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local key = mode .. "/menu"
	if snapshot and snapshot ~= key then
		continue
	end
	local width = if mode:find("compact") then 390 else 1024
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
		[key] = e("Frame", {
			Position = UDim2.fromOffset(200, 100),
			Size = UDim2.fromOffset(300, 60),
			BackgroundTransparency = 1,
		}, { Demo = e(Coss.Dialog, { variant = "menu" }) }),
	}))
	local host = assert(gui:WaitForChild(key, 4), key)
	frame:Wait()
	for _, action in { "footer", "icon" } do
		local trigger = text(host, "Open menu")
		click(trigger)
		local menu = assert(playerGui:WaitForChild("CossOverlay", 2), key .. " menu")
		local panel = assert(menu:WaitForChild("Surface", 2), key .. " menu panel")
		local item = text(panel, "Open dialog")
		click(item)
		local overlay = assert(playerGui:WaitForChild("CossOverlay", 2), key .. " dialog")
		local viewport = assert(overlay:WaitForChild("Viewport", 2), key .. " dialog viewport")
		viewport.Size = UDim2.new(0, width, 1, 0)
		viewport.Position = UDim2.fromOffset(math.floor((overlay.AbsoluteSize.X - width) / 2), 0)
		task.wait(0.35)
		assert(not panel:IsDescendantOf(playerGui), key .. " menu left behind")
		local surface = assert(viewport:FindFirstChild("Surface"), key .. " missing dialog")
		text(surface, "Settings")
		text(surface, "Change your preferences")
		local close = text(surface, "Close")
		-- Both actions have the instance name Close. The X has no label.
		local icon
		for _, node in surface:GetDescendants() do
			if node:IsA("TextButton") and node.Name == "Close" and node.Text == "" and node.Visible then
				icon = node
			end
		end
		assert(icon and icon.AbsolutePosition.Y < close.AbsolutePosition.Y, key .. " missing floating close")
		if snapshot then
			return {
				screen = tostring(surface.AbsolutePosition + inset),
				pos = tostring(surface.AbsolutePosition - viewport.AbsolutePosition),
				size = tostring(surface.AbsoluteSize),
				viewport = tostring(viewport.AbsoluteSize),
			}
		end
		click(if action == "footer" then close else icon)
		assert(not playerGui:FindFirstChild("CossOverlay"), key .. " " .. action .. " did not dismiss")
		checked += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = checked }
