-- Verify compiled plain composers in a disposable Studio session.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local function click(n)
	local p = n.AbsolutePosition + n.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
	mouse:SendMousePosition(p)
	task.wait(0.05)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.035)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.14)
end
local function text(root, value)
	for _, node in root:GetDescendants() do
		if (node:IsA("TextLabel") or node:IsA("TextButton")) and node.Text == value then
			return node
		end
	end
	error(root.Name .. " missing " .. value .. " nodes " .. #root:GetDescendants())
end

local function actions(host)
	local buttons = {}
	for _, n in host:GetDescendants() do
		if n:IsA("TextButton") then
			table.insert(buttons, n)
		end
	end
	table.sort(buttons, function(a, b)
		return a.AbsolutePosition.X < b.AbsolutePosition.X
	end)
	return buttons[#buttons], buttons[1]
end
local count = 0
for _, pair in require(storage.Coss.generated.fields).fieldExamples do
	local id = pair[1]
	if not id:find("p%-composer%-") then
		continue
	end
	for _, compact in { false, true } do
		root:render(e(provider, { dark = not compact, viewport = if compact then 390 else 1024 }, {
			Host = e(
				"Frame",
				{ Position = UDim2.fromOffset(220, 130), Size = UDim2.fromOffset(360, 190) },
				{ [id .. tostring(compact)] = e(pair[2]) }
			),
		}))
		task.wait(0.2)
		local host = gui.Host
		local editor = assert(host:FindFirstChildWhichIsA("TextBox", true), id)
		assert(editor.MultiLine and editor.Parent.Placeholder.Visible, id)
		local send, attach = actions(host)
		assert(not send.Interactable, id .. " empty")
		if send ~= attach then
			click(attach)
			text(host, if id == "p-composer-4" then "Attach a file" else "Add an attachment")
		end
		click(editor)
		assert(editor:IsFocused(), id .. " focus")
		editor.Text = "test"
		task.wait(0.1)
		assert(editor:IsFocused() and actions(host).Interactable, id .. " draft")
		click(actions(host))
		text(host, "Sent: test")
		assert(editor.Text == "" and not actions(host).Interactable, id .. " reset")
		click(editor)
		local y = actions(host).AbsolutePosition.Y
		editor.Text = "Hello"
		editor.CursorPosition = 6
		task.wait(0.1)
		mouse:SendKey(true, Enum.KeyCode.LeftShift, false)
		mouse:SendKey(true, Enum.KeyCode.Return, false)
		task.wait(0.04)
		mouse:SendKey(false, Enum.KeyCode.Return, false)
		mouse:SendKey(false, Enum.KeyCode.LeftShift, false)
		task.wait(0.1)
		assert(editor.Text == "Hello\n", id .. " Shift+Enter " .. editor.Text)
		editor.Text ..= "World"
		task.wait(0.15)
		assert(editor:IsFocused() and editor.Text == "Hello\nWorld", id .. " multiline")
		if id ~= "p-composer-4" then
			assert(actions(host).AbsolutePosition.Y > y, id .. " expand")
		end
		editor.Text = "keyboard"
		task.wait(0.1)
		mouse:SendKey(true, Enum.KeyCode.Return, false)
		task.wait(0.04)
		mouse:SendKey(false, Enum.KeyCode.Return, false)
		task.wait(0.2)
		assert(editor.Text == "", id .. " enter " .. editor.Text)
		text(host, "Sent: keyboard")
		count += 1
	end
end
root:unmount()
gui:Destroy()
assert(count == 10)
return { composers = count }
