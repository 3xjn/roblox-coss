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

section("Autocomplete")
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
for i = 1, 16 do
	local demo = sample("p-autocomplete-" .. i)
	local editor = find(demo, "Editor")
	if i == 2 then
		assert(not editor.TextEditable and not editor.Interactable)
		continue
	end
	if i == 13 then
		click(find(demo, "Submit"))
		text(demo, "Please select a item.")
	end
	click(editor)
	assert(editor:IsFocused(), "focus " .. i)
	if i == 10 or i == 11 or i == 9 then
		if i == 9 then
			click(find(demo, "Trigger"))
		else
			key(Enum.KeyCode.Down)
		end
		if i == 10 then
			assert(rows() == 42)
			text(overlay(), "Priority")
		elseif i == 11 then
			assert(rows() == 7)
			text(overlay(), "+17 more (keep typing to narrow down)")
			fill(editor, "lua")
			click(text(overlay(), "Lua"))
			assert(editor.Text == "Lua")
		else
			click(text(overlay(), "Banana"))
			click(find(demo, "Clear"))
			assert(editor.Text == "")
		end
	elseif i == 12 then
		fill(editor, "will_error")
		task.wait(1)
		text(overlay(), "Failed to fetch movies. Please try again.")
		for _ = 1, 3 do
			fill(editor, "will_err")
			fill(editor, "1994")
			assert(rows() == 0)
			task.wait(1)
			if rows() > 0 then
				break
			end
		end
		assert(rows() == 3)
		click(find(overlay(), "Forrest Gump"))
		assert(editor.Text == "Forrest Gump")
	elseif i == 16 then
		fill(editor, "1600")
		fill(editor, "Baker")
		task.wait(1)
		assert(rows() == 1)
		text(overlay(), "1 suggestion found")
		key(Enum.KeyCode.Down)
		key(Enum.KeyCode.Return)
		assert(editor.Text:find("221B Baker Street", 1, true))
	elseif i == 13 then
		fill(editor, "Man")
		click(text(overlay(), "Mango"))
		click(find(demo, "Submit"))
		task.wait(1)
		text(root, "Favorite item: mango")
	else
		fill(editor, "zz")
		text(overlay(), "No items found.")
		fill(editor, "ap")
		assert(rows() == 3, "matching " .. i)
		if i == 6 or i == 7 then
			key(Enum.KeyCode.Down)
			if i == 6 then
				assert(editor.Text == "Apple")
				key(Enum.KeyCode.Down)
			end
			key(Enum.KeyCode.Return)
			assert(editor.Text == "Grape", "keyboard " .. i .. " " .. editor.Text)
		elseif i == 8 then
			click(find(demo, "Clear"))
			assert(editor.Text == "")
		else
			click(text(overlay(), "Pineapple"))
			assert(editor.Text == "Pineapple", "selection " .. i)
		end
	end
	close()
end
local editor = find(sample("p-autocomplete-1"), "Editor")
click(editor)
fill(editor, "ap")
key(Enum.KeyCode.Down)
return { clicks = clicks, examples = 16 }
