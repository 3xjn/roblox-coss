-- Verify compiled clipboard actions in a disposable Studio session.
assert(game.Players.LocalPlayer.PlayerGui:WaitForChild("NativeCoss", 15), "gallery not loaded")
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

local examples = {}
for _, list in
	{ require(storage.Coss.generated.actions).actionExamples, require(storage.Coss.generated.fields).fieldExamples }
do
	for _, pair in list do
		examples[pair[1]] = pair[2]
	end
end
local copied
local function mount(id, confirm)
	copied = nil
	local demo = e(assert(examples[id]), { key = id .. tostring(confirm) })
	if confirm then
		demo = e(require(storage.Coss).CopyLink.Provider, {
			value = function(value)
				copied = value
				return true
			end,
		}, { demo })
	end
	root:render(e(provider, { dark = true, viewport = 1024 }, {
		Host = e(
			"Frame",
			{ Position = UDim2.fromOffset(180, 140), Size = UDim2.fromOffset(300, 200), BackgroundTransparency = 1 },
			{ demo }
		),
	}))
	task.wait(0.25)
	return assert(gui:WaitForChild("Host", 5), "copy host not mounted")
end
local function press(host)
	click(assert(host:FindFirstChildWhichIsA("TextButton", true), "missing button"))
end
local function selected(host, value)
	local box = assert(host:FindFirstChildWhichIsA("TextBox", true), "missing selection")
	assert(
		box:IsFocused() and box.Text == value and box.SelectionStart == 1 and box.CursorPosition == #value + 1,
		"manual selection failed " .. box.Text .. " " .. box.SelectionStart .. " " .. box.CursorPosition
	)
end
for _, id in { "p-button-35", "p-button-36" } do
	local host = mount(id, false)
	press(host)
	selected(host, "Text copied!")
	local manual = host:FindFirstChildWhichIsA("TextBox", true)
	assert(not manual.TextEditable, "copy value must be read-only")
	mouse:SendKey(true, Enum.KeyCode.X, false)
	mouse:SendKey(false, Enum.KeyCode.X, false)
	task.wait(0.12)
	selected(host, "Text copied!")
	manual:ReleaseFocus()
	task.wait(0.12)
	assert(not host:FindFirstChildWhichIsA("TextBox", true), "copy fallback did not dismiss")
	host = mount(id, true)
	press(host)
	assert(copied == "Text copied!", id)
	if id == "p-button-36" then
		text(host, "Copied")
		task.wait(1)
		press(host)
		task.wait(1)
		text(host, "Copied")
		task.wait(1.1)
		text(host, "Copy")
	end
end
for _, id in { "p-group-2", "p-input-group-8" } do
	for _, confirm in { false, true } do
		local host = mount(id, confirm)
		local input = assert(host:FindFirstChildWhichIsA("TextBox", true))
		assert(input.Text == "https://coss.com", input.Text)
		input.Text = "edited URL"
		press(host)
		if confirm then
			assert(copied == "edited URL", id)
		else
			selected(host, "edited URL")
		end
	end
end
root:unmount()
gui:Destroy()
return "four clipboard examples passed"
