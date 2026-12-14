--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.selections).binaryExamples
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
local submissions = 0
local result
local form = require(r.Coss.Selection).FormResult
local messages = {
	["p-checkbox-5"] = { "Terms: yes", "Terms: null" },
	["p-switch-5"] = { "Marketing emails: on", "Marketing emails: null" },
}
local function submit(host)
	result = nil
	local button = assert(host:FindFirstChild("Submit", true))
	local point = button.AbsolutePosition + button.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(point)
	frame:Wait()
	mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
	assert(not button.Interactable and button:FindFirstChild("Icon", true), host.Name .. " loading")
	return button
end
local function expectResult(button, expected)
	local deadline = os.clock() + 2
	repeat
		frame:Wait()
	until (result and button.Interactable) or os.clock() >= deadline
	assert(result == expected and button.Interactable, expected .. " got " .. tostring(result))
	submissions += 1
end

local function sorted(host, slot)
	local list = {}
	for _, n in host:GetDescendants() do
		if n.Name == slot then
			table.insert(list, n)
		end
	end
	table.sort(list, function(a, b)
		return a.AbsolutePosition.X < b.AbsolutePosition.X
	end)
	return list
end
local function paint(n, style, context)
	local c = style.color
	assert(
		math.abs(n.BackgroundTransparency - style.fade) < 0.01,
		context .. " fade " .. n.BackgroundTransparency .. " expected " .. style.fade
	)
	if style.fade < 1 then
		assert(n.BackgroundColor3 == Color3.fromRGB(c[1], c[2], c[3]), context .. " color")
	end
end
local function still()
	mouse:SendMousePosition(Vector2.new(75, 350))
	task.wait(0.26)
end
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local width = if mode:find("wide") then 1024 else 390
	local hosts = {}
	for _, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(110, 110), Size = UDim2.fromOffset(width, 250), Visible = false },
			{ [mode] = e(form.Provider, {
				value = function(v)
					result = v
				end,
			}, { e(pair[2]) }) }
		)
	end
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, hosts))
	task.wait(0.5)
	for _, pair in examples do
		local id = pair[1]
		local host = gui[id]
		local ref = cases[mode][id]
		host.Visible = true
		task.wait(0.1)
		local hits = sorted(host, "Hit")
		local controls = sorted(host, ref.slot)
		assert(#controls == #ref.info, id .. " control count")
		for _, layout in ref.resize do
			host.Size = UDim2.fromOffset(layout.w, 250)
			task.wait(0.095)
			local control = controls[1]
			local pos = control.AbsolutePosition - host.AbsolutePosition
			local context = mode .. " " .. id .. " width " .. layout.w
			assert(
				math.abs(pos.X - layout.x) < 1.1 and math.abs(pos.Y - layout.y) < 1.1,
				context .. " position " .. tostring(pos)
			)
			local content = sorted(host, "p")
			table.sort(content, function(a, b)
				return a.AbsolutePosition.Y < b.AbsolutePosition.Y
			end)
			assert(content[#content].Text == layout.text, context .. " wrap")
			assert(math.abs(host:FindFirstChildWhichIsA("Frame").AbsoluteSize.Y - layout.h) < 1.1, context .. " height")
			checks += 1
		end
		host.Size = UDim2.fromOffset(width, 250)
		task.wait(0.08)
		local function check(index, state)
			local control = controls[index]
			local expected = ref.views[state][index]
			local context = mode .. " " .. id .. " " .. index .. " state " .. state
			local size = control.AbsoluteSize
			local pos = control.AbsolutePosition - host.AbsolutePosition
			local rect = expected.bounds
			assert(
				math.abs(pos.X - rect[1]) < 1.1 and math.abs(pos.Y - rect[2]) < 1.1,
				context .. " position " .. tostring(pos)
			)
			assert(
				math.abs(size.X - rect[3]) < 1.1 and math.abs(size.Y - rect[4]) < 1.1,
				context .. " size " .. tostring(size)
			)
			paint(control, expected, context)
			if ref.slot == "checkbox" then
				assert((control:FindFirstChild("Check") ~= nil) == expected.mark, context .. " check")
			end
			if ref.slot == "switch" then
				assert(math.abs(control.Thumb.Position.X.Offset - expected.x) < 0.1, context .. " thumb")
			end
			checks += 1
		end
		for i, meta in ref.info do
			check(i, 1)
			local pending = if messages[id] then submit(host) else nil
			local hit = hits[if #controls == 1 then #hits else i]
			assert(hit and hit.Interactable ~= meta.disabled, id .. " label disabled")
			local p = hit.AbsolutePosition + hit.AbsoluteSize / 2 + inset
			mouse:SendMousePosition(p)
			task.wait(0.075)
			if ref.slot == "toggle" then
				paint(controls[i], ref.hover[i], mode .. " " .. id .. " hover")
			end
			mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
			if ref.slot == "switch" then
				task.wait(0.27)
				assert(math.abs(controls[i].Thumb.AbsoluteSize.X - ref.press[i]) < 1.1, id .. " thumb press")
			else
				frame:Wait()
			end
			mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
			clicks += 1
			still()
			if pending then
				-- The first result must refer to the state when the form was submitted.
				expectResult(pending, messages[id][1])
				expectResult(submit(host), messages[id][2])
			end
			for j in ref.info do
				check(j, if j <= i and not ref.info[j].disabled then 2 else 1)
			end
		end
		host.Visible = false
	end
end
root:unmount()
gui:Destroy()
assert(submissions == 16)
return { checks = checks, clicks = clicks, submissions = submissions }
