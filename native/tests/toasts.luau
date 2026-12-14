-- Verify compiled ToastProvider actions in a disposable Studio session.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local examples = require(storage.Coss.generated.toasts).toastExamples
local host = require(storage.Coss.ToastDemo).ToastHost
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

local snapshot = nil
local blocked = 0
local controls = {}
controls.Behind = e("TextButton", {
	Text = "",
	AutoButtonColor = false,
	BorderSizePixel = 0,
	BackgroundColor3 = Color3.fromRGB(20, 20, 20),
	Position = UDim2.new(1, -420, 1, -300),
	Size = UDim2.fromOffset(420, 300),
	[require(libs.React).Event.Activated] = function()
		blocked += 1
	end,
})
local i = 0
for _, pair in examples do
	if table.find({ "p-toast-7", "p-toast-8", "p-toast-12", "p-toast-13" }, pair[1]) then
		continue
	end
	i += 1
	controls[pair[1]] = e("Frame", {
		Position = UDim2.fromOffset(205 + (i - 1) % 2 * 310, 90 + math.floor((i - 1) / 2) * 105),
		Size = UDim2.fromOffset(256, 100),
		BackgroundTransparency = 1,
	}, { e(pair[2]) })
end
local function render(dark)
	root:render(e(provider, { dark = dark, viewport = if dark then 1024 else 390 }, {
		e(
			host,
			{ key = tostring(dark) },
			{ e("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, controls) }
		),
	}))
	task.wait(0.8)
end
local function stack()
	return assert(gui.Parent:WaitForChild("CossToasts", 2), "missing toast portal").Viewport.Stack
end
local function run()
	click(text(gui, "Default Toast"))
	task.wait(0.56)
	local list = stack()
	local first = text(list, "Event has been created")
	local box = first:FindFirstAncestorWhichIsA("CanvasGroup")
	assert(box and box.AbsoluteSize.Y == 68 and box.GroupTransparency == 0, "first toast")
	click(first)
	assert(blocked == 0, "click reached background")
	click(text(gui, "Success Toast"))
	click(text(gui, "Error Toast"))
	click(text(gui, "Info Toast"))
	task.wait(0.6)
	assert(#list:GetChildren() == 3, "stack limit")
	local front = text(list, "Heads up!"):FindFirstAncestorWhichIsA("CanvasGroup")
	local prev = list.Toast3
	assert(math.abs(front.AbsolutePosition.Y - prev.AbsolutePosition.Y - 12) < 2, "collapsed offset")
	mouse:SendMousePosition(
		front.AbsolutePosition + front.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
	)
	task.wait(0.75)
	text(list, "Success!")
	text(list, "Uh oh! Something went wrong.")
	assert(math.abs(front.AbsolutePosition.Y - prev.AbsolutePosition.Y - prev.AbsoluteSize.Y - 12) < 2, "expanded gap")
	-- Moving between cards and across their gaps must keep the stack expanded.
	local inset = game:GetService("GuiService"):GetGuiInset()
	local center = front.AbsolutePosition + front.AbsoluteSize / 2 + inset
	for _, delta in
		{ Vector2.new(-30, 0), Vector2.new(25, 7), Vector2.new(0, -front.AbsoluteSize.Y / 2 - 6), Vector2.new(0, -90), Vector2.zero }
	do
		mouse:SendMousePosition(center + delta)
		task.wait(0.24)
		assert(
			math.abs(front.AbsolutePosition.Y - prev.AbsolutePosition.Y - prev.AbsoluteSize.Y - 12) < 2,
			"stack collapsed while hovered"
		)
	end
	mouse:SendMousePosition(Vector2.new(50, 150))
	task.wait(0.8)
	assert(math.abs(front.AbsolutePosition.Y - prev.AbsolutePosition.Y - 12) < 2, "stack stayed expanded after leaving")
	click(text(gui, "Perform Action"))
	task.wait(0.65)
	click(text(list, "Undo"))
	task.wait(0.55)
	text(list, "Action undone")
	click(text(gui, "Run Promise"))
	text(list, "Loading…")
	task.wait(2.3)
	local result = list.Toast6
	assert(result and result:FindFirstChild("Icon", true), "promise result")
	assert(
		pcall(text, result, "Something went wrong") or pcall(text, result, "This is a success toast!"),
		"missing promise result"
	)
	click(text(gui, "With Varying Heights"))
	text(list, "Toast 1 created")
	click(text(gui, "With Varying Heights"))
	text(list, "Toast 2 created")
	click(text(gui, "Loading Toast"))
	text(list, "Please wait while we process your request.")
	click(text(gui, "One Success Toast"))
	click(text(gui, "One Success Toast"))
	text(list, "Saved")
	assert(
		list:FindFirstChild("Toast9") and list:FindFirstChild("Toast10") and not list:FindFirstChild("Toast11"),
		"dedup"
	)
	click(text(gui, "One Error Toast"))
	click(text(gui, "One Error Toast"))
	text(list, "Something went wrong")
	assert(
		list:FindFirstChild("Toast12") and not list:FindFirstChild("Toast13") and #list:GetChildren() == 3,
		"error dedup"
	)
end
if snapshot then
	render(true)
	if snapshot == "cancelled" then
		click(text(gui, "Download"))
		task.wait(0.6)
		click(text(stack(), "Cancel"))
		mouse:SendMousePosition(Vector2.new(200, 200))
		task.wait(0.7)
		text(stack(), "Cancelled")
		return { cancelled = true }
	end
	for _, name in { "Success Toast", "Error Toast", "Info Toast" } do
		click(text(gui, name))
	end
	task.wait(0.8)
	local front = stack().Toast3
	if snapshot == "expanded" then
		mouse:SendMousePosition(
			front.AbsolutePosition + front.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
		)
		task.wait(0.7)
	end
	return { width = front.AbsoluteSize.X, height = front.AbsoluteSize.Y }
end
render(true)
run()
task.wait(5.8)
assert(#stack():GetChildren() == 1, "loading must persist")
local loading = stack().Toast9
local p = loading.AbsolutePosition + loading.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
mouse:SendMousePosition(p)
task.wait(0.6)
mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
task.wait(0.08)
for i = 1, 6 do
	mouse:SendMousePosition(p + Vector2.new(i * 14, 0))
	task.wait(0.03)
end
mouse:SendMouseButton(p + Vector2.new(84, 0), Enum.UserInputType.MouseButton1, false, 0)
task.wait(0.7)
assert(not loading.Parent, "swipe did not dismiss")
render(false)
run()
click(text(gui, "Warning Toast"))
text(stack(), "Warning!")
click(text(gui, "Download"))
task.wait(0.65)
local button = assert(gui:FindFirstChild("Report", true))
assert(not button.Interactable and tonumber(button.Progress.Text:match("%d+")) > 0, "live report progress")
local list = stack()
text(list, "Generating report…")
click(text(list, "Cancel"))
text(list, "Cancelled")
assert(button.Interactable, "download not restored after cancel")
click(text(gui, "Download"))
task.wait(4.3)
assert(button.Interactable, "download not restored after completion")
assert(pcall(text, list, "Failed to generate report") or pcall(text, list, "Download started"), "download result")
assert(not pcall(text, list, "Generating report…"), "pending report after completion")
root:unmount()
gui:Destroy()
return { modes = 2, blocked = blocked, examples = i }
