-- Exercise the two upstream chat drawer triggers in a disposable Studio session.
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(vendor.React).createElement
local Coss = require(r.Coss)
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function click(pos)
	mouse:SendMousePosition(pos)
	task.wait(0.05)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.04)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.15)
end
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end
local function find(host, name)
	return (assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name))
end
local function bottom(node)
	return node.AbsolutePosition.Y + node.AbsoluteSize.Y
end
local snapshot = nil
local checked = 0
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	local width = if mode:find("compact") then 390 else 1024
	for _, variant in { "chat", "composer" } do
		local key = mode .. "/" .. variant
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
		local host = assert(gui:WaitForChild("Host", 5), key .. " missing host")
		local expected = "Open " .. variant .. " drawer"
		local deadline = os.clock() + 3
		repeat
			task.wait()
		until host:FindFirstChild(expected, true) or os.clock() > deadline
		local trigger = find(host, expected)
		local function open()
			click(point(trigger))
			local overlay = assert(gui.Parent:WaitForChild("CossOverlay", 2), key)
			local viewport = find(overlay, "Viewport")
			viewport.Size = UDim2.new(0, width, 1, 0)
			viewport.Position = UDim2.fromOffset(math.floor((overlay.AbsoluteSize.X - width) / 2), 0)
			task.wait(0.5)
			local surface = find(overlay, "Surface")
			assert(surface.AbsolutePosition.Y - viewport.AbsolutePosition.Y == 48, key .. " top gap")
			local form = find(surface, "composer")
			assert(bottom(surface) - bottom(form) == 12, key .. " bottom gap")
			return surface, form, assert(form:FindFirstChildWhichIsA("TextBox", true))
		end
		local function dismiss()
			click(Vector2.new(90, 200))
			task.wait(0.45)
			assert(not gui.Parent:FindFirstChild("CossOverlay"), key .. " dismissal")
		end
		local surface, form, editor = open()
		if snapshot then
			local viewport = surface.Parent
			return {
				screen = tostring(surface.AbsolutePosition + inset),
				pos = tostring(surface.AbsolutePosition - viewport.AbsolutePosition),
				size = tostring(surface.AbsoluteSize),
				viewport = tostring(viewport.AbsoluteSize),
			}
		end
		local history = find(surface, "Panel")
		local y = form.AbsolutePosition.Y
		assert(history.AbsoluteCanvasSize.Y == 1812, key .. " history " .. history.AbsoluteCanvasSize.Y)
		history.CanvasPosition = Vector2.new(0, 200)
		task.wait(0.1)
		assert(history.CanvasPosition.Y == 200 and form.AbsolutePosition.Y == y, key .. " scroll")
		click(point(editor))
		local function choose(draft, option, expected)
			editor.Text = draft
			editor.CursorPosition = #draft + 1
			local menu = assert(gui.Parent:WaitForChild("CossSuggestions", 2), key .. " missing " .. draft)
			task.wait(0.15)
			assert(math.abs(form.AbsolutePosition.Y - bottom(find(menu, "Popup")) - 4) <= 1, key .. " popup gap")
			click(point(find(menu, option)))
			assert(editor.Text == expected and editor:IsFocused(), key .. " insertion [" .. editor.Text .. "]")
			assert(not menu.Parent, key .. " stale suggestions")
		end
		choose("Hi @sam", "Sam Rivera", "Hi @Sam Rivera ")
		choose(editor.Text .. "/re", "Rewrite", "Hi @Sam Rivera /Rewrite ")
		local draft = editor.Text
		dismiss()
		surface, form, editor = open()
		assert(editor.Text == draft, key .. " lost draft [" .. editor.Text .. "]")
		click(point(assert(form:FindFirstChildWhichIsA("TextButton", true))))
		assert(editor.Text == "" and surface.Parent, key .. " send")
		dismiss()
		checked += 1
	end
end
root:unmount()
gui:Destroy()
return { checked = checked }
