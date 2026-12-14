-- The compiler injects Chromium drag endpoints from each upstream example.
-- EXPECTED
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 80
gui.ScreenInsets = Enum.ScreenInsets.None
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local button = Enum.UserInputType.MouseButton1
local inset = game:GetService("GuiService"):GetGuiInset()
local function center(n)
	return n.AbsolutePosition + n.AbsoluteSize / 2 + inset
end
local function drag(p, q)
	mouse:SendMousePosition(p)
	task.wait(0.04)
	mouse:SendMouseButton(p, button, true, 0)
	task.wait(0.04)
	mouse:SendMousePosition(q)
	task.wait(0.05)
	mouse:SendMouseButton(q, button, false, 0)
	task.wait(0.05)
end
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.04)
	mouse:SendKey(false, code, false)
	task.wait(0.06)
end
local form = require(r.Coss.Selection).FormResult
local cases = 0
for mode, examples in expected do
	local compact = mode:find("compact")
	for _, entry in require(r.Coss.generated.selections).sliderExamples do
		local name, component = entry[1], entry[2]
		local message
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 }, {
			[name .. mode] = e("Frame", {
				BackgroundTransparency = 1,
				Size = UDim2.fromOffset(if compact then 330 else 540, 300),
				Position = UDim2.fromOffset(280, 170),
			}, { e(form.Provider, {
				value = function(text)
					message = text
				end,
			}, { e(component) }) }),
		}))
		local host = assert(gui:WaitForChild(name .. mode, 3), name)
		task.wait(0.08)
		for i, s in examples[name] do
			local track = assert(host:FindFirstChild("Track" .. i, true), name)
			local function axis(v)
				return if s.vertical then v.Y else v.X
			end
			local diameter = axis(track.Thumb.AbsoluteSize)
			local length = axis(track.AbsoluteSize)
			local function check(values)
				for j, v in values do
					local thumb = track[if j == 1 then "Thumb" else "Thumb" .. j]
					local p = axis(center(thumb) - track.AbsolutePosition - inset)
					if s.vertical then
						p = length - p
					end
					local target = diameter / 2 + (length - diameter) * (v - s.min) / (s.max - s.min)
					assert(
						math.abs(p - target) < 1.6,
						name .. " " .. mode .. " thumb " .. j .. " expected " .. target .. " got " .. p
					)
				end
			end
			check(s.initial)
			local p = center(track.Thumb)
			local q = if s.vertical
				then Vector2.new(p.X, track.AbsolutePosition.Y + inset.Y + 1)
				else Vector2.new(track.AbsolutePosition.X + inset.X + length - 1, p.Y)
			drag(p, q)
			check(s.after)
			if name == "p-slider-6" then
				key(Enum.KeyCode.Left)
				check({ s.max - 10 })
				key(Enum.KeyCode.Home)
				check({ s.min })
			end
			cases += 1
		end
		if name == "p-slider-21" then
			local reset = assert(host:FindFirstChildWhichIsA("TextButton", true))
			for _, node in host:GetDescendants() do
				if node:IsA("TextButton") and not node.Name:find("Track") then
					reset = node
				end
			end
			drag(center(reset), center(reset))
			for _, node in host:GetDescendants() do
				if node:IsA("TextBox") then
					assert(node.Text == "0", node.Text)
				end
			end
		elseif name == "p-slider-12" then
			local input = host:FindFirstChildWhichIsA("TextBox", true)
			assert(input.Text == tostring(examples[name][1].max))
			input:CaptureFocus()
			task.wait(0.05)
			input.Text = "34"
			input:ReleaseFocus(true)
			task.wait(0.06)
			assert(input.Text == "34")
			local track = host:FindFirstChild("Track1", true)
			local x = track.Thumb.AbsoluteSize.X / 2
			assert(
				math.abs(
					center(track.Thumb).X
						- inset.X
						- track.AbsolutePosition.X
						- x
						- (track.AbsoluteSize.X - 2 * x) * 34 / examples[name][1].max
				) < 1.6
			)
		elseif name == "p-slider-23" then
			local submit = assert(host:FindFirstChild("Submit", true))
			drag(center(submit), center(submit))
			assert(not submit.Interactable)
			task.wait(0.9)
			assert(message == "Volume: 100, 100", tostring(message))
		elseif name == "p-slider-22" then
			for _, n in host:GetDescendants() do
				if n:IsA("TextButton") and n.Text ~= "" then
					assert(n.Text == "Show 1 items", n.Text)
				end
			end
		elseif name == "p-slider-15" then
			assert(host:FindFirstChild("Readout", true).Text == "From $1,240+ to $1,240+", "price formatting")
		end
	end
end
root:unmount()
gui:Destroy()
return { dragCases = cases }
