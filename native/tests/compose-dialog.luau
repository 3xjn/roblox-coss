-- p-dialog-4 keeps its draft while the discard confirmation is open.
local storage = game.ReplicatedStorage
local vendor = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(vendor.React).createElement
local Coss = require(storage.Coss)
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 81
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender
local outside = Vector2.new(90, 210)

local function click(pos)
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.12)
end
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end
local function text(host, value)
	for _, node in host:GetDescendants() do
		if (node:IsA("TextLabel") or node:IsA("TextButton")) and node.Text == value and node.Visible then
			return node
		end
	end
	error(host.Name .. " missing text " .. value)
end
local function press(host, value)
	click(point(text(host, value)))
end
local function stack()
	local layers = {}
	for _, node in playerGui:GetChildren() do
		if node:IsA("ScreenGui") and node.Name == "CossOverlay" and node.Enabled then
			table.insert(layers, node)
		end
	end
	table.sort(layers, function(a, b)
		return a.DisplayOrder < b.DisplayOrder
	end)
	return layers
end

local snapshot = nil
local checked = 0
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	local key = mode .. "/compose"
	if snapshot and snapshot ~= key then
		continue
	end
	local width = if mode:find("compact") then 390 else 1024
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
		[key] = e("Frame", {
			Position = UDim2.fromOffset(200, 80),
			Size = UDim2.fromOffset(300, 60),
			BackgroundTransparency = 1,
		}, { Demo = e(Coss.Dialog, { variant = "compose" }) }),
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
			assert(not parents[i] or parents[i] == layer, key .. " remounted layer " .. i)
			local viewport = assert(layer:WaitForChild("Viewport", 2), key)
			viewport.Size = UDim2.new(0, width, 1, 0)
			viewport.Position = UDim2.fromOffset(math.floor((layer.AbsoluteSize.X - width) / 2), 0)
		end
		parents = layers
		if depth == 0 then
			return
		end
		task.wait(0.35)
		assert(#stack() == depth, key .. " unstable stack")
		local front = layers[depth].Viewport.Surface
		assert(front.Visible, key .. " invisible front layer")
		text(front, if depth == 1 then "New message" else "Discard changes?")
		return front
	end
	local function open()
		press(host, "Compose")
		local surface = expect(1)
		local box = assert(surface:FindFirstChildWhichIsA("TextBox", true), key .. " missing editor")
		assert(box.Text == "" and box.MultiLine and box.TextEditable, key .. " expected blank multiline editor")
		assert(box:IsFocused(), key .. " initial focus")
		return surface, box
	end
	local function edit(box, draft)
		click(point(box))
		assert(box:IsFocused(), key .. " focus")
		box.Text = draft
		task.wait(0.15)
		assert(box.Text == draft and #stack() == 1, key .. " draft changed")
	end

	local surface, box = open()
	if snapshot then
		local viewport = surface.Parent
		return {
			screen = tostring(surface.AbsolutePosition + inset),
			pos = tostring(surface.AbsolutePosition - viewport.AbsolutePosition),
			size = tostring(surface.AbsoluteSize),
			viewport = tostring(viewport.AbsoluteSize),
		}
	end
	press(surface, "Cancel")
	expect(0)

	surface, box = open()
	local draft = "First line\nSecond line"
	edit(box, draft)
	press(surface, "Cancel")
	local alert = expect(2)
	click(outside)
	assert(expect(2) == alert, key .. " backdrop dismissed confirmation")
	press(alert, "Go back")
	assert(expect(1) == surface and box:IsDescendantOf(surface) and box.Text == draft, key .. " lost draft")
	click(outside)
	press(expect(2), "Discard")
	expect(0)

	surface, box = open()
	local panel = assert(surface:FindFirstChild("DraftPanel", true), key .. " draft panel")
	local initial = surface.AbsoluteSize.Y
	edit(box, string.rep("line\n", 8))
	assert(surface.AbsoluteSize.Y > initial, key .. " failed to grow")
	box.Text = string.rep("row\n", 80)
	task.wait(0.35)
	assert(panel.AbsoluteCanvasSize.Y > panel.AbsoluteWindowSize.Y, key .. " draft failed to scroll")
	assert(surface.AbsoluteSize.Y <= surface.Parent.AbsoluteSize.Y, key .. " footer overflow")
	box.CursorPosition = #box.Text + 1
	task.wait(0.1)
	assert(panel.CanvasPosition.Y > 0, key .. " caret did not reach end")
	box.CursorPosition = 1
	task.wait(0.1)
	assert(panel.CanvasPosition.Y == 0, key .. " caret did not reach start")
	box.CursorPosition = 4 * 60 + 1
	task.wait(0.25)
	assert(panel.CanvasPosition.Y > 0, key .. " caret did not follow middle line")
	box.Text = "Ready to send"
	task.wait(0.25)
	assert(math.abs(surface.AbsoluteSize.Y - initial) <= 1, key .. " failed to shrink")
	press(surface, "Send")
	expect(0)

	surface, box = open()
	-- The upstream guard checks the current value, not whether it was ever edited.
	edit(box, " ")
	press(surface, "Cancel")
	press(expect(2), "Go back")
	assert(expect(1) == surface and box.Text == " ", key .. " whitespace draft")
	edit(box, "")
	press(surface, "Cancel")
	expect(0)
	checked += 1
end
root:unmount()
gui:Destroy()
return { checked = checked }
