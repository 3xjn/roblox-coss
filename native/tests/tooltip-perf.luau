-- Run in a fresh Studio client. Use the same controls, path and frame count
-- for all passes. PageActive disables hint subscriptions but keeps hover paint.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local active = require(r.Coss.shared).PageActive
local demo = require(r.Coss.generated.selections).Tooltip3
local playerGui = game.Players.LocalPlayer.PlayerGui
assert(playerGui:WaitForChild("NativeCoss", 10))
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.Parent = playerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender
local mounts = 0
local connection = playerGui.ChildAdded:Connect(function(child)
	if child.Name == "CossTooltip" then
		mounts += 1
	end
end)
local function surface()
	local layer = playerGui:FindFirstChild("CossTooltip")
	return layer and layer:FindFirstChild("Surface")
end
local function pass(enabled)
	mouse:SendMousePosition(Vector2.new(100, 400))
	root:render(e(Coss.Provider, { dark = true, viewport = 1024 }, {
		Host = e("Frame", { Position = UDim2.fromOffset(260, 240), Size = UDim2.fromOffset(256, 150) }, {
			e(active.Provider, { value = enabled }, { e(demo) }),
		}),
	}))
	local host = assert(gui:WaitForChild("Host", 5))
	task.wait(0.3)
	local buttons = {}
	for _, n in host:GetDescendants() do
		if n.Name == "HintAnchor" then
			table.insert(buttons, n.Parent)
		end
	end
	table.sort(buttons, function(a, b)
		return a.AbsolutePosition.X < b.AbsolutePosition.X
	end)
	assert(#buttons == 3)
	local function move(i)
		local b = buttons[i]
		mouse:SendMousePosition(b.AbsolutePosition + b.AbsoluteSize / 2 + inset)
	end
	move(3)
	task.wait(0.85)
	assert((surface() ~= nil) == enabled, "unexpected initial tooltip")
	local first = surface()
	local samples, total, changes, entered, over, missing = {}, 0, 0, 0, 0, 0
	local previous = ""
	local events = {}
	for _, b in buttons do
		table.insert(
			events,
			b.MouseEnter:Connect(function()
				entered += 1
			end)
		)
	end
	mounts = 0
	for i = 1, 360 do
		move(1 + i % 2)
		local ms = frame:Wait() * 1000
		samples[i] = ms
		total += ms
		if ms > 25 then
			over += 1
		end
		local n = surface()
		if n and n.Text ~= previous then
			changes += 1
			previous = n.Text
		end
		if not n then
			missing += 1
		end
	end
	for _, c in events do
		c:Disconnect()
	end
	table.sort(samples)
	assert(entered > 180, "pointer did not traverse buttons")
	if enabled then
		assert(changes > 100, "missing tooltip switches")
		assert(mounts == 0 and first == surface(), "recreated " .. mounts .. " popup layers")
		assert(missing == 0, "lost tooltip during " .. missing .. " switches")
	else
		assert(mounts == 0)
	end
	return {
		enabled = enabled,
		fps = math.round(360000 / total),
		p95 = samples[342],
		p99 = samples[357],
		max = samples[360],
		over25 = over,
		entered = entered,
		changes = changes,
		mounts = mounts,
		missing = missing,
		retained = first ~= nil and first == surface(),
	}
end
local report = {}
for _, enabled in { false, true, true, false } do
	table.insert(report, pass(enabled))
end
connection:Disconnect()
root:unmount()
gui:Destroy()
return report
