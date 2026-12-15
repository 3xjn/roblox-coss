-- Check the responsive desktop menu, nested drawer replacement and swipe-open rail.
local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 80
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender
local function find(host, name)
	return assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name)
end
local function point(node)
	return node.AbsolutePosition + node.AbsoluteSize / 2 + inset
end
local function click(node)
	local pos = point(node)
	mouse:SendMousePosition(pos)
	task.wait(0.04)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.16)
end
local function render(width, variant)
	root:render(e(Coss.Provider, { dark = width ~= 390, viewport = width }, {
		Host = e(
			"Frame",
			{ Position = UDim2.fromOffset(250, 80), Size = UDim2.fromOffset(390, 400), BackgroundTransparency = 1 },
			{
				[variant .. width] = e(Coss.Drawer, { variant = variant }),
			}
		),
	}))
	task.wait(0.23)
	return assert(gui:WaitForChild("Host", 3))
end
local function stack(depth)
	task.wait(0.53)
	local count, top = 0, nil
	for _, n in playerGui:GetChildren() do
		if n.Name == "CossOverlay" and n:IsA("ScreenGui") then
			count += 1
			if not top or top.DisplayOrder < n.DisplayOrder then
				top = n
			end
		end
	end
	assert(count == depth, "expected " .. depth .. " layers, got " .. count)
	if top then
		return find(top, "Surface")
	end
end
local function run()
	local host = render(800, "responsiveMenu")
	click(find(host, "Trigger"))
	local desktop = stack(1)
	click(find(desktop, "Item4"))
	assert(find(find(desktop, "Item4"), "Alternate").Visible, "desktop checkbox")
	click(find(desktop, "Item1"))
	stack(0)
	for _, width in { 799, 390 } do
		host = render(width, "responsiveMenu")
		click(assert(host:FindFirstChildWhichIsA("TextButton", true)))
		local first = stack(1)
		local menu = find(first, "DrawerMenu")
		assert(menu.AbsoluteSize.Y == (if width == 390 then 593 else 545), "drawer geometry")
		assert(not find(menu, "Enhanced Audio").Interactable, "disabled checkbox")
		local shuffle = find(menu, "Shuffle")
		assert(not shuffle:FindFirstChild("Icon", true), "initial shuffle")
		click(shuffle)
		find(shuffle, "Icon")
		click(find(menu, "Album"))
		assert(not find(menu, "Artist"):FindFirstChild("Icon", true), "exclusive selection")
		find(find(menu, "Album"), "Icon")
		click(find(menu, "Auto save"))
		click(find(menu, "Add to Playlist"))
		local second = stack(2)
		click(find(second, "Rock"))
		local third = stack(3)
		click(find(third, "Metal"))
		assert(stack(2) == second, "playlist parent replaced")
		click(find(second, "Pop"))
		assert(stack(1) == first and shuffle:FindFirstChild("Icon", true), "state lost")
		click(find(first, "Delete"))
		stack(0)
	end
	host = render(1024, "swipe")
	local rail = find(host, "SwipeArea")
	assert(rail.AbsoluteSize == Vector2.new(32, 320), "swipe target")
	local p = point(rail)
	local function drag(distance)
		mouse:SendMousePosition(p)
		frame:Wait()
		mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
		task.wait(0.14)
		for i = 1, 10 do
			mouse:SendMousePosition(p + Vector2.new(distance * i / 10, 0))
			frame:Wait()
		end
		task.wait(0.14)
		local surface = find(assert(playerGui:WaitForChild("CossOverlay", 1)), "Surface")
		assert(math.abs(surface.AbsolutePosition.X + surface.AbsoluteSize.X - distance) < 3, "drawer lost pointer")
		mouse:SendMouseButton(p + Vector2.new(distance, 0), Enum.UserInputType.MouseButton1, false, 0)
	end
	drag(64)
	stack(0)
	drag(320)
	local surface = stack(1)
	assert(surface.AbsolutePosition.X == 0 and surface.AbsoluteSize.X == 448, "swipe geometry")
	click(find(surface, "Home"))
	assert(surface.Parent and find(surface, "Sign out"), "link wrongly closed drawer")
	click(find(surface, "Close"))
	stack(0)
end
local ok, err = pcall(run)
root:unmount()
gui:Destroy()
assert(ok, err)
return "Desktop actions, both mobile widths, three-level menus and swipe opening passed"
