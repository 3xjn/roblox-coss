-- Verify compiled ToastProvider actions in a disposable Studio session.
assert(game.Players.LocalPlayer.PlayerGui:WaitForChild("NativeCoss", 15), "gallery not loaded")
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

local copy = require(storage.Coss.ToastDemo).CopyLink
local playerGui = gui.Parent
local checks = 0
local copied
local function popup()
	local screen = assert(playerGui:WaitForChild("CossAnchoredToast", 1), "missing portal")
	return assert(screen:WaitForChild("Popup", 1))
end
local function render(id, dark, adapter)
	local pair = if id == "bookmark"
		then { "p-toggle-8", require(storage.Coss.generated.toasts).Toggle8 }
		else examples[id]
	assert(pair[1] == (if id == "bookmark" then "p-toggle-8" else "p-toast-" .. id))
	local demo = e(pair[2], { key = tostring(id) .. tostring(dark) .. tostring(adapter) })
	if adapter then
		demo = e(copy.Provider, {
			value = function(url)
				copied = url
				return true
			end,
		}, { demo })
	end
	root:render(e(provider, { dark = dark, viewport = if dark then 1024 else 390 }, {
		Host = e(
			"Frame",
			{ Position = UDim2.fromOffset(430, 250), Size = UDim2.fromOffset(256, 90), BackgroundTransparency = 1 },
			{ demo }
		),
	}))
	assert(gui:WaitForChild("Host", 5), "Host did not mount " .. id)
	task.wait(0.5)
	return assert(gui.Host:FindFirstChildWhichIsA("TextButton", true))
end
local snapshot = nil
if snapshot then
	local background = Instance.new("Frame")
	background.BackgroundColor3 = Color3.fromRGB(20, 20, 20)
	background.BorderSizePixel = 0
	background.ZIndex = 0
	background.Size = UDim2.fromScale(1, 1)
	local button = render(if snapshot == "bookmark" then "bookmark" else 8, true, false)
	background.Parent = gui
	click(button)
	mouse:SendMousePosition(Vector2.new(205, 150))
	if snapshot == "bookmark" then
		task.wait(0.35)
		text(popup(), "Bookmarked!")
		return { position = tostring(popup().AbsolutePosition) }
	end
	task.wait(2.4)
	text(popup(), "Error submitting form")
	return { position = tostring(popup().AbsolutePosition) }
end
for _, dark in { true, false } do
	for _, id in { 12, 13, 8, 7 } do
		local button = render(id, dark, false)
		local p = button.AbsolutePosition + button.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
		mouse:SendMousePosition(p)
		if id ~= 8 then
			task.wait(if id == 7 then 0.9 else 0.25)
			text(assert(playerGui:WaitForChild("CossTooltip", 1)), if id == 7 then "Copy to clipboard" else "Save")
		end
		click(button)
		if id == 8 then
			assert(not button.Interactable)
			text(gui, "Submitting…")
			task.wait(2.25)
			assert(button.Interactable)
		end
		local box = popup()
		task.wait(0.25)
		assert(box.AbsoluteSize.Y == (if id == 8 then 88 else 26))
		local gap = button.AbsolutePosition.Y - box.AbsolutePosition.Y - box.AbsoluteSize.Y
		assert(
			math.abs(gap - (if id < 10 then 4 else 6)) <= 1,
			"anchor " .. id .. " gap " .. gap .. " at " .. button.AbsolutePosition.Y
		)
		if id == 7 then
			local link = box.Link
			assert(not link.TextEditable and link.Text == "https://coss.com" and link:IsFocused(), "manual copy")
			assert(link.SelectionStart == 1 and link.CursorPosition == #link.Text + 1, "select URL")
			link:ReleaseFocus()
			task.wait(0.35)
			assert(not box.Parent)
		elseif id == 8 then
			text(box, "Error submitting form")
			text(box, "Please try again later.")
			click(button)
			task.wait(0.35)
			assert(not box.Parent, "resubmit closes prior error")
		else
			text(box, if id == 12 then "Draft saved" else "Couldn't save draft")
			click(button)
			assert(popup() == box, "repeated save must update in place")
			gui.Host.Position = UDim2.fromOffset(350, 270)
			task.wait(0.4)
			assert(
				math.abs(
					box.AbsolutePosition.X
						+ box.AbsoluteSize.X / 2
						- button.AbsolutePosition.X
						- button.AbsoluteSize.X / 2
				) < 2,
				"follow"
			)
			gui.Host.Position = UDim2.fromOffset(350, 1)
			task.wait(0.15)
			assert(box.AbsolutePosition.Y > button.AbsolutePosition.Y, "flip")
			task.wait(1.7)
			assert(not box.Parent, "timeout")
			gui.Host.Position = UDim2.fromOffset(430, 250)
		end
		checks += 1
	end
	local bookmark = render("bookmark", dark, false)
	local function hoverBookmark(value)
		mouse:SendMousePosition(Vector2.new(205, 150))
		task.wait(0.15)
		mouse:SendMousePosition(
			bookmark.AbsolutePosition + bookmark.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
		)
		text(assert(playerGui:WaitForChild("CossTooltip", 1.5)), value)
	end
	hoverBookmark("Bookmark this")
	click(bookmark)
	text(popup(), "Bookmarked!")
	assert(not playerGui:FindFirstChild("CossTooltip"))
	click(bookmark)
	task.wait(0.3)
	assert(not playerGui:FindFirstChild("CossAnchoredToast"), "removal did not dismiss")
	click(bookmark)
	text(popup(), "Bookmarked!")
	mouse:SendMousePosition(Vector2.new(205, 150))
	task.wait(2.35)
	assert(not playerGui:FindFirstChild("CossAnchoredToast"), "bookmark did not time out")
	hoverBookmark("Remove bookmark")
	click(bookmark)
	assert(not playerGui:FindFirstChild("CossAnchoredToast"), "unbookmark published a toast")
	hoverBookmark("Bookmark this")
	mouse:SendMousePosition(Vector2.new(205, 150))
	checks += 1
	local button = render(7, dark, true)
	click(button)
	assert(copied == "https://coss.com" and not button.Interactable, "adapter")
	text(popup(), "Copied!")
	task.wait(2.35)
	assert(button.Interactable and not playerGui:FindFirstChild("CossAnchoredToast"))
end
root:unmount()
gui:Destroy()
return { checks = checks, modes = 2 }
