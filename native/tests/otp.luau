--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.fields).otpExamples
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
local function press(k)
	mouse:SendKey(true, k, false)
	frame:Wait()
	mouse:SendKey(false, k, false)
	task.wait(0.075)
end
-- VirtualInput sends key events but no printable text, even in a plain
-- TextBox. Apply the text edit at the actual Roblox caret and selection.
local function insert(box, character)
	local a, b = box.CursorPosition, box.SelectionStart
	if b < 1 then
		b = a
	end
	assert(a > 0)
	box.Text = box.Text:sub(1, math.min(a, b) - 1) .. character .. box.Text:sub(math.max(a, b))
	task.wait(0.075)
end
local count = 0
assert(#examples == 9)
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local width = if mode:find("wide") then 1024 else 390
	local hosts = {}
	for _, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(110, 110), Size = UDim2.fromOffset(256, 180), Visible = false },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, hosts))
	task.wait(0.45)
	for _, pair in examples do
		local id = pair[1]
		local host = gui[id]
		host.Visible = true
		frame:Wait()
		local editor = assert(host:FindFirstChildWhichIsA("TextBox", true), id)

		local function slot(i)
			return assert(host:FindFirstChild("Slot" .. i, true), id .. " " .. i)
		end
		local n = if id == "p-otp-field-2" or id == "p-otp-field-4" then 4 else 6
		assert(not host:FindFirstChild("Slot" .. (n + 1), true), id)
		if id == "p-otp-field-9" then
			assert(slot(1).Text == "•" and slot(1).TextTransparency < 1, id)
		end
		click(slot(n))
		assert(editor:IsFocused() and slot(1):FindFirstChild("FocusRing", true), id .. " focus")
		local caret = assert(slot(1):FindFirstChild("Caret", true), id .. " missing caret")
		assert(caret.Visible and caret.AbsoluteSize.X == 1 and caret.AbsoluteSize.Y >= 15, id .. " caret sizing")
		if id == "p-otp-field-1" then
			task.wait(0.54)
			assert(not caret.Visible, id .. " blink off")
			task.wait(0.54)
			assert(caret.Visible, id .. " blink on")
		end
		if id == "p-otp-field-9" then
			assert(slot(1).TextTransparency == 1, id)
		end
		if id == "p-otp-field-3" then
			assert(
				slot(4).AbsolutePosition.X - slot(3).AbsolutePosition.X
					> slot(2).AbsolutePosition.X - slot(1).AbsolutePosition.X,
				id
			)
		end
		if id == "p-otp-field-6" then
			local initial = slot(1):FindFirstChild("FocusRing", true).Color
			editor.Text = "89"
			task.wait(0.09)
			assert(editor.Text == "" and slot(1):FindFirstChild("FocusRing", true).Color ~= initial, id .. " pulse")
			task.wait(0.45)
			assert(slot(1):FindFirstChild("FocusRing", true).Color == initial, id .. " reset")
		end
		if id == "p-otp-field-7" then
			editor.Text = "000000"
			task.wait(0.1)
			assert(host:FindFirstChild("field-error", true).Text == "Code must be 123456.", id)
		end
		editor.Text = "A12345678"
		task.wait(0.11)
		local expected = if id == "p-otp-field-6"
			then "123"
			elseif id == "p-otp-field-8" then "A12345"
			else string.sub("123456", 1, n)
		assert(editor.Text == expected, id .. " input " .. editor.Text)
		for i = 1, #expected do
			assert(slot(i).Text == (if id == "p-otp-field-10" then "•" else expected:sub(i, i)), id .. " slot " .. i)
		end
		if id == "p-otp-field-7" then
			assert(host:FindFirstChild("field-description", true).Text == "Code verified.", id)
		end
		if #expected < n then
			assert(slot(#expected + 1):FindFirstChild("Caret", true), id .. " caret missing after partial entry")
		else
			assert(not host:FindFirstChild("Caret", true), id .. " caret on occupied digit")
		end
		click(slot(2))
		assert(slot(2):FindFirstChild("FocusRing", true), id .. " refocus")
		if id == "p-otp-field-1" then
			press(Enum.KeyCode.Left)
			assert(slot(1):FindFirstChild("FocusRing", true), id .. " left")
			insert(editor, "7")
			assert(
				editor.Text == "723456" and slot(2):FindFirstChild("FocusRing", true),
				id .. " replace " .. editor.Text
			)
			press(Enum.KeyCode.Backspace)
			assert(
				editor.Text == "73456" and slot(1):FindFirstChild("FocusRing", true),
				id .. " delete " .. editor.Text
			)
			editor.Text = ""
			task.wait(0.06)
			insert(editor, "2")
			insert(editor, "3")
			assert(slot(3):FindFirstChild("Caret", true), id .. " missing advanced caret")
			assert(editor.Text == "23" and slot(3):FindFirstChild("FocusRing", true), id .. " type " .. editor.Text)
		end
		editor:ReleaseFocus()
		task.wait(0.05)
		assert(not host:FindFirstChild("Caret", true), id .. " caret survived blur")
		assert(not host:FindFirstChild("FocusRing", true), id .. " blur")
		host.Visible = false
		count += 1
	end
end
root:unmount()
gui:Destroy()
return { count = count }
