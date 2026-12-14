-- REFERENCE
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local e = React.createElement
local Coss = require(r.Coss)
local FormResult = require(r.Coss.Selection).FormResult
local examples = require(r.Coss.generated.selections).checkExamples
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 50
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender
local clicks, checks, views = 0, 0, 0
local function click(b)
	local pos = b.AbsolutePosition + b.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	frame:Wait()
	frame:Wait()
	clicks += 1
end
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local width = if mode:find("wide") then 1024 else 390
	for _, pair in examples do
		local id = pair[1]
		local ref = cases[mode][id]
		local result
		local key = id .. mode
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, {
			[key] = e(
				"Frame",
				{
					Position = UDim2.fromOffset(220, 96),
					Size = UDim2.fromOffset(width, 300),
					BackgroundTransparency = 1,
				},
				{
					e(FormResult.Provider, {
						value = function(message)
							result = message
						end,
					}, { e(pair[2]) }),
				}
			),
		}))
		local host = assert(gui:WaitForChild(key, 4), key)
		task.wait(0.12)
		local buttons = {}
		for i, bounds in ref.bounds do
			local b = assert(host:FindFirstChild("Item" .. i, true), key)
			buttons[i] = b
			local pos = b.AbsolutePosition - host.AbsolutePosition
			assert(math.abs(pos.X - bounds[1]) <= 1 and math.abs(pos.Y - bounds[2]) <= 1, key .. " position " .. i)
			assert(
				math.abs(b.AbsoluteSize.X - bounds[3]) <= 1 and math.abs(b.AbsoluteSize.Y - bounds[4]) <= 1,
				key .. " size " .. i
			)
			assert(b.Interactable ~= ref.disabled[i], key .. " disabled " .. i)
		end
		local seen = {}
		local function check(v)
			for i, expected in ref.marks[v] do
				local b = buttons[i]
				local tick = b:FindFirstChild("Check", true)
				local mixed = b:FindFirstChild("Mixed", true)
				assert(
					(tick ~= nil) == (expected == "true") and (mixed ~= nil) == (expected == "mixed"),
					key .. " button " .. i .. " expected " .. expected .. " at view " .. v .. " click " .. clicks
				)
				if tick or mixed then
					assert((tick or mixed):FindFirstChild("Icon", true), key .. " missing SVG")
				end
				checks += 1
			end
			if not seen[v] then
				views += 1
				seen[v] = true
				if ref.submit[v] ~= "" and (mode == "darkwide" or v == 1) then
					result = nil
					local submit = assert(host:FindFirstChild("Submit", true))
					click(submit)
					assert(not submit.Interactable and submit:FindFirstChild("Icon"), key .. " busy")
					task.wait(0.9)
					assert(submit.Interactable and result == ref.submit[v], key .. " result " .. tostring(result))
				end
			end
		end
		check(1)
		for _, step in ref.steps do
			click(buttons[step.index])
			check(step.view)
		end
		local leaf = buttons[#buttons]
		assert(not leaf:FindFirstChild("FocusRing", true), key .. " resting keyboard ring")
		click(leaf)
		local on = leaf:FindFirstChild("Check", true) ~= nil
		assert(not leaf:FindFirstChild("FocusRing", true), key .. " pointer ring")
		mouse:SendKey(true, Enum.KeyCode.Space, false)
		frame:Wait()
		mouse:SendKey(false, Enum.KeyCode.Space, false)
		task.wait(0.09)
		assert((leaf:FindFirstChild("Check", true) ~= nil) ~= on, key .. " keyboard activation")
		assert(leaf:FindFirstChild("FocusRing", true), key .. " missing keyboard ring")
		for i in ref.marks do
			assert(seen[i], key .. " view skipped " .. i)
		end
	end
end
return { checks = checks, clicks = clicks, views = views }
