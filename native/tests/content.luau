-- The compiler supplies each browser breakpoint, including wrapping-only changes.
-- EXPECTED
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.selections).contentExamples
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local passed = 0
local function verify(host, layout)
	local content = assert(host:FindFirstChild("Content", true), host.Name)
	local message = host.Name .. " width " .. layout.width
	assert(
		math.abs(content.AbsoluteSize.Y - layout.height) < 1,
		message .. " height " .. content.AbsoluteSize.Y .. " expected " .. layout.height
	)
	local lines = {}
	for _, n in host:GetDescendants() do
		if n:IsA("TextLabel") or n:IsA("TextButton") then
			if n.Text ~= "" then
				table.insert(lines, n.Text)
			end
		end
	end
	table.sort(lines)
	assert(
		table.concat(lines, "|") == layout.text,
		message .. " wrapping " .. table.concat(lines, "|") .. " expected " .. layout.text
	)
	if layout.action then
		local action = assert(host:FindFirstChild("alert-action", true))
		local shift = action.AbsolutePosition - content.AbsolutePosition
		assert(
			math.abs(shift.X - layout.action[1]) <= 1 and math.abs(shift.Y - layout.action[2]) <= 1,
			message .. " actions " .. tostring(shift)
		)
	end
	passed += 1
end
for _, mode in expected do
	local items = {}
	local count = 0
	for _, pair in examples do
		local name = pair[1]
		if mode.groups[name] then
			items[name] = e("Frame", { BackgroundTransparency = 1, Size = UDim2.fromOffset(512, 480) }, { e(pair[2]) })
			count = math.max(count, #mode.groups[name])
		end
	end
	root:render(e(Coss.Provider, { dark = mode.dark, viewport = mode.viewport }, items))
	task.wait(0.25)
	for i = 1, count do
		for name, layouts in mode.groups do
			local layout = layouts[i]
			if layout then
				gui[name].Size = UDim2.fromOffset(layout.width, 480)
			end
		end
		task.wait(0.09)
		for name, layouts in mode.groups do
			if layouts[i] then
				verify(gui[name], layouts[i])
			end
		end
	end
end
root:unmount()
gui:Destroy()
return { layouts = passed }
