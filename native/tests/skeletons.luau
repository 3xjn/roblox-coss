-- Exercise staggered reveals in a disposable client, including a persistent strip.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local samples = require(storage.Coss.generated.actions)
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local function count(host, kind)
	local n = 0
	for _, x in host:GetDescendants() do
		if x:IsA(kind) then
			n += 1
		end
	end
	return n
end
local function contains(host, text)
	for _, x in host:GetDescendants() do
		if x:IsA("TextLabel") and x.Text == text then
			return true
		end
	end
	return false
end
local results = {}
for _, compact in { false, true } do
	local function panel(y, demo)
		return e("Frame", {
			Size = UDim2.fromOffset(if compact then 300 else 368, 180),
			Position = UDim2.fromOffset(250, y),
			BackgroundTransparency = 1,
		}, { [tostring(compact)] = e(demo) })
	end
	root:render(
		e(
			provider,
			{ dark = not compact, viewport = if compact then 390 else 1024 },
			{ Rows = panel(100, samples.Skeleton1), Static = panel(340, samples.Skeleton2) }
		)
	)
	local rows, static = assert(gui:WaitForChild("Rows", 5)), assert(gui:WaitForChild("Static", 5))
	assert(rows:WaitForChild(tostring(compact), 5), "missing row render")
	task.wait(0.1)
	assert(count(rows, "UIGradient") == 15 and count(static, "UIGradient") == 5, "missing initial strips")
	local strip = static:FindFirstChildWhichIsA("UIGradient", true)
	local changes = 0
	local connection = strip:GetPropertyChangedSignal("Transparency"):Connect(function()
		changes += 1
	end)
	local start = os.clock()
	local frames = {}
	local seen = 0
	local names = { "Sarah Johnson", "Alex Rivera", "Mark Bennett Andersson" }
	while os.clock() - start < 4.3 do
		local delta = game:GetService("RunService").PreRender:Wait()
		local n = count(rows, "TextButton")
		if n ~= seen then
			assert(n == seen + 1 and contains(rows, names[n]), "wrong reveal order " .. n)
			assert(count(rows, "UIGradient") == 15 - 5 * n, "stale strips")
			seen = n
		end
		if os.clock() - start < 2.4 then
			table.insert(frames, delta * 1000)
		end
	end
	connection:Disconnect()
	assert(seen == 3 and changes > 1, "incomplete animation")
	assert(count(static, "UIGradient") == 5, "static loader disappeared")
	assert(contains(rows, if compact then "15k" else "15k followers"), "responsive suffix")
	assert(count(rows, "ImageLabel") == 3 or contains(rows, "SJ"), "missing image and fallback")
	table.sort(frames)
	results[if compact then "compact" else "wide"] =
		{ frames = #frames, shimmer = changes, p95 = frames[math.ceil(0.95 * #frames)] }
end
root:unmount()
gui:Destroy()
return results
