--!optimize 2
-- Fresh Play session, desktop viewport. Exercise real buttons and text changes.
local player = game.Players.LocalPlayer
local root = player.PlayerGui
local gallery = root:WaitForChild("NativeCoss", 8):WaitForChild("Gallery", 5)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local left = Enum.UserInputType.MouseButton1
local clicks = 0
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end
local function move(node)
	mouse:SendMousePosition(if node then point(node) else Vector2.new(140, 150))
	task.wait(0.08)
end
local function click(node, button)
	assert(node, "missing click target")
	move(node)
	local pos = point(node)
	mouse:SendMouseButton(pos, button or left, true, 0)
	task.wait(0.04)
	mouse:SendMouseButton(pos, button or left, false, 0)
	clicks += 1
	task.wait(0.14)
end
local function find(parent, name)
	return (assert(parent:FindFirstChild(name, true), parent.Name .. " missing " .. name))
end
local function text(parent, value)
	for _, n in parent:GetDescendants() do
		if (n:IsA("TextLabel") or n:IsA("TextButton")) and n.Text == value then
			return n
		end
	end
	error(parent.Name .. " has no " .. value)
end
click(gallery.Navigation.Sections.Examples)
local page = gallery:WaitForChild("Examples", 2)
local function sample(name)
	local node = find(page, name)
	if
		point(node).Y < page.AbsolutePosition.Y + inset.Y
		or point(node).Y + node.AbsoluteSize.Y / 2 > page.AbsolutePosition.Y + inset.Y + page.AbsoluteSize.Y
	then
		page.CanvasPosition =
			Vector2.new(0, node.AbsolutePosition.Y - page.AbsolutePosition.Y + page.CanvasPosition.Y - 25)
		task.wait(0.1)
	end
	return node
end
local function overlay()
	return find(assert(root:WaitForChild("CossOverlay", 1), "missing overlay"), "Surface")
end
local function close()
	mouse:SendMousePosition(Vector2.new(80, 170))
	task.wait(0.08)
	if root:FindFirstChild("CossOverlay") then
		local p = Vector2.new(80, 170)
		mouse:SendMouseButton(p, left, true, 0)
		task.wait(0.05)
		mouse:SendMouseButton(p, left, false, 0)
	end
	task.wait(0.15)
	assert(not root:FindFirstChild("CossOverlay"), "overlay not dismissed")
end
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.04)
	mouse:SendKey(false, code, false)
	task.wait(0.14)
end
local function section(name)
	local sections = gallery.ExampleNav.Sections
	if sections:IsA("TextButton") then
		click(sections)
		local target = text(overlay(), name)
		local list = target:FindFirstAncestorWhichIsA("ScrollingFrame")
		if list then
			list.CanvasPosition =
				Vector2.new(0, list.CanvasPosition.Y + target.AbsolutePosition.Y - list.AbsolutePosition.Y)
			task.wait(0.1)
		end
		click(target)
		assert(sections.Text == name, "wrong section selected")
	else
		click(sections[name])
	end
end

section("Combobox")
local function fill(editor, value)
	editor.Text = value
	task.wait(0.15)
end
local function rows()
	local n = 0
	for _, child in find(overlay(), "Items"):GetChildren() do
		if child:IsA("TextButton") then
			n += 1
		end
	end
	return n
