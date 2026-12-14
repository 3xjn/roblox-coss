--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.selections).groupExamples
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender

-- REFERENCE
local checks = 0
local clicks = 0
local function click(node)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	-- Let Studio dispatch the release at the button before moving the pointer away.
	frame:Wait()
	clicks += 1
end

local function key(code)
	mouse:SendKey(true, code, false)
	frame:Wait()
	mouse:SendKey(false, code, false)
	task.wait(0.09)
end
local function paint(n, ref, label)
	n = n:FindFirstChild("Fill") or n
	assert(
		math.abs(n.BackgroundTransparency - ref.fade) < 0.01,
		label .. " transparency " .. n.BackgroundTransparency .. " vs " .. ref.fade
	)
	if ref.fade < 1 then
		assert(n.BackgroundColor3 == Color3.fromRGB(ref.rgb[1], ref.rgb[2], ref.rgb[3]), label .. " color")
	end
	checks += 1
end
local function moveAway()
	mouse:SendMousePosition(Vector2.new(80, 250))
	task.wait(0.085)
end
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local hosts = {}
	for i, pair in examples do
		hosts[pair[1]] = e("Frame", {
			Position = UDim2.fromOffset(190 + ((i - 1) % 4) * 200, 150 + math.floor((i - 1) / 4) * 150),
			Size = UDim2.fromOffset(180, 145),
			BackgroundTransparency = 1,
		}, { [mode] = e(pair[2]) })
	end
	root:render(
		e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if mode:find("wide") then 1024 else 390 }, hosts)
	)
	task.wait(0.6)
	for _, pair in examples do
		local id = pair[1]
		local host = gui[id]
		local ref = cases[mode][id]
		local function item(i)
			return assert(host:FindFirstChild("Item" .. i, true), id .. " missing button")
		end
		local context = mode .. " " .. id
		local function check(state)
			local view = ref.views[state + 1]
			for i, expected in view.buttons do
				local button = item(i)
				local pos = button.AbsolutePosition - host.AbsolutePosition
				local r = expected.bounds
				assert(math.abs(pos.X - r[1]) < 1 and math.abs(pos.Y - r[2]) < 1, context .. " position " .. i)
				assert(
					math.abs(button.AbsoluteSize.X - r[3]) < 1 and math.abs(button.AbsoluteSize.Y - r[4]) < 1,
					context .. " size"
				)
				assert(button.Interactable ~= expected.disabled, context .. " disabled")
				paint(button, expected, context .. " " .. i .. " state " .. state)
			end
		end
		local function separators(state, over)
			local nodes = {}
			for _, n in host:GetDescendants() do
				if n.Name == "Before" then
					table.insert(nodes, n)
				end
			end
			table.sort(nodes, function(a, b)
				return a.AbsolutePosition.Magnitude < b.AbsolutePosition.Magnitude
			end)
			local lines = ref.views[state + 1].lines
			assert(#nodes == #lines, context .. " dividers")
			for i, line in lines do
				paint(nodes[i], line[over + 1], context .. " divider " .. i)
			end
		end
		moveAway()
		check(0)
		for i, b in ref.views[1].buttons do
			local n = item(i)
			if b.disabled then
				click(n)
				moveAway()
				check(0)
			else
				mouse:SendMousePosition(n.AbsolutePosition + n.AbsoluteSize / 2 + inset)
				task.wait(0.08)
				paint(n, b.hot, context .. " hover " .. i)
				separators(0, i)
				if ref.tips[i] then
					task.wait(0.64)
					local hint = game.Players.LocalPlayer.PlayerGui.CossTooltip.Surface
					assert(hint.Visible and hint.Text == ref.tips[i], context .. " tooltip")
				end
			end
		end
		moveAway()
		local state = 0
		for _, step in ref.route do
			click(item(step[1]))
			moveAway()
			state = step[2]
			check(state)
			separators(state, 0)
		end
		if #ref.nav[1] > 0 then
			click(item(1))
			moveAway()
			state = ref.states[state + 1].next[1]
			check(state)
			key(if ref.vertical then Enum.KeyCode.Down else Enum.KeyCode.Right)
			local destination = ref.nav[1][1] + 1
			local ring = assert(item(destination):FindFirstChild("FocusRing"), context .. " keyboard")
			assert(ring.Thickness == ref.ring.width and ring.BorderOffset.Offset == ref.ring.offset, context .. " ring")
			check(state)
			key(Enum.KeyCode.Space)
			check(ref.states[state + 1].next[destination])
		end
	end
end
root:unmount()
gui:Destroy()
return { checks = checks, clicks = clicks }
