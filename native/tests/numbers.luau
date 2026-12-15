--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.fields).quantityExamples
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
local function press(k)
	mouse:SendKey(true, k, false)
	frame:Wait()
	mouse:SendKey(false, k, false)
	task.wait(0.075)
end

local form = require(r.Coss.Selection).FormResult
local count = 0
local function drag(node, dx, delay)
	-- Send integer screen coordinates so the initial press and movement
	-- use the same pixel center even when the scrub label has odd width.
	local center = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	local pos = Vector2.new(math.round(center.X), math.round(center.Y))
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(delay)
	pos += Vector2.new(dx, 0)
	mouse:SendMousePosition(pos)
	task.wait(0.07)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.09)
end
assert(#examples == 13)
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local compact = mode:find("compact") ~= nil
	local result
	local hosts = {}
	for _, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(110, 110), Size = UDim2.fromOffset(320, 180), Visible = false },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(
		e(
			Coss.Provider,
			{ dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 },
			{ e(form.Provider, {
				value = function(v)
					result = v
				end,
			}, hosts) }
		)
	)
	task.wait(0.5)
	for _, pair in examples do
		local id = pair[1]
		local key = tonumber(id:match("(%d+)$"))
		local host = gui[id]
		host.Visible = true
		task.wait(0.05)
		local function find(name)
			return assert(host:FindFirstChild(name, true), id .. " missing " .. name)
		end
		local function all(name)
			local list = {}
			for _, node in host:GetDescendants() do
				if node:IsA("GuiObject") and node.Name == name then
					table.insert(list, node)
				end
			end
			table.sort(list, function(a, b)
				return a.AbsolutePosition.Y < b.AbsolutePosition.Y
			end)
			return list
		end
		local boxes = all("Number")
		assert(#boxes == (if key == 9 then 2 else 1), id)
		local box = boxes[1]
		local expectedHeight = (if compact then 36 else 32) + (if key == 2 then -4 elseif key == 3 then 4 else 0)
		if id == "p-input-group-6" then
			assert(box.Text == "10" and box.TextXAlignment == Enum.TextXAlignment.Left, id)
			assert(find("number-field-group").AbsoluteSize == Vector2.new(320, expectedHeight), id .. " bounds")
			local labels = {}
			for _, n in host:GetDescendants() do
				if n:IsA("TextLabel") then labels[n.Text] = true end
			end
			assert(labels["€"] and labels["EUR"], id .. " addons")
			local addons = all("Focus")
			assert(#addons == 2, id .. " focus targets")
			for _, addon in addons do
				click(addon)
				assert(box:IsFocused() and find("FocusRing"), id .. " focus")
				box:ReleaseFocus()
				task.wait(0.1)
			end
			click(box)
			press(Enum.KeyCode.Up)
			assert(box.Text == "11", id .. " step")
			box.Text = "1234.56789"
			box:ReleaseFocus()
			task.wait(0.1)
			assert(box.Text == "1,234.568", id .. " format " .. box.Text)
			host.Visible = false
			count += 1
			continue
		end
		assert(box.Parent.AbsoluteSize.Y == expectedHeight, id .. " height " .. box.Parent.AbsoluteSize.Y)
		if key == 10 then
			assert(box.Parent.AbsoluteSize.X == 256, id)
		end
		if key == 4 then
			click(find("Plus"))
			assert(box.Text == "42" and not box.TextEditable and not box:IsFocused(), id)
		else
			click(all("Plus")[1])
			local expected = if key == 7
				then "6"
				elseif key == 8 then "$1.00"
				elseif key == 9 then "10"
				elseif key == 10 or id == "p-field-17" then "2"
				else "1"
			assert(box.Text == expected, id .. " plus " .. box.Text)
			assert(box:IsFocused() and find("FocusRing"), id .. " focus")
			if key == 1 then
				press(Enum.KeyCode.Up)
				assert(box.Text == "2", id .. " up " .. box.Text)
				mouse:SendKey(true, Enum.KeyCode.LeftShift, false)
				press(Enum.KeyCode.Down)
				mouse:SendKey(false, Enum.KeyCode.LeftShift, false)
				assert(box.Text == "-8", id .. " shift " .. box.Text)
				drag(find("Plus"), 100, 0.62)
				local now = tonumber(box.Text)
				task.wait(0.17)
				assert(now and now > -7 and tonumber(box.Text) == now, id .. " hold " .. box.Text)
			elseif key == 5 then
				box:ReleaseFocus()
				click(find("Focus"))
				assert(box:IsFocused(), id .. " label")
			elseif key == 6 then
				drag(find("Scrub"), 12, 0.07)
				assert(box.Text == "13", id .. " scrub " .. box.Text)
			elseif key == 7 then
				box.Text = "250"
				box:ReleaseFocus()
				task.wait(0.07)
				assert(box.Text == "10", id .. " max " .. box.Text)
				click(find("Plus"))
				assert(box.Text == "10", id .. " cap")
				press(Enum.KeyCode.Home)
				assert(box.Text == "0", id .. " min " .. box.Text)
			elseif key == 8 then
				box.Text = "-1234.56789"
				box:ReleaseFocus()
				task.wait(0.07)
				assert(box.Text == "-$1,234.57", id .. " currency " .. box.Text)
			elseif key == 9 then
				click(all("Minus")[2])
				assert(box.Text == "10" and boxes[2].Text == "-0.1", id .. " independent " .. boxes[2].Text)
				boxes[2]:ReleaseFocus()
			elseif key == 10 then
				result = nil
				click(find("Submit"))
				assert(not find("Submit").Interactable and find("Icon"), id .. " busy")
				click(find("Plus"))
				task.wait(0.8)
				assert(result == "Quantity: 2" and find("Submit").Interactable, id .. " result " .. tostring(result))
			end
			box:ReleaseFocus()
		end
		host.Visible = false
		count += 1
	end
end
root:unmount()
gui:Destroy()
return { count = count }