end
local ids = { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20 }
for _, i in ids do
	local demo = sample("p-combobox-" .. i)
	if i == 9 or i == 12 or i == 14 or i == 19 or i == 20 then
		local editor = find(demo, "Editor")
		local function count()
			local n = 0
			for _, el in demo:GetDescendants() do
				if el.Name == "Remove" then
					n += 1
				end
			end
			return n
		end
		if i >= 19 then
			assert(count() == 2, "team defaults " .. i)
			assert(find(demo, "Members").AbsoluteSize.Y == (if i == 19 then 76 else 67), "team height")
			click(editor)
			fill(editor, "alex")
			assert(rows() == 1)
			key(Enum.KeyCode.Return)
			assert(count() == 3 and editor.Text == "", "add Alex " .. i)
			text(demo, "Alex Chen")
			click(find(demo, "Remove"))
			assert(count() == 2, "remove member")
		elseif i == 12 then
			assert(count() == 0)
			click(find(demo, "Submit"))
			text(demo, "Please select at least one item.")
			click(editor)
			fill(editor, "Ban")
			click(text(overlay(), "Banana"))
			assert(count() == 1 and editor.Text == "", "filtered selection")
			click(editor)
			fill(editor, "ki")
			click(text(overlay(), "Kiwi"))
			assert(count() == 2)
			click(find(demo, "Submit"))
			task.wait(1)
			text(root, "Favorite items: banana, kiwi")
		else
			assert(count() == 2, "chip defaults")
			click(editor)
			if i == 9 then
				key(Enum.KeyCode.Left)
				key(Enum.KeyCode.Delete)
			else
				key(Enum.KeyCode.Backspace)
			end
			assert(count() == 1 and demo:FindFirstChild("Apple", true), "remove with keyboard")
			close()
			click(editor)
			for _, name in { "Banana", "Orange", "Grape", "Strawberry", "Mango", "Pineapple", "Kiwi", "Peach", "Pear" } do
				click(text(overlay(), name))
			end
			assert(count() == 10, "all chips " .. i)
			assert(find(demo, "Control").AbsoluteSize.Y == (if i == 14 then 144 else 116), "chip wrap " .. find(demo, "Control").AbsoluteSize.Y)
			close()
			click(find(demo, "Remove"))
			assert(count() == 9, "remove chip")
		end
		close()
		continue
	end
	if i == 10 or i == 17 or i == 18 then
		local trigger = find(demo, "Trigger")
		click(trigger)
		local editor = find(overlay(), "Editor")
		assert(editor:IsFocused(), "popup focus " .. i)
		local expected = if i == 10 then "United Kingdom" elseif i == 17 then "(GMT+0) Europe/London" else "Banana"
		local initial = overlay().AbsoluteSize.X
		fill(editor, "zzzz")
		assert(rows() == 0)
		fill(editor, if i == 10 then "united" elseif i == 17 then "london" else "ban")
		if i == 17 then
			assert(
				initial == 359 and overlay().AbsoluteSize.X == 256,
				"intrinsic width " .. initial .. " " .. overlay().AbsoluteSize.X
			)
			key(Enum.KeyCode.Return)
		else
			click(text(overlay(), expected))
		end
		assert(find(trigger, "Value").Text == expected, "chosen " .. i)
		click(trigger)
		assert(find(overlay(), "Editor").Text == "")
		local chosen = find(overlay(), "Selected").Parent
		if i == 17 then
			local items = find(overlay(), "Items")
			assert(
				math.abs(
					chosen.AbsolutePosition.Y + chosen.AbsoluteSize.Y - items.AbsolutePosition.Y - items.AbsoluteSize.Y
				) < 1,
				"selection should align to lower edge"
			)
			assert(find(overlay(), "FadeTop").AbsoluteSize.Y == 24)
			assert(find(overlay(), "FadeBottom").AbsoluteSize.Y == 24)
		end
		close()
		continue
	end
	local editor = find(demo, "Editor")
	if i == 2 then
		assert(not editor.TextEditable and editor.Text == "Orange")
		assert(not find(demo, "Trigger").Interactable)
		continue
	end
	if i == 11 then
		click(find(demo, "Submit"))
		text(demo, "Please select a item.")
	end
	if i == 3 then
		click(find(demo, "Trigger"))
	else
		click(editor)
	end
	assert(editor:IsFocused(), "focus " .. i)
	if i == 16 then
		assert(editor.Text == "(GMT+0) Europe/London")
		local list = find(overlay(), "Items")
		assert(rows() > 5 and rows() < 24, "virtualized zones")
		text(list, editor.Text)
		list.CanvasPosition = Vector2.new(0, list.AbsoluteCanvasSize.Y)
		task.wait(0.2)
		text(list, "(GMT+14) Pacific/Kiritimati")
		assert(find(overlay(), "FadeBottom").AbsoluteSize.Y == 0, "last row should not fade")
		fill(editor, "America/New_York")
		assert(rows() == 1)
		key(Enum.KeyCode.Return)
		assert(editor.Text == "(GMT-5) America/New York", "zone " .. editor.Text)
	elseif i == 8 then
		assert(rows() == 42)
		text(overlay(), "Priority")
		fill(editor, "open")
		click(text(overlay(), "Open"))
		assert(editor.Text == "Open")
	else
		assert(rows() == 10, "open " .. i)
		fill(editor, "ap")
		assert(rows() == 3, "search " .. i)
		if i == 6 then
			key(Enum.KeyCode.Return)
			assert(editor.Text == "Apple", "auto")
		else
			click(text(overlay(), "Grape"))
			assert(editor.Text == "Grape", "pick " .. i)
		end
		if i == 7 then
			click(find(demo, "Clear"))
			assert(editor.Text == "")
		elseif i == 11 then
			click(find(demo, "Submit"))
			task.wait(1)
			text(root, "Favorite item: grape")
		elseif i == 1 then
			click(editor)
			assert(rows() == 10)
			find(overlay(), "Selected")
			fill(editor, "m")
			assert(rows() == 1)
			close()
			assert(editor.Text == "Grape", "restore " .. editor.Text)
			click(editor)
			fill(editor, "")
			assert(rows() == 10)
			key(Enum.KeyCode.Down)
			key(Enum.KeyCode.Return)
			assert(editor.Text == "Apple", "enter " .. editor.Text)
		end
	end
	close()
end
click(find(sample("p-combobox-17"), "Trigger"))
find(overlay(), "Selected")
return { clicks = clicks, examples = #ids }
