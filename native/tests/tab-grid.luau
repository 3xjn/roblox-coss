-- Fresh disposable Play session only. The runner injects the theme and cell geometry.
-- SETTINGS
local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local e = React.createElement
local theme = require(r.Coss.styles).themes[mode]
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 50
gui.ScreenInsets = Enum.ScreenInsets.None
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local items = {}
local selections = require(r.Coss.generated.selections)
local examples = if binary
	then selections.binaryExamples
	elseif accordion then selections.accordionExamples
	elseif fields then selections.fieldExamples
	else selections.tabExamples
for i, pair in examples do
	items[pair[1]] = e("Frame", {
		Size = UDim2.fromOffset(w - (if fields then 24 else 0), h),
		Position = UDim2.fromOffset(
			left + (if fields then 12 else 0) + ((i - 1) % columns) * w,
			top + (if fields then 4 else 0) + math.floor((i - 1) / columns) * h
		),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
	}, { e(pair[2]) })
end
root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = viewport }, {
	Canvas = e(
		"Frame",
		{ Size = UDim2.fromScale(1, 1), BorderSizePixel = 0, BackgroundColor3 = theme.body.surface.BackgroundColor3 },
		items
	),
}))
game:GetService("UserInputService"):CreateVirtualInput():SendMousePosition(Vector2.new(48, 180))
task.wait(0.9)
local canvas = gui:WaitForChild("Canvas", 3)
assert(
	canvas.AbsoluteSize.X >= left + w * columns and canvas.AbsoluteSize.Y >= top + h * rows,
	tostring(canvas.AbsoluteSize)
)
for name in items do
	if binary then
		assert(canvas[name]:FindFirstChild("Hit", true), name)
	elseif accordion then
		assert(canvas[name]:FindFirstChild("Trigger", true), name)
	elseif fields then
		assert(canvas[name]:FindFirstChildWhichIsA("TextBox", true), name)
	else
		assert(canvas[name].tabs["tabs-content"].p.Text ~= "", name)
	end
end
return { viewport = tostring(canvas.AbsoluteSize), count = #canvas:GetChildren() }
