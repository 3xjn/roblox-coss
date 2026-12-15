-- Exercise the compiled picker, textarea and copy feedback together.
local storage = game.ReplicatedStorage
local vendor = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(vendor.React).createElement
local Coss = require(storage.Coss)
local demo
for _, entry in require(storage.Coss.generated.fields).fieldExamples do
	if entry[1] == "p-input-group-27" then
		demo = entry[2]
	end
end
assert(demo, "code field missing")
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 81
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function hover(node)
	local p = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(p)
	task.wait(0.05)
	return p
end
local function click(node)
	local p = hover(node)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.04)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.15)
end
local function text(parent, expected)
	for _, n in parent:GetDescendants() do
		if (n:IsA("TextLabel") or n:IsA("TextButton")) and n.Text == expected then
			return n
		end
	end
	error(parent.Name .. " missing " .. expected)
end
local copied
root:render(e(Coss.Provider, { dark = true, viewport = 1024 }, {
	Host = e("Frame", {
		Position = UDim2.fromOffset(170, 130),
		Size = UDim2.fromOffset(320, 250),
		BackgroundTransparency = 1,
	}, {
		e(Coss.CopyLink.Provider, {
			value = function(value)
				copied = value
				return true
			end,
		}, { e(demo) }),
	}),
}))
local host = assert(gui:WaitForChild("Host", 5))
task.wait(0.2)
local function button()
	return assert(host:FindFirstChild("Button", true), "missing copy button")
end
local function checkTip(expected)
	hover(button())
	local popup = assert(playerGui:WaitForChild("CossTooltip", 1), "missing tooltip")
	assert(popup:WaitForChild("Surface", 1).Text == expected, "wrong tooltip " .. popup.Surface.Text)
end
local editor = assert(host:FindFirstChildWhichIsA("TextBox", true))
assert(editor.MultiLine and editor.Text == "" and not button().Interactable)
local clip = editor.Parent.Parent
local initial = clip.AbsoluteSize.Y
click(text(host, "JavaScript"))
click(text(assert(playerGui:WaitForChild("CossOverlay", 1)), "Python"))
text(host, "Python")
click(editor)
assert(editor:IsFocused())
local code = "for i in range(3):\n    print(i)\n\n# done\n"
editor.Text = code
task.wait(0.15)
assert(editor:IsFocused() and clip.AbsoluteSize.Y > initial and button().Interactable, "code input")
checkTip("Copy to clipboard")
click(button())
assert(copied == code, "copy lost live text")
hover(editor)
task.wait(0.15)
checkTip("Copied!")
editor.Text = ""
task.wait(0.15)
assert(not button().Interactable and clip.AbsoluteSize.Y == initial, "clearing during feedback")
hover(editor)
task.wait(2.1)
editor.Text = "print(1)"
task.wait(0.15)
checkTip("Copy to clipboard")
text(host, "Python")
root:unmount()
gui:Destroy()
return "code picker, growth, copy, clear and reset passed"
