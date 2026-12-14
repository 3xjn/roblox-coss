-- The comparison runner can stop on one of the live popup states.
local snapshot = nil
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local actions=require(r.Coss.generated.actions)
local examples = require(r.Coss.generated.selections)
local fields = require(r.Coss.generated.fields)
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function center(n)
	return n.AbsolutePosition + inset + n.AbsoluteSize / 2
end
local function move(n)
	mouse:SendMousePosition(if n then center(n) else Vector2.new(80, 460))
end
local function hint()
	local layer = playerGui:FindFirstChild("CossTooltip") or playerGui:FindFirstChild("CossFieldPopover")
	return layer and layer:FindFirstChild("Surface")
end
local cases = {
	{ "Tooltip1", "Helpful hint" },
	{ "Tooltip2", "Bold", "Italic", "Underline" },
	{ "Tooltip3", "Make text bold", "Apply italic formatting to text", "Underline text" },
	{ "Tooltip4", "Copy shareable link", "Share via email", "Share to social media" },
	{ "InputGroup21", "Enter your username" },
	{ "InputGroup28", "Attach file", "Insert image" },
	{ "InputGroup29", "Record voice message", "Send" },
	{ "Input8", "The URL of your website" },
	{ "InputGroup7", "Min. 8 characters" },
	{ "InputGroup12", "We'll use this to send you notifications" },
}
local checked = 0
local timing = {}
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	for id, example in cases do
		if snapshot and (snapshot.mode ~= mode or snapshot.id ~= id) then
			continue
		end
		move(nil)
		local key = mode .. example[1]
		local demo = examples[example[1]] or actions[example[1]] or fields[example[1]]
		local color = require(r.Coss.styles).themes[mode].body.surface.BackgroundColor3
		root:render(
			e(
				Coss.Provider,
				{ dark = mode:find("dark") ~= nil, viewport = if mode:find("compact") then 390 else 1024 },
				{
					Canvas = e("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = color }, {
						Host = e("Frame", {
							Position = UDim2.fromOffset(260, 240),
							Size = UDim2.fromOffset(256, 150),
							ClipsDescendants = true,
							BackgroundTransparency = 1,
						}, { [key] = e(demo) }),
					}),
				}
			)
		)
		task.wait(0.15)
		local canvas = assert(gui:WaitForChild("Canvas", 5), key .. " did not mount")
		local host = assert(canvas:WaitForChild("Host", 2))
		game:GetService("RunService").PreRender:Wait()
		local buttons = {}
		for _, node in host:GetDescendants() do
			if node.Name == "HintAnchor" then
				table.insert(buttons, node.Parent)
			end
		end
		table.sort(buttons, function(a, b)
			return if id == 4
				then a.AbsolutePosition.Y < b.AbsolutePosition.Y
				else a.AbsolutePosition.X < b.AbsolutePosition.X
		end)
		assert(#buttons == #example - 1, key .. " targets " .. #buttons)
		for i, b in buttons do
			move(b)
			local delayed = i == 1 or id == 7
			if id >= 8 then
				task.wait(0.5)
			elseif delayed then
				task.wait(0.28)
				assert(not hint(), key .. " opened early")
				task.wait(0.42)
			else
				task.wait(0.13)
			end
			local tip = assert(hint(), key .. " missing " .. i)
			assert(tip.Text == example[i + 1], key .. " got " .. tip.Text)
			assert(tip.TextFits, key .. " clipped " .. tip.Text)
			local anchor = b.AbsolutePosition
			local gap = if id == 4
				then tip.AbsolutePosition.X - anchor.X - b.AbsoluteSize.X
				else anchor.Y - tip.AbsolutePosition.Y - tip.AbsoluteSize.Y
			assert(math.abs(gap - 4) <= 1, key .. " gap " .. gap)
			checked += 1
			if snapshot and i == snapshot.index then
				return {
					text = tip.Text,
					x = tip.AbsolutePosition.X + inset.X,
					y = tip.AbsolutePosition.Y + inset.Y,
					width = tip.AbsoluteSize.X,
					height = tip.AbsoluteSize.Y,
				}
			end
		end
		if mode == "darkwide" and id == 3 then
			local frame = game:GetService("RunService").RenderStepped
			for _, active in { true, false } do
				local dt, sum = {}, 0
				for i = 1, 180 do
					move(if active then buttons[1 + i % 2] else nil)
					local t = frame:Wait() * 1000
					sum += t
					dt[i] = t
				end
				table.sort(dt)
				timing[if active then "switch" else "outside"] =
					{ fps = math.round(180000 / sum), p95 = dt[171], max = dt[180] }
			end
			move(buttons[1])
			task.wait(0.2)
			assert(not hint(), "Group timeout did not reset")
			move(nil)
			task.wait(0.55)
			assert(not hint(), "Pending hint survived leave")
		end
		if id == 1 then
			mouse:SendMouseButton(center(buttons[1]), Enum.UserInputType.MouseButton1, true, 0)
			mouse:SendMouseButton(center(buttons[1]), Enum.UserInputType.MouseButton1, false, 0)
			task.wait(0.12)
			assert(not hint(), "Click left tooltip open")
		end
		move(nil)
		task.wait(if id >= 8 then 0.22 else 0.12)
		assert(not hint(), key .. " stale hint")
		if mode == "darkwide" and (id == 1 or id == 4) then
			local b = buttons[1]
			host.Position = if id == 4 then UDim2.new(1, -60, 0, 250) else UDim2.fromOffset(280, 8)
			task.wait(0.15)
			move(b)
			task.wait(0.75)
			local t = assert(hint(), "collision " .. key)
			assert(
				if id == 4
					then t.AbsolutePosition.X + t.AbsoluteSize.X < b.AbsolutePosition.X
					else t.AbsolutePosition.Y > b.AbsolutePosition.Y,
				key .. " did not flip"
			)
			move(nil)
			host.Position = UDim2.fromOffset(260, 240)
			task.wait(0.12)
		end
	end
end
root:unmount()
gui:Destroy()
return { checked = checked, timing = timing }
