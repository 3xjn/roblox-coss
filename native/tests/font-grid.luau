-- tools/font-grid.mjs injects the same sample geometry into both renderers.
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 90
gui.Parent = game.Players.LocalPlayer.PlayerGui
local names = { [400] = "Regular", [500] = "Medium", [600] = "SemiBold", [700] = "Bold" }
for px = c.min, c.max do
	for k, weight in c.weights do
		local font = Font.new("rbxasset://fonts/families/BuilderSans.json", Enum.FontWeight[names[weight]])
		for i, text in c.texts do
			local label = Instance.new("TextLabel")
			label.Size = UDim2.fromOffset(c.width, c.height)
			label.Position = UDim2.fromOffset(c.left + ((k - 1) * #c.texts + i - 1) * c.width, c.top + (px - c.min) * c.height)
			label.BackgroundColor3 = if c.light then Color3.new(1, 1, 1) else Color3.new()
			label.BorderSizePixel = 0
			label.FontFace = font
			label.TextSize = px
			label.TextColor3 = if c.light then Color3.new() else Color3.new(1, 1, 1)
			label.TextStrokeColor3 = label.TextColor3
			label.TextStrokeTransparency = c.stroke
			label.Text = text
			local padding = Instance.new("UIPadding")
			padding.PaddingTop = UDim.new(0, -1)
			padding.PaddingBottom = UDim.new(0, 1)
			padding.Parent = label
			label.Parent = gui
		end
	end
end
task.wait(1)
