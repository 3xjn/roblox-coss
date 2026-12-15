-- Exercise the actual trigger path, including the backdrop above each parent.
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

local function click(pos)
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.12)
end
local function point(n)
	return n.AbsolutePosition + n.AbsoluteSize / 2 + inset
end
local function text(host, value)
	for _, n in host:GetDescendants() do
		if (n:IsA("TextLabel") or n:IsA("TextButton")) and n.Text == value and n.Visible then
			return n
		end
	end
	error(host.Name .. " missing text " .. value)
end
local function press(host, value)
	click(point(text(host, value)))
end
local function stack()
	local layers = {}
	for _, n in playerGui:GetChildren() do
		if n.Name == "CossOverlay" and n:IsA("ScreenGui") and n.Enabled then
			table.insert(layers, n)
		end
	end
	table.sort(layers, function(a, b)
		return a.DisplayOrder < b.DisplayOrder
	end)
	return layers
end
local cases = {
	{ "p-drawer-7", Coss.Drawer, "nested", "Nested drawers" },
	{ "p-drawer-8", Coss.Drawer, "nestedInset", "Nested inset drawers" },
	{ "p-dialog-3", Coss.Dialog, "nested", "Open parent" },
	{ "p-drawer-12", Coss.Drawer, "responsive", "Open" },
}
local snapshot = nil
local checked = 0
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide", "darktablet", "lighttablet" } do
	local compact = mode:find("compact") ~= nil
	local tablet = mode:find("tablet") ~= nil
	local width = if compact then 390 elseif tablet then 700 else 1024
	for _, case in cases do
		local id, component, variant, trigger = unpack(case)
		local key = mode .. "/" .. id
		if (tablet and id ~= "p-drawer-12") or (snapshot and snapshot ~= key) then
			continue
		end
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			[key] = e("Frame", {
				Position = UDim2.fromOffset(200, 80),
				Size = UDim2.fromOffset(300, 60),
				BackgroundTransparency = 1,
			}, { Demo = e(component, { variant = variant }) }),
		}))
		local host = assert(gui:WaitForChild(key, 4), key)
		frame:Wait()
		local parents = {}
		local function expect(depth)
			local deadline = os.clock() + 2
			local layers = stack()
			while #layers ~= depth and os.clock() < deadline do
				frame:Wait()
				layers = stack()
			end
			assert(#layers == depth, key .. " expected depth " .. depth .. ", got " .. #layers)
			for i, layer in layers do
				assert(layer.DisplayOrder == 99 + i, key .. " z order " .. i)
				assert(not parents[i] or parents[i] == layer, key .. " remounted parent " .. i)
				local viewport = assert(layer:WaitForChild("Viewport", 2), key)
				viewport.Size = UDim2.new(0, width, 1, 0)
				viewport.Position = UDim2.fromOffset(math.floor((layer.AbsoluteSize.X - width) / 2), 0)
			end
			parents = layers
			if depth == 0 then
				return
			end
			task.wait(0.45)
			assert(#stack() == depth, key .. " unstable stack after transition")
			local front = assert(layers[depth].Viewport:FindFirstChild("Surface"), key)
			for i = 1, depth - 1 do
				local parent = layers[i].Viewport.Surface
				assert(layers[i + 1].Backdrop.BackgroundTransparency == 1, key .. " double dimming")
				if id == "p-dialog-3" then
					assert(not parent.Visible, key .. " parent dialog still visible")
				else
					local delta = front.AbsolutePosition - parent.AbsolutePosition
					local exposed = if id == "p-drawer-7" then delta.Y else delta.X
					assert(math.abs(exposed - 23 * (depth - i)) <= 2, key .. " exposed edge " .. i .. " = " .. exposed)
				end
			end
			return front
		end
		press(host, trigger)
		local surface = expect(1)
		local steps = id == "p-drawer-7"
		local responsive = id == "p-drawer-12"
		if steps then
			text(surface, "First step")
			press(surface, "Continue")
			surface = expect(2)
			text(surface, "Second step")
			press(surface, "Continue")
			surface = expect(3)
			text(surface, "Third step")
		elseif responsive then
			text(surface, "Edit profile")
			local save, cancel = text(surface, "Save"), text(surface, "Cancel")
			assert((save.AbsolutePosition.Y < cancel.AbsolutePosition.Y) == (width < 800), key .. " action order")
			assert((surface.AbsoluteSize.X == width) == (width < 800), key .. " drawer/dialog width")
		else
			text(surface, "Manage team member")
			press(surface, "Edit details")
			surface = expect(2)
			text(surface, "Edit details")
		end
		if snapshot then
			local viewport = surface.Parent
			return {
				screen = tostring(surface.AbsolutePosition + inset),
				pos = tostring(surface.AbsolutePosition - viewport.AbsolutePosition),
				size = tostring(surface.AbsoluteSize),
				viewport = tostring(viewport.AbsoluteSize),
			}
		end
		-- Outside every simulated viewport, but inside the full-screen backdrops.
		local outside = Vector2.new(90, 210)
		if steps then
			click(outside)
			surface = expect(2)
			text(surface, "Second step")
			press(surface, "Back")
			surface = expect(1)
			text(surface, "First step")
			press(surface, "Cancel")
		else
			local editors = {}
			for _, n in surface:GetDescendants() do
				if n:IsA("TextBox") then
					table.insert(editors, n)
				end
			end
			table.sort(editors, function(a, b)
				return a.AbsolutePosition.Y < b.AbsolutePosition.Y
			end)
			assert(#editors == 2, key .. " editor count")
			local initial = if responsive
				then { "Margaret Welsh", "@maggie.welsh" }
				else { "Bora Baloglu", "bora@example.com" }
			local drafts = { "Example User", if responsive then "@example" else "demo@example.test" }
			for i, box in editors do
				assert(box.Text == initial[i], key .. " initial value " .. i)
				if responsive then
					local control = box:FindFirstAncestor("input-control")
					assert(control and control.AbsoluteSize.Y == (if compact then 36 else 32), key .. " input height")
				end
				click(point(box))
				assert(box:IsFocused(), key .. " focus " .. i)
				box.Text = drafts[i]
				frame:Wait()
			end
			-- Nested examples have no form, and the responsive form prevents default.
			press(surface, if responsive then "Save" else "Save changes")
			assert(expect(if responsive then 1 else 2) == surface, key .. " submit closed editor")
			for i, box in editors do
				assert(box.Text == drafts[i], key .. " lost draft " .. i)
			end
			press(surface, "Cancel")
			if not responsive then
				surface = expect(1)
				text(surface, "Manage team member")
				for _, value in initial do
					text(surface, value)
				end
				click(outside)
			end
		end
		expect(0)
		checked += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = checked }
