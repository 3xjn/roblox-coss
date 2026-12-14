-- Verify compiled ToastProvider actions in a disposable Studio session.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local Download = require(storage.Coss.generated.toasts).Button40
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

local React = require(libs.React)
local function render(outcome)
	-- Force each result by changing only the random threshold in a copy of
	-- the generated plan. Cancellation exercises the unmodified component.
	local function probe()
		local element = Download({})
		local plan = table.clone(element.props.plan)
		local job = table.clone(plan.buttons[1])
		assert(job.delay == 4 and job.threshold == 0.2)
		job.threshold = if outcome == "success" then -1 else 1
		plan.buttons = { job }
		return React.cloneElement(element, { plan = plan })
	end
	root:render(e(provider, { dark = outcome ~= "failed", viewport = if outcome == "failed" then 390 else 1024 }, {
		[outcome] = e(host, {}, {
			Panel = e(
				"Frame",
				{ Position = UDim2.fromOffset(230, 140), Size = UDim2.fromOffset(300, 90), BackgroundTransparency = 1 },
				{
					e(if outcome == "cancel" then Download else probe),
				}
			),
		}),
	}))
	task.wait(0.4)
end
for _, outcome in { "cancel", "failed", "success" } do
	render(outcome)
	local trigger = assert(gui:FindFirstChild("Report", true), outcome)
	text(trigger, "Download")
	click(trigger)
	task.wait(0.6)
	local status = assert(gui:FindFirstChild("DownloadGroup", true), "no progress group")
	local progress = assert(status:FindFirstChild("Progress", true))
	assert(tonumber(progress.Text:match("%d+")) > 0, "progress stalled")
	local notifications = assert(gui.Parent:WaitForChild("CossToasts", 2))
	text(notifications, "Generating report…")
	if outcome == "cancel" then
		click(assert(status:FindFirstChildWhichIsA("TextButton", true)))
		task.wait(0.7)
		text(notifications, "Cancelled")
	else
		task.wait(4.05)
		if outcome == "failed" then
			text(notifications, "Failed to generate report")
		else
			assert(not notifications.Parent, "success left a notification")
		end
	end
	assert(not status.Parent and not pcall(text, notifications, "Generating report…"), "pending status")
	text(gui, "Download")
end
root:unmount()
gui:Destroy()
return "download cancellation, failure and success passed"
