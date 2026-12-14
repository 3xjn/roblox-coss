--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.joined).routeExamples
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender

local function click(node)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local function find(host, name)
	return assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name)
end
local function has(host, label)
	for _, el in host:GetDescendants() do
		if (el:IsA("TextLabel") or el:IsA("TextButton")) and el.Text == label then
			return true
		end
	end
	return false
end
local function checkRange(host, i)
	local expected = tostring((i - 1) * 10 + 1) .. "-" .. tostring(i * 10)
	assert(has(host, expected), "missing " .. expected)
	assert(find(host, "Link1").Interactable == (i > 1), "previous " .. i)
	assert(find(host, "Link2").Interactable == (i < 10), "next " .. i)
end
assert(#examples == 6)
local count = 0
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local compact = mode:find("compact") ~= nil
	local hosts = {}
	for i, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(190, 20 + (i - 1) * 72), Size = UDim2.fromOffset(512, 60) },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 }, hosts))
	task.wait(0.5)
	for _, pair in examples do
		local id = pair[1]
		local host = gui[id]
		local first = find(host, "Link1")
		if id:find("navigation") then
			local marker = find(host, "segmented-control-indicator")
			for _, index in { 1, 3, 2, 1 } do
				local button = find(host, "Link" .. index)
				click(button)
				task.wait(0.2)
				assert((marker.AbsolutePosition - button.AbsolutePosition).Magnitude < 1.5, id .. " position " .. index)
				assert((marker.AbsoluteSize - button.AbsoluteSize).Magnitude < 1.5, id .. " width " .. index)
			end
		elseif id == "p-pagination-1" then
			assert(has(host, "Previous") == not compact, id .. " responsive label")
			assert(not has(host, "More pages"), id .. " screen reader text")
			local current = find(host, "Link3")
			local fill, caption = current, current
			if mode:find("light") then
				fill = find(current, "Fill")
				caption = find(current, "Caption")
				assert(caption.ZIndex > fill.ZIndex and caption.TextTransparency < 1, "hidden current page")
			end
			local paint = fill.BackgroundTransparency
			click(find(host, "Link4"))
			assert(fill.BackgroundTransparency == paint and caption.Text == "2", "placeholder link changed page")
		else
			local forward = find(host, "Link2")
			local selectRange = id == "p-pagination-3"
			assert(not first.Interactable and forward.Interactable, id .. " initial")
			if selectRange then
				checkRange(host, 1)
				assert(has(host, "Next") == not compact, id .. " button content")
			end
			assert(host.AbsoluteSize.X == 512, mode .. " host " .. host.AbsoluteSize.X)
			local x = forward.AbsolutePosition.X
			host.Size = UDim2.fromOffset(400, 60)
			task.wait(0.12)
			assert(
				math.abs(x - forward.AbsolutePosition.X - 112) < 2,
				mode .. id .. " responsive " .. x .. " to " .. forward.AbsolutePosition.X
			)
			for i = 2, 10 do
				click(forward)
				if selectRange then
					checkRange(host, i)
				end
			end
			assert(not forward.Interactable and first.Interactable, id .. " last")
			if selectRange then
				click(find(host, "Trigger"))
				local popup = assert(gui.Parent:WaitForChild("CossOverlay", 1))
				click(find(popup, "Option4"))
				assert(not popup.Parent, "option stayed open")
				checkRange(host, 4)
			end
			for i = if selectRange then 3 else 9, 1, -1 do
				click(first)
				if selectRange then
					checkRange(host, i)
				end
			end
			assert(not first.Interactable and forward.Interactable, id .. " return")
		end
		host.Size = UDim2.fromOffset(512, 60)
		count += 1
	end
end
root:unmount()
gui:Destroy()
return { count = count }
