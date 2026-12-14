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

section("Selects")
local expected = {
	"Astro",
	"Astro",
	"Astro",
	"",
	"Astro",
	"Rails",
	"",
	"Astro",
	"Development",
	"Remix",
	"Astro",
	"Nuxt",
	"Pacific/Kiritimati",
	"Failed",
	"Archived",
	"Go",
	"India",
	"Enterprise Plan",
	"Luna Wyen",
	"Luna Wyen",
	"Astro",
	"Astro",
	"Orange",
	"Iris",
}
local function check(parent, part)
	for _, n in parent:GetDescendants() do
		if n:IsA("TextLabel") and n.Text:find(part, 1, true) then
			return n
		end
	end
	error(parent:GetFullName() .. " missing " .. part)
end
for i, v in expected do
	local demo = sample("p-select-" .. i)
	local trigger = find(demo, "Trigger")
	if i == 11 then
		click(find(demo, "Submit"))
		text(demo, "Please select a value.")
	end
	click(trigger)
	if i == 4 then
		assert(not trigger.Interactable and not root:FindFirstChild("CossOverlay"))
		continue
	end
	local panel = overlay()
	if i == 1 then
		assert(panel.AbsoluteSize == Vector2.new(286, 94), tostring(panel.AbsoluteSize))
		local delta = text(panel, "Next.js").AbsolutePosition - text(demo, "Next.js").AbsolutePosition
		assert(delta.Magnitude < 0.6, tostring(delta))
	end
	if i == 5 then
		assert(math.abs(panel.AbsolutePosition.Y - trigger.AbsolutePosition.Y - trigger.AbsoluteSize.Y - 4) < 1)
	end
	if i == 7 then
		text(demo, "JavaScript (+1 more)")
		click(text(panel, "JavaScript"))
		text(demo, "TypeScript")
		click(text(panel, "TypeScript"))
		text(demo, "Select languages…")
		click(text(panel, "Rust"))
		text(demo, "Rust")
		close()
		continue
	end
	if i == 13 then
		local initial = panel.Items.CanvasPosition.Y
		assert(initial > 0)
		move(find(panel, "ScrollUp"))
		task.wait(0.18)
		move(nil)
		assert(panel.Items.CanvasPosition.Y < initial, "hover did not scroll")
	end
	if i == 12 then
		assert(not find(panel, "Option3").Interactable)
		key(Enum.KeyCode.Down)
		key(Enum.KeyCode.Down)
	else
		key(Enum.KeyCode.End)
	end
	if i == 13 then
		assert(#panel.Items:GetChildren() < 40, "unbounded timezones")
		assert(panel.Items.CanvasPosition.Y > 8000, "end did not scroll")
	end
	check(panel, v)
	key(Enum.KeyCode.Return)
	assert(not root:FindFirstChild("CossOverlay"), "open after picking " .. i)
	check(demo, v)
	if i == 11 then
		click(find(demo, "Submit"))
		task.wait(1)
		text(root, "Framework: astro")
	end
end
click(find(sample("p-select-24"), "Trigger"))
move(nil)
return { examples = #expected, clicks = clicks }
