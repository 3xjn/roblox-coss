-- Run on a disposable Studio client after generating the upstream examples.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local example
for _, pair in require(storage.Coss.generated.fields).fieldExamples do
	if pair[1] == "p-composer-6" then
		example = pair[2]
		break
	end
end
assert(example, "p-composer-6 missing")
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.04)
	mouse:SendKey(false, code, false)
	task.wait(0.14)
end
local function check()
	for _, compact in { false, true } do
		root:render(e(provider, { dark = not compact, viewport = if compact then 390 else 1024 }, {
			Host = e("Frame", {
				Position = UDim2.fromOffset(220, 130),
				Size = UDim2.fromOffset(if compact then 320 else 560, 200),
				BackgroundTransparency = 1,
			}, { [tostring(compact)] = e(example) }),
		}))
		task.wait(0.25)
		local host = gui:WaitForChild("Host", 3)
		local editor = assert(host:FindFirstChildWhichIsA("TextBox", true))
		editor:CaptureFocus()
		task.wait(0.12)
		local function choose(draft, name, index)
			editor.Text = draft
			editor.CursorPosition = #draft + 1
			task.wait(0.2)
			local popup = assert(gui.Parent:WaitForChild("CossSuggestions", 2), draft)
			assert(popup:FindFirstChild(name, true), name)
			key(Enum.KeyCode.Return)
			local chip = assert(editor:WaitForChild("Chip" .. index, 2), name .. " chip")
			local icon = assert(chip:FindFirstChild("Icon"), name .. " icon")
			assert(icon.AbsoluteSize == Vector2.new(14, 14) and #icon:GetChildren() > 0, "icon mask")
			assert(
				chip.AbsoluteSize.Y == (if compact then 22 else 19) and chip.BackgroundTransparency < 1,
				"chip surface"
			)
			assert(editor:IsFocused() and not gui.Parent:FindFirstChild("CossSuggestions"), "editor focus")
			return chip
		end
		local first = choose("Hi @al", "Alex Morgan", 0)
		assert(first.Position.X.Offset > 0, "chip covers prefix")
		local saved = editor.Text
		local second = choose(saved .. "/re", "Rewrite", 1)
		assert(second.Position.X.Offset > first.Position.X.Offset + first.Size.X.Offset, "chip overlap")
		local both = editor.Text
		key(Enum.KeyCode.Left)
		key(Enum.KeyCode.Delete)
		assert(editor.Text == both:sub(1, -2) and second.Parent, "remove only the separator")
		key(Enum.KeyCode.Backspace)
		assert(editor.Text == saved and not editor:FindFirstChild("Chip1"), "atomic deletion")
		local team = choose(saved .. "\n@des", "Design team", 1)
		assert(team.Position.Y.Offset > first.Position.Y.Offset and team.Position.X.Offset == 0, "line break")
		key(Enum.KeyCode.Return)
		assert(editor.Text == "" and not editor:FindFirstChild("Chip0"), "chip reset")
		local sent = false
		for _, n in host:GetDescendants() do
			if n:IsA("TextLabel") and n.Text == "Sent: Hi @Alex Morgan \n@Design team " then
				sent = true
			end
		end
		assert(sent, "plain submission with trigger and no icon spacers")
	end
end
local ok, err = pcall(check)
root:unmount()
gui:Destroy()
assert(ok, err)
return { chipThemes = 2 }
