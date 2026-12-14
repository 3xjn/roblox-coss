-- Disposable Studio session. Compare the same mouse path with and without
-- the compiled preview. This measures Studio frame pacing, not physical input.
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local Picker = require(r.Coss.generated.selections).RadioGroup6
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 40
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local frame = game:GetService("RunService").PreRender
local inset = game:GetService("GuiService"):GetGuiInset()
local function mount(show)
	root:render(e(Coss.Provider, { dark = true, viewport = 1024 }, {
		Host = e(
			"Frame",
			{
				Position = UDim2.fromOffset(220, 70),
				Size = UDim2.fromOffset(400, 190),
				BorderSizePixel = 0,
				Active = true,
			},
			{ Picker = if show then e(Picker) else nil }
		),
	}))
	task.wait(0.55)
	return gui.Host
end
local host = mount(true)
local positions = {}
for i = 1, 3 do
	local b = assert(host:FindFirstChild("Item" .. i, true))
	positions[i] = b.AbsolutePosition + b.AbsoluteSize / 2 + inset
end
local function run(show)
	local wrap = mount(show)
	local dt = {}
	local total = 0
	local changes = 0
	local slow = {}
	for n = 1, 240 do
		local i = math.floor((n - 1) / 10) % 3 + 1
		local point = positions[i]
		local stage = (n - 1) % 10
		if stage == 0 then
			mouse:SendMousePosition(point)
		elseif stage == 1 or stage == 2 then
			mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, stage == 1, 0)
		elseif stage == 9 and show then
			local b = wrap:FindFirstChild("Item" .. i, true)
			assert(b:FindFirstChild("Vector", true).GroupTransparency == 0, "missed selection")
			changes += 1
		end
		dt[n] = frame:Wait() * 1000
		total += dt[n]
		if dt[n] > 25 then
			table.insert(slow, { frame = n, stage = stage, ms = dt[n] })
		end
	end
	table.sort(dt)
	return {
		fps = math.round(#dt * 1000 / total),
		p95 = dt[math.ceil(#dt * 0.95)],
		max = dt[#dt],
		slow = slow,
		selections = changes,
		descendants = #wrap:GetDescendants(),
	}
end
local before = run(false)
local preview = run(true)
local after = run(false)
local repeatPreview = run(true)
return { before = before, preview = preview, after = after, repeatPreview = repeatPreview }
