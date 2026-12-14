-- Chromium provides each resolved range and samples from the width transition.
-- EXPECTED
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local page = require(r.Coss.shared).PageActive
local examples = require(r.Coss.generated.selections).gaugeExamples
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local function render(mode, enabled)
	local items = {}
	for i, pair in examples do
		items[pair[1]] = e("Frame", {
			BackgroundTransparency = 1,
			Position = UDim2.fromOffset(200, i * 64),
			Size = UDim2.fromOffset(if mode:find("compact") then 308 else 512, 60),
		}, { e(pair[2]) })
	end
	root:render(
		e(
			Coss.Provider,
			{ dark = mode:find("dark") ~= nil, viewport = if mode:find("compact") then 390 else 1024 },
			{ e(page.Provider, { value = enabled }, items) }
		)
	)
	-- Initial React commit can take longer than the layout settling delay on cold Studio starts.
	assert(gui:WaitForChild("p-progress-1", 5), "progress examples did not mount")
	task.wait(0.15)
end
local count = 0
for mode, group in expected do
	render(mode, false)
	for id, s in group do
		local track = assert(gui[id]:FindFirstChild("Track", true))
		local bar = track.Indicator
		assert(track.AbsoluteSize.Y == s.height, id)
		assert(math.abs(bar.AbsoluteSize.X - s.fraction * track.AbsoluteSize.X) <= 1, id)
		assert(math.abs(bar.Paint.AbsoluteSize.X - track.AbsoluteSize.X) <= 1, id)
		count += 1
	end
end
local spec = expected.darkwide["p-progress-1"]
render("darkwide", false)
local bar = gui["p-progress-1"]:FindFirstChild("Indicator", true)
local function value()
	return bar.Size.X.Scale
end
local initial = value()
task.wait(spec.period + 0.2)
assert(value() == initial, "inactive page advanced")
local frame = game:GetService("RunService").PreRender
local measured = 0
local worst = 0
render("darkwide", true)
local deadline = os.clock() + 12
while measured < 2 and value() < 0.999 and os.clock() < deadline do
	local start = value()
	repeat
		frame:Wait()
	until value() ~= start or os.clock() >= deadline
	assert(value() > start, "no progress")
	local t = os.clock()
	local series = {}
	repeat
		frame:Wait()
		table.insert(series, { os.clock() - t, value() })
	until os.clock() - t > spec.duration + 0.06
	local finish = value()
	assert(finish - start <= spec.step + 0.001 and finish <= 1.001, "unexpected step")
	for i = 2, 4 do
		local target = spec.duration * (i - 1) / 4
		local sample = series[1]
		for _, s in series do
			if math.abs(s[1] - target) < math.abs(sample[1] - target) then
				sample = s
			end
		end
		local observed = (sample[2] - start) / (finish - start)
		local reference = (spec.samples[i] - spec.samples[1]) / (spec.samples[5] - spec.samples[1])
		worst = math.max(worst, math.abs(observed - reference))
	end
	measured += 1
end
assert(measured == 2 and worst < 0.16, "transition deviation " .. worst)
render("darkwide", false)
local paused = value()
task.wait(spec.period + 0.2)
assert(value() == paused, "timer survived page deactivation")
root:unmount()
gui:Destroy()
return { layouts = count, transitions = measured, worstFractionError = worst }
