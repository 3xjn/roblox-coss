--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.joined).joinedExamples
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
local function outside()
	local p = Vector2.new(80, 180)
	mouse:SendMousePosition(p)
	frame:Wait()
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.12)
end
local function press(k)
	mouse:SendKey(true, k, false)
	frame:Wait()
	mouse:SendKey(false, k, false)
	task.wait(0.075)
end

local count, opened = 0, 0
local playerGui = gui.Parent
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end
local function send(node, button)
	local p = point(node)
	mouse:SendMousePosition(p)
	frame:Wait()
	mouse:SendMouseButton(p, button, true, 0)
	frame:Wait()
	mouse:SendMouseButton(p, button, false, 0)
	task.wait(0.09)
end
local snapshot = nil
assert(#examples == 48)
local follow = require(r.Coss.Joined).LinkHandler
local href
local function hasText(root, label)
	for _, child in root:GetDescendants() do
		if (child:IsA("TextLabel") or child:IsA("TextButton")) and child.Text == label then
			return child
		end
	end
end
local choices = {
	["p-menu-3"] = "check",
	["p-context-menu-4"] = "check",
	["p-menu-4"] = "radio",
	["p-context-menu-7"] = "radio",
	["p-menu-9"] = "switch",
	["p-context-menu-8"] = "switch",
}
local function checked(panel, i, kind)
	local row = assert(panel:FindFirstChild("Item" .. i, true))
	local label = assert(row:FindFirstChildWhichIsA("TextLabel", true))
	assert(label.TextXAlignment == Enum.TextXAlignment.Left, "menu label alignment")
	if kind ~= "switch" then
		local icon = assert(row:FindFirstChild("Icon", true))
		return icon.Parent.Parent.Visible
	end
	for _, n in row:GetDescendants() do
		if
			n:IsA("Frame")
			and n.AbsoluteSize.X == n.AbsoluteSize.Y
			and n.AbsoluteSize.X >= 12
			and n.Parent:IsA("Frame")
			and n.Parent.Parent.Visible
			and n.Parent.AbsoluteSize.X > n.AbsoluteSize.X
		then
			return n.AbsolutePosition.X - n.Parent.AbsolutePosition.X > 2
		end
	end
	error("missing switch thumb")
end
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local compact = mode:find("compact") ~= nil
	if snapshot and not snapshot:find(mode) then
		continue
	end
	local hosts = {}
	for _, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(150, 115), Size = UDim2.fromOffset(380, 180), Visible = false },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(
		e(
			Coss.Provider,
			{ dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 },
			e(follow.Provider, {
				value = function(path)
					href = path
				end,
			}, hosts)
		)
	)
	task.wait(0.5)
	for _, pair in examples do
		local id = pair[1]
		local variant = if id == "p-popover-3"
			then "shared"
			elseif id == "p-popover-4" then "booking"
			elseif id == "p-group-11" then "forks"
			else ""
		if snapshot and snapshot ~= mode .. "/" .. variant then
			continue
		end
		local host = assert(gui:WaitForChild(id, 5), id .. " failed to mount")
		if id == "p-menu-1" then
			host.Position = UDim2.fromOffset(370, 15)
		end
		host.Visible = true
		task.wait(0.05)
		local function find(name)
			return host:FindFirstChild(name, true)
		end
		local trigger = find("Trigger")
		local box = host:FindFirstChildWhichIsA("TextBox", true)
		href = nil
		if id:match("^p%-input%-") then
			local chat = id == "p-input-group-17"
			local address = id == "p-input-10"
			local start = trigger.AbsolutePosition
			assert(box and box.MultiLine == chat, id .. " editor")
			assert(box.Text == (if chat or address then "" else "hello@coss.com"), id .. " initial")
			click(if address then find("Focus") else box)
			assert(box:IsFocused() and find("FocusRing"), id .. " focus")
			local draft = if chat then "one\ntwo\nthree\nfour\nfive" else "edited"
			box.Text = draft
			task.wait(0.16)
			if chat then
				local delta = if compact then 48 else 40
				assert(
					trigger.AbsolutePosition.Y - start.Y == delta,
					id .. " growth " .. tostring(trigger.AbsolutePosition.Y - start.Y)
				)
				assert(hasText(host, "78% used"), id .. " usage")
			end
			box:ReleaseFocus()
			task.wait(0.12)
			host.Size = UDim2.fromOffset(460, 220)
			task.wait(0.1)
			assert(find("input-group").AbsoluteSize.X == 460, id .. " fluid width")
			if address then
				local star = find("Button2")
				local function ink()
					local total = 0
					for _, n in star.Icon:GetChildren() do
						if n:IsA("Frame") then
							total += n.AbsoluteSize.X * (1 - n.BackgroundTransparency)
						end
					end
					return total
				end
				local blank = ink()
				click(star)
				assert(ink() > blank, id .. " filled")
				click(star)
				assert(math.abs(ink() - blank) < 0.01, id .. " reset")
			elseif chat then
				for _, tip in { { find("Button2"), "Send" }, { trigger, "Add files and more" } } do
					mouse:SendMousePosition(point(tip[1]))
					local hint = assert(playerGui:WaitForChild("CossTooltip", 1.5), id .. " hint")
					assert(hint.Surface.Text == tip[2], id .. " hint text")
					mouse:SendMousePosition(Vector2.new(80, 180))
					task.wait(0.12)
					assert(not hint.Parent, id .. " hint dismissal")
				end
			end
			click(trigger)
			local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id .. " open")
			local panel = overlay.Surface
			local offset = if address then -5 elseif chat then 0 else trigger.AbsoluteSize.X - panel.AbsoluteSize.X + 4
			local gap = if address then 6 elseif chat then 4 else 8
			local expected = trigger.AbsolutePosition + Vector2.new(offset, trigger.AbsoluteSize.Y + gap)
			assert(
				(panel.AbsolutePosition - expected).Magnitude < 1,
				id .. " position " .. tostring(panel.AbsolutePosition) .. " expected " .. tostring(expected)
			)
			if address then
				assert(hasText(panel, "Your connection is not secure."), id .. " title")
				outside()
			elseif chat then
				assert(hasText(panel, "Add photos & files") and hasText(panel, "Deep research"), id .. " commands")
				click(assert(hasText(panel, "Thinking")))
			else
				assert(hasText(host, "Primary"), id .. " badge")
				assert(not panel:FindFirstChild("Item1", true).Interactable, id .. " disabled")
				press(Enum.KeyCode.Down)
				press(Enum.KeyCode.Return)
				assert(overlay.Parent, id .. " disabled row")
				click(assert(hasText(panel, "Delete")))
			end
			assert(not overlay.Parent and box.Text == draft, id .. " dismiss or draft lost")
			if chat then
				box.Text = ""
				task.wait(0.15)
				assert(trigger.AbsolutePosition.Y == start.Y, id .. " shrink")
			end
		elseif variant == "shared" then
			local bell, person = assert(find("Trigger1"), id), assert(find("Trigger2"), id)
			click(bell)
			local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id)
			local panel = overlay.Surface
			assert(hasText(panel, "Notifications") and panel.AbsoluteSize == Vector2.new(307, 78), id .. " bell")
			click(person)
			assert(overlay.Parent and hasText(panel, "Mark Andersson"), id .. " switch to profile")
			assert(panel.AbsoluteSize == Vector2.new(226, if compact then 114 else 110), id .. " profile size")
			assert(panel:FindFirstChild("avatar-image", true) or hasText(panel, "MA"), id .. " photo")
			assert(
				math.abs(panel.AbsolutePosition.X + 113 - person.AbsolutePosition.X - person.AbsoluteSize.X / 2) < 1,
				id .. " profile alignment"
			)
			click(hasText(panel, "Log out"))
			assert(overlay.Parent, id .. " unexpected dismissal")
			click(bell)
			assert(overlay.Parent and hasText(panel, "Notifications"), id .. " switch back")
			if snapshot then
				local pos = panel.AbsolutePosition + inset
				return {
					screen = tostring(pos),
					pos = tostring(pos),
					size = tostring(panel.AbsoluteSize),
					viewport = tostring(Vector2.new(if compact then 390 else 1024, overlay.AbsoluteSize.Y)),
					trigger = tostring(host.AbsolutePosition + inset),
				}
			end
			click(bell)
			assert(not overlay.Parent, id .. " close with same trigger")
			click(person)
			overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id)
			assert(hasText(overlay, "Product Designer"), id .. " open profile directly")
			outside()
			assert(not overlay.Parent, id .. " dismiss")
		elseif variant ~= "" then
			local booking = variant == "booking"
			host.Position = UDim2.fromOffset(if compact then 188 else 420, 115)
			task.wait(0.09)
			click(trigger)
			local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id)
			local panel = overlay.Surface
			local size =
				Vector2.new(if booking then 336 else 256, if booking then (if compact then 212 else 202) else 98)
			assert(panel.AbsoluteSize == size, id .. " " .. tostring(panel.AbsoluteSize))
			local expected = trigger.AbsolutePosition + trigger.AbsoluteSize + Vector2.new(-size.X, 4)
			assert(
				(panel.AbsolutePosition - expected).Magnitude < 1,
				id .. " placement " .. tostring(panel.AbsolutePosition)
			)
			if snapshot then
				local pos = panel.AbsolutePosition + inset
				return {
					screen = tostring(pos),
					pos = tostring(pos),
					size = tostring(size),
					viewport = tostring(Vector2.new(if compact then 390 else 1024, overlay.AbsoluteSize.Y)),
					trigger = tostring(host.AbsolutePosition + inset),
				}
			end
			if booking then
				local function verify(mask)
					local count = 0
					local labels = { "9:00 – 9:30am", "10:00 – 10:30am", "11:00 – 11:30am" }
					for j, name in labels do
						local row = assert(hasText(panel, name), id .. name).Parent
						local checked = bit32.btest(mask, 2 ^ (j - 1))
						assert((row:FindFirstChild("Check", true) ~= nil) == checked, id .. " mask " .. mask)
						if checked then
							count += 1
						end
					end
					assert(hasText(panel, tostring(count)), id .. " count " .. count)
					local reject = assert(hasText(panel, "Reject selected"), id)
					local confirm = assert(hasText(panel, "Confirm selected"), id).Parent
					assert(reject.Interactable == (count > 0) and confirm.Interactable == (count > 0), id .. " enabled")
					return labels
				end
				local mask = 7
				local labels = verify(mask)
				for _, j in { 1, 2, 1, 3, 1, 2, 1 } do
					click(hasText(panel, labels[j]))
					mask = bit32.bxor(mask, 2 ^ (j - 1))
					verify(mask)
					if mask == 0 then
						click(hasText(panel, "Confirm selected"))
						assert(overlay.Parent, id .. " disabled action closed")
					end
				end
				click(hasText(panel, "Confirm selected"))
				assert(not overlay.Parent, id .. " confirm")
				click(trigger)
				overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id)
				panel = overlay.Surface
				verify(mask)
				click(hasText(panel, "Reject selected"))
			else
				assert(hasText(panel, "Existing forks"), id)
				local desc = assert(panel:FindFirstChild("popover-description", true), id)
				assert(desc.Text:find("\n") and desc.TextFits, id .. " wrapping " .. desc.Text)
				host.Position = UDim2.fromOffset(10, 115)
				task.wait(0.12)
				assert(math.abs(panel.AbsolutePosition.X - trigger.AbsolutePosition.X) < 1, id .. " flip")
				outside()
			end
			assert(not overlay.Parent, id .. " dismissal")
		elseif id:match("^p%-breadcrumb") then
			local trail = assert(find("Trail"), id)
			local tall = trail.AbsoluteSize.Y
			assert(tall > 0 and tall <= 32, id .. " height " .. tall)
			host.Size = UDim2.fromOffset(180, 180)
			task.wait(0.09)
			assert(trail.AbsoluteSize.Y > tall, id .. " wrap")
			host.Size = UDim2.fromOffset(380, 180)
			task.wait(0.09)
			assert(trail.AbsoluteSize.Y == tall, id .. " restore")
			click(find("Button1"))
			assert(href == "/", id .. " home")
			if id == "p-breadcrumb-7" then
				assert(hasText(trail, "Orion"), id)
				click(trigger)
				local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id)
				click(assert(hasText(overlay, "Dorado"), id .. " option"))
				assert(hasText(trail, "Dorado") and not overlay.Parent, id .. " selection")
			else
				click(find("Button3") or find("Button2"))
				assert(href == "/docs", id .. " docs")
				if trigger then
					click(trigger)
					local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id)
					click(overlay:FindFirstChild("Item2", true))
					assert(href == "/particles" and not overlay.Parent, id .. " menu")
				end
			end
		elseif find("Picker0") then
			assert(box and trigger, id)
			click(box)
			assert(box:IsFocused() and find("FocusRing"), id .. " focus")
			box:ReleaseFocus()
			task.wait(0.08)
			assert(not find("FocusRing"), id .. " blur")
		elseif trigger then
			local context = id:find("context") ~= nil
			local hover = id == "p-menu-2"
			if id == "p-group-5" then
				assert(not find("Button2").Interactable, id)
			end
			if id == "p-group-1" then
				local before = find("Before")
				local old = before.BackgroundTransparency
				mouse:SendMousePosition(point(find("Button1")))
				task.wait(0.12)
				if mode:find("dark") then
					assert(old ~= before.BackgroundTransparency, id .. " hover")
				end
			end
			if hover then
				mouse:SendMousePosition(point(trigger))
				task.wait(0.28)
			else
				send(trigger, if context then Enum.UserInputType.MouseButton2 else Enum.UserInputType.MouseButton1)
			end
			local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id .. " open")
			local panel = overlay:WaitForChild("Surface", 1)
			local first = assert(panel:FindFirstChild("Item1", true), id)
			local second = assert(panel:FindFirstChild("Item2", true), id)
			assert(panel.AbsolutePosition.Y >= trigger.AbsolutePosition.Y, id .. " placement")
			if id:match("^p%-group") then
				assert(
					math.abs(
						panel.AbsolutePosition.X
							+ panel.AbsoluteSize.X
							- trigger.AbsolutePosition.X
							- trigger.AbsoluteSize.X
					) < 2,
					id .. " align"
				)
			end
			local normal = first.BackgroundTransparency
			press(Enum.KeyCode.Down)
			assert(first.BackgroundTransparency < normal, id .. " arrow")
			press(Enum.KeyCode.Down)
			assert(second.BackgroundTransparency < normal and first.BackgroundTransparency == normal, id .. " next")
			local kind = choices[id]
			if id == "p-menu-1" then
				assert(not second.Interactable, id .. " disabled")
				press(Enum.KeyCode.Return)
				assert(overlay.Parent, id .. " disabled activation")
				click(panel:FindFirstChild("Item5", true))
				click(panel:FindFirstChild("Item8", true))
				click(panel:FindFirstChild("Item9", true))
				click(panel:FindFirstChild("Item11", true))
				assert(
					checked(panel, 5, "check")
						and not checked(panel, 8, "radio")
						and checked(panel, 9, "radio")
						and checked(panel, 11, "switch"),
					id .. " mixed"
				)
				press(Enum.KeyCode.Down)
				press(Enum.KeyCode.Right)
				local middle = assert(overlay:WaitForChild("Submenu1", 1), id .. " first level")
				assert(middle:FindFirstChild("Item1", true).BackgroundTransparency < normal, id .. " keyboard entry")
				press(Enum.KeyCode.Down)
				press(Enum.KeyCode.Right)
				local deep = assert(overlay:WaitForChild("Submenu2", 1), id .. " second level")
				assert(deep.AbsolutePosition.Y + deep.AbsoluteSize.Y <= gui.AbsoluteSize.Y, id .. " clamp")
				press(Enum.KeyCode.Left)
				assert(not deep.Parent and middle.Parent, id .. " back")
				press(Enum.KeyCode.Right)
				local openedAgain = assert(overlay:WaitForChild("Submenu2", 1), id .. " return")
				press(Enum.KeyCode.End)
				assert(openedAgain:FindFirstChild("Item9", true).BackgroundTransparency < normal, id .. " end")
				press(Enum.KeyCode.Return)
			elseif id == "p-menu-7" or id == "p-context-menu-3" then
				local sub = panel:FindFirstChild(if context then "Item4" else "Item2", true)
				mouse:SendMousePosition(point(sub))
				local child = assert(overlay:WaitForChild("Submenu1", 1), id .. " hover open")
				task.wait(0.1)
				assert(
					math.abs(child.AbsolutePosition.X - sub.AbsolutePosition.X - sub.AbsoluteSize.X) <= 1,
					id .. " horizontal"
				)
				assert(math.abs(child.AbsolutePosition.Y - sub.AbsolutePosition.Y + 5) <= 1, id .. " vertical")
				mouse:SendMousePosition(point(first))
				task.wait(0.18)
				assert(not child.Parent, id .. " sibling close")
				mouse:SendMousePosition(point(sub))
				local reopened = assert(overlay:WaitForChild("Submenu1", 1), id .. " hover return")
				task.wait(0.12)
				click(reopened:FindFirstChild("Item2", true))
			elseif kind then
				local radio = kind == "radio"
				assert(checked(panel, 1, kind) == not radio and not checked(panel, 2, kind), id .. " initial")
				if radio then
					assert(checked(panel, 3, kind), id .. " default")
				end
				local indicator = second:FindFirstChild("Icon", true)
				press(Enum.KeyCode.Return)
				if indicator then
					assert(indicator == second:FindFirstChild("Icon", true), id .. " indicator remounted")
				end
				assert(overlay.Parent and checked(panel, 2, kind), id .. " enter")
				if radio then
					assert(not checked(panel, 3, kind), id .. " exclusive")
				end
				press(Enum.KeyCode.Space)
				assert(checked(panel, 2, kind) == radio, id .. " repeat")
				click(panel:FindFirstChild("Item1", true))
				assert(checked(panel, 1, kind) == radio and not checked(panel, 2, kind), id .. " click")
				outside()
				send(trigger, if context then Enum.UserInputType.MouseButton2 else Enum.UserInputType.MouseButton1)
				local fresh = assert(playerGui:WaitForChild("CossOverlay", 1)).Surface
				assert(checked(fresh, 1, kind) == not radio and not checked(fresh, 2, kind), id .. " reset")
				outside()
				opened += 1
			elseif id == "p-menu-8" then
				press(Enum.KeyCode.Return)
			elseif hover then
				mouse:SendMousePosition(point(second))
				task.wait(0.12)
				assert(overlay.Parent, id .. " hover bridge")
				mouse:SendMousePosition(Vector2.new(60, 170))
				task.wait(0.15)
			else
				click(second)
			end
			assert(not playerGui:FindFirstChild("CossOverlay"), id .. " dismiss")
			if id == "p-menu-5" or id == "p-context-menu-2" then
				assert(href == "/particles", id .. " href")
			end
			if id == "p-menu-7" then
				host.Position = UDim2.new(1, -110, 0, 100)
				task.wait(0.09)
				click(trigger)
				local edge = assert(playerGui:WaitForChild("CossOverlay", 1))
				local anchor = edge.Surface:FindFirstChild("Item2", true)
				mouse:SendMousePosition(point(anchor))
				local flipped = assert(edge:WaitForChild("Submenu1", 1), id .. " right edge")
				task.wait(0.1)
				assert(
					math.abs(flipped.AbsolutePosition.X + flipped.AbsoluteSize.X - anchor.AbsolutePosition.X) <= 1,
					id .. " left placement"
				)
				click(flipped:FindFirstChild("Item1", true))
				assert(not edge.Parent, id .. " leaf dismissal")
				opened += 1
			end
			if id == "p-menu-6" then
				host.Position = UDim2.new(1, -115, 1, -50)
				task.wait(0.08)
				click(trigger)
				local edge = assert(playerGui:WaitForChild("CossOverlay", 1), id .. " reopen").Surface
				assert(edge.AbsolutePosition.Y + edge.AbsoluteSize.Y <= trigger.AbsolutePosition.Y, id .. " flip")
				assert(edge.AbsolutePosition.X + edge.AbsoluteSize.X <= gui.AbsoluteSize.X, id .. " clamp")
				press(Enum.KeyCode.B)
				assert(edge:FindFirstChild("Item2", true).BackgroundTransparency < normal, id .. " typeahead")
				outside()
				assert(not playerGui:FindFirstChild("CossOverlay"), id .. " outside")
			end
			opened += 1
		elseif box then
			local old = box.AbsoluteSize.X
			host.Size = UDim2.fromOffset(180, 180)
			task.wait(0.08)
			assert(
				box.AbsoluteSize.X < old and box.AbsoluteSize.X > 0,
				id .. " resize " .. old .. " " .. box.AbsoluteSize.X
			)
			local line = assert(find("separator"), id)
			local initial = line.AbsolutePosition.X
			if id == "p-group-22" then
				local boxes = {}
				for _, n in host:GetDescendants() do
					if n:IsA("TextBox") then
						table.insert(boxes, n)
					end
				end
				table.sort(boxes, function(a, b)
					return a.AbsolutePosition.X < b.AbsolutePosition.X
				end)
				assert(#boxes == 2 and boxes[1].PlaceholderText == "From" and boxes[2].PlaceholderText == "To", id)
				for i, n in boxes do
					click(n)
					assert(n:IsFocused() and find("FocusRing"), id .. " focus " .. i)
					assert(line.AbsolutePosition.X - initial == (if i == 1 then -1 else 1), id .. " line " .. i)
					n.Text = tostring(i * 12)
				end
				boxes[2]:ReleaseFocus()
				task.wait(0.08)
				assert(boxes[1].Text == "12" and boxes[2].Text == "24", id)
			else
				click(find("Focus") or box)
				assert(box:IsFocused() and find("FocusRing"), id .. " focus")
				assert(math.abs(line.AbsolutePosition.X - initial) == 1, id .. " separator")
				box.Text = "Edited"
				box:ReleaseFocus()
				task.wait(0.08)
				assert(
					not find("FocusRing") and box.Text == "Edited" and line.AbsolutePosition.X == initial,
					id .. " blur"
				)
			end
		elseif id == "p-group-9" then
			assert(find("Button2").AbsolutePosition.Y > find("Button1").AbsolutePosition.Y, id)
		elseif id == "p-group-10" then
			assert(find("Button7"), id)
		else
			error(id)
		end
		host.Size = UDim2.fromOffset(380, 180)
		host.Position = UDim2.fromOffset(150, 115)
		host.Visible = false
		count += 1
	end
end
root:unmount()
gui:Destroy()
return { count = count, opened = opened }
