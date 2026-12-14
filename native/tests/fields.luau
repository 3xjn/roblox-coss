--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.selections).fieldExamples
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
local count, focused = 0, 0
assert(#examples == 20)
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
		local hint = editor.Parent.Placeholder
		assert(hint.Visible == (editor.Text == ""), id)
		assert(editor.MultiLine == (id:find("textarea") ~= nil), id)
		assert(editor.Parent.Parent.AbsoluteSize.X == 256, id)
		local disabled = id:match("%-4$") ~= nil
		local readonly = id == "p-input-17" or id == "p-textarea-10"
		assert(editor.TextEditable == (not disabled and not readonly), id)
		if readonly then
			assert(editor.Text:find("read%-only"), id)
		end
		if not readonly then
			click(host:FindFirstChild("Focus", true) or editor)
			assert(editor:IsFocused() ~= disabled, "focus " .. id)
			if not disabled then
				focused += 1
				assert(host:FindFirstChild("FocusRing", true), "ring " .. id)
				editor.Text = "Testing"
				frame:Wait()
				assert(not hint.Visible, id)
				editor:ReleaseFocus()
				task.wait(0.065)
				assert(editor.Text == "Testing" and not host:FindFirstChild("FocusRing", true), "blur " .. id)
			end
		end
		count += 1
		host.Visible = false
	end
end
root:unmount()
gui:Destroy()
return { count = count, focused = focused }
