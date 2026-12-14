--!optimize 2
-- Put a real toast over calendar buttons regardless of viewport size.
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local e = React.createElement
local Coss = require(r.Coss)
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 150
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local changes = 0
local function click(node)
	local p = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(p)
	task.wait(0.06)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.06)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.16)
end
local function Fixture()
	local manager = Coss.useToasts()
	React.useEffect(function()
		manager.push({ title = "Saved", description = "Calendar stays put", timeout = 0 })
	end, {})
	return e("Frame", { Size = UDim2.fromOffset(440, 265), Position = UDim2.fromOffset(30, 80) }, {
		Calendar = e(Coss.Calendar, {
			onChange = function()
				changes += 1
			end,
		}),
		Toasts = e(Coss.ToastStack, { manager = manager }),
	})
end
local ok, err = pcall(function()
	root:render(e(Coss.Provider, {}, { Host = e(Fixture) }))
	local host = gui:WaitForChild("Host", 4)
	local toast = host.Toasts:WaitForChild("Toast1", 3)
	task.wait(0.6)
	local cell = host.Calendar:FindFirstChild("Cell24", true)
	local p = cell.AbsolutePosition + cell.AbsoluteSize / 2 - toast.AbsolutePosition
	assert(p.X > 0 and p.Y > 0 and p.X < toast.AbsoluteSize.X and p.Y < toast.AbsoluteSize.Y, "fixture missed toast")
	click(cell)
	assert(changes == 0, "toast body activated calendar")
	click(host.Calendar:FindFirstChild("Cell10", true))
	assert(changes == 1, "uncovered date blocked")
	click(toast.Close)
	task.wait(0.6)
	assert(changes == 1 and not toast.Parent, "close failed or activated calendar")
	click(cell)
	assert(changes == 2, "date still blocked after dismissal")
end)
root:unmount()
task.wait(0.1)
gui:Destroy()
assert(ok, tostring(err))
return { clicks = 4, calendarChanges = changes }
