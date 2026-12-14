--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.selections).accordionExamples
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
	clicks += 1
end
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local width = if mode:find("wide") then 1024 else 390
	local hosts = {}
	for _, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(110, 110), Size = UDim2.fromOffset(width, 500), Visible = false },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, hosts))
	task.wait(0.5)
	for _, pair in examples do
		local id = pair[1]
		local host = gui[id]
		host.Visible = true
		task.wait(0.1)
		local function item(i)
			return assert(host:FindFirstChild("Item" .. i, true), id)
		end
		local function check(index)
			local expected = cases[mode][id][index + 1]
			local context = mode .. " " .. id .. " state " .. index
			for i, rect in expected.items do
				local node = item(i)
				assert(
					math.abs(node.AbsoluteSize.Y - rect[4]) < 1,
					context .. " item " .. i .. " height " .. node.AbsoluteSize.Y .. " expected " .. rect[4]
				)
				assert(
					math.abs(node.AbsolutePosition.Y - host.AbsolutePosition.Y - rect[2]) < 1,
					context .. " position " .. i
				)
				assert(node.Trigger.Title.Text == expected.titles[i], context .. " title")
				assert(math.abs(node.Trigger.Chevron.Rotation - expected.angles[i]) < 1, context .. " rotation")
				if expected.texts[i] ~= "" then
					assert(
						node.Panel.Content.Body.Text:gsub("%-\n", "-"):gsub("\n", " ") == expected.texts[i],
						context .. " panel"
					)
				end
				checks += 1
			end
			if expected.status ~= "" then
				assert(host:FindFirstChild("Status", true).Text == expected.status, context .. " status")
			end
		end
		check(0)
		for _, step in routes[id] do
			click(if step[1] == 4 then host:FindFirstChild("Action", true) else item(step[1]).Trigger)
			task.wait(0.29)
			check(step[2])
		end
		click(item(1).Trigger)
		task.wait(0.08)
		click(item(1).Trigger)
		task.wait(0.30)
		local states = cases[mode][id]
		local final = states[states[#states].next[1] + 1].next[1]
		check(final)
		if mode == "darkwide" then
			for _, k in { Enum.KeyCode.Down, Enum.KeyCode.Return } do
				mouse:SendKey(true, k, false)
				frame:Wait()
				mouse:SendKey(false, k, false)
				task.wait(0.3)
				assert(item(2).Trigger:FindFirstChild("FocusRing"), "keyboard focus " .. id)
			end
			check(states[final + 1].next[2])
		end
		host.Visible = false
	end
end
root:unmount()
gui:Destroy()
return { checks = checks, clicks = clicks }
