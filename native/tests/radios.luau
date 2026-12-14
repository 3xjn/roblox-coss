-- REFERENCE
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local FormResult = require(r.Coss.Selection).FormResult
local examples = require(r.Coss.generated.selections).radioExamples
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 32
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local clicks, checks = 0, 0
local previewInstances, previewLayers = 0, 0
local function click(node, delay)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	task.wait(0.03)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.03)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	mouse:SendMousePosition(Vector2.new(40, 200))
	task.wait(delay)
	clicks += 1
end
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local width = if mode:find("wide") then 1024 else 390
	for _, pair in examples do
		local name = pair[1]
		local ref = cases[mode][name]
		local selected = ref.states[1].index
		local result
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			[name .. mode] = e(
				"Frame",
				{
					Size = UDim2.fromOffset(width, 240),
					Position = UDim2.fromOffset(200, 140),
					BackgroundTransparency = 1,
				},
				{ e(FormResult.Provider, {
					value = function(message)
						result = message
					end,
				}, { e(pair[2]) }) }
			),
		}))
		local host = gui:WaitForChild(name .. mode, 4)
		task.wait(0.09)
		local function item(i)
			return assert(host:FindFirstChild("Item" .. i, true), name)
		end
		local vectors = {}
		if ref.kind == "preview" then
			previewInstances = #host:GetDescendants()
			previewLayers = 0
			for i in ref.info do
				local v = assert(item(i):FindFirstChild("Vector", true))
				vectors[i] = v
				for _, child in v:GetChildren() do
					if child:IsA("Frame") then
						previewLayers += 1
					end
				end
			end
			assert(previewLayers == 24, "unexpected SVG layer count")
		end
		local function check()
			local state
			for _, s in ref.states do
				if s.index == selected then
					state = s
				end
			end
			local label = mode .. " " .. name .. " choice " .. selected
			for i, bounds in ref.bounds do
				local b = item(i)
				local pos = b.AbsolutePosition - host.AbsolutePosition
				assert(
					math.abs(pos.X - bounds[1]) <= 1 and math.abs(pos.Y - bounds[2]) <= 1,
					label .. " position " .. i
				)
				assert(
					math.abs(b.AbsoluteSize.X - bounds[3]) <= 1 and math.abs(b.AbsoluteSize.Y - bounds[4]) <= 1,
					label .. " size " .. i
				)
				assert(b.Interactable ~= ref.info[i].disabled, label .. " disabled")
				if ref.kind == "dot" then
					local dot = b:FindFirstChild("Dot", true)
					assert((dot ~= nil and dot.BackgroundTransparency < 1) == (i == selected), label .. " dot " .. i)
				elseif ref.kind == "preview" then
					local vector = assert(b:FindFirstChild("Vector", true))
					assert(vector == vectors[i], label .. " remounted illustration")
					assert(
						math.abs(vector.GroupTransparency - (if i == selected then 0 else 0.2)) < 0.001,
						label .. " opacity"
					)
					local ring = vector.Parent:FindFirstChild("FocusRing")
					assert((ring ~= nil) == (i == selected), label .. " selected outline")
					if ring then
						assert(ring.Thickness == 2 and ring.BorderOffset.Offset == 1, label .. " ring geometry")
					end
				elseif ref.kind == "palette" then
					local fill = b:FindFirstChild("Fill") or b
					assert((fill.BackgroundTransparency < 1) == (i == selected), label .. " palette " .. i)
				else
					local bar = host:FindFirstChild("segmented-control-indicator", true)
					assert(
						math.abs(bar.AbsolutePosition.X - host.AbsolutePosition.X - state.offset) <= 1
							and math.abs(bar.AbsoluteSize.X - state.width) <= 1,
						label .. " bar"
					)
				end
				checks += 1
			end
		end
		check()
		for i, info in ref.info do
			local target = item(i)
			if ref.linked then
				target = assert(target.Parent:FindFirstChild("label", true))
				assert(target:IsA("TextButton"), "linked label isn't interactive")
			end
			if ref.kind == "palette" and i == 1 then
				mouse:SendMousePosition(target.AbsolutePosition + target.AbsoluteSize / 2 + inset)
				task.wait(0.8)
				local tooltip = game.Players.LocalPlayer.PlayerGui.CossTooltip.Surface
				local expected
				for _, s in ref.states do
					if s.index == i then
						expected = s.tip
					end
				end
				assert(tooltip and tooltip.Visible and tooltip.Text == expected, name .. " tooltip")
			end
			click(target, if ref.kind == "segment" then 0.25 else 0.095)
			if not info.disabled then
				selected = i
			end
			check()
			if ref.states[1].result then
				local button = assert(host:FindFirstChild("Submit", true))
				local expected
				for _, s in ref.states do
					if s.index == selected then
						expected = s.result
					end
				end
				result = nil
				click(button, 0.1)
				assert(not button.Interactable and button.Text == "", "loading state")
				local icon = assert(button:FindFirstChild("Icon"))
				local rotation = icon.Rotation
				task.wait(0.11)
				assert(rotation ~= icon.Rotation and result == nil, "spinner motion")
				task.wait(0.72)
				assert(
					result == expected and button.Interactable and not button:FindFirstChild("Icon"),
					"submitted " .. tostring(result)
				)
				click(item(i), 0.08)
			end
		end
		for k, key in
			{
				Enum.KeyCode.Right,
				Enum.KeyCode.Left,
				Enum.KeyCode.Home,
				Enum.KeyCode.End,
				Enum.KeyCode.Down,
				Enum.KeyCode.Up,
			}
		do
			local nextChoice = ref.navigation[selected][k]
			mouse:SendKey(true, key, false)
			task.wait(0.03)
			mouse:SendKey(false, key, false)
			task.wait(if ref.kind == "segment" then 0.25 else 0.095)
			if nextChoice >= 0 then
				selected = nextChoice + 1
			end
			check()
		end
	end
end
return { clicks = clicks, checks = checks, previewInstances = previewInstances, previewLayers = previewLayers }
