-- Exercise the grouped composer through real TextBox and native input events.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local coss = require(storage.Coss)
local fields = require(storage.Coss.generated.fields)
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 81
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.05)
	mouse:SendKey(false, code, false)
	task.wait(0.18)
end
local function shiftReturn()
	mouse:SendKey(true, Enum.KeyCode.LeftShift, false)
	key(Enum.KeyCode.Return)
	mouse:SendKey(false, Enum.KeyCode.LeftShift, false)
	task.wait(0.2)
end
local function run()
	for _, width in { 1024, 390 } do
		local compact = width == 390
		root:render(e(coss.Provider, { dark = not compact, viewport = width }, {
			Host = e("Frame", {
				Position = UDim2.fromOffset(205, 95),
				Size = UDim2.fromOffset(if compact then 320 else 560, 200),
				BackgroundTransparency = 1,
			}, {
				[tostring(width)] = e(fields.Composer13),
			}),
			File = e(
				"Frame",
				{ Position = UDim2.fromOffset(855, 180), Size = UDim2.fromOffset(270, 40), BackgroundTransparency = 1 },
				{
					[tostring(width)] = e(coss.FilePicker.Provider, {
						value = function(selectName)
							selectName("example.txt")
						end,
					}, { e(fields.Input5) }),
				}
			),
		}))
		task.wait(0.4)
		local file = assert(
			assert(gui:WaitForChild("File", 5), "no File"):FindFirstChildWhichIsA("TextButton", true),
			"file picker"
		)
		local name = assert(file:FindFirstChild("Filename"))
		assert(name.Text == "No file chosen")
		local pos = file.AbsolutePosition + file.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
		mouse:SendMousePosition(pos)
		task.wait(0.12)
		mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
		task.wait(0.08)
		mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
		task.wait(0.15)
		assert(name.Text == "example.txt", "host filename " .. name.Text)
		local editor = assert(gui.Host:FindFirstChildWhichIsA("TextBox", true))
		editor:CaptureFocus()
		task.wait(0.1)
		local function query(text)
			editor.Text = text
			editor.CursorPosition = #text + 1
			task.wait(0.25)
			local popup = assert(gui.Parent:WaitForChild("CossSuggestions", 1), text)
			return popup.Popup.Suggestions
		end
		local list = query("@")
		assert(
			list:FindFirstChild("Alex Morgan")
				and list:FindFirstChild("Sarah Lim")
				and list:FindFirstChild("Newsletter"),
			"sections"
		)
		assert(
			list:FindFirstChild("Section0") and list:FindFirstChild("Section1") and list:FindFirstChild("Section2"),
			"headings"
		)
		assert(list.Parent:FindFirstChild("Footer"), "missing footer")
		assert(list["Alex Morgan"].AbsoluteSize.Y == (if compact then 48 else 44), "person height")
		assert(list["Newsletter"].AbsoluteSize.Y == (if compact then 32 else 28), "tag height")
		list = query("@design")
		assert(list:FindFirstChild("Alex Morgan") and not list:FindFirstChild("Sarah Lim"), "role search")
		list = query("@cl")
		assert(
			list:FindFirstChild("Clients")
				and list:FindFirstChild("Sarah Lim")
				and list.Clients.Position.Y.Offset < list["Sarah Lim"].Position.Y.Offset,
			"tag rank"
		)
		shiftReturn()
		assert(editor.Text:sub(-3) == "@cl" and editor:FindFirstChild("Chip0"), "keep query " .. editor.Text)
		assert(editor.Chip0:FindFirstChild("Icon"), "tag dot")
		assert(gui.Parent:FindFirstChild("CossSuggestions"), "keep open")
		local kept = gui.Parent.CossSuggestions.Popup.Suggestions
		assert(kept:FindFirstChild("Clients") and kept:FindFirstChild("Sarah Lim"), "kept rows")
		key(Enum.KeyCode.Down)
		key(Enum.KeyCode.Return)
		assert(
			editor:FindFirstChild("Chip1") and not gui.Parent:FindFirstChild("CossSuggestions"),
			"second chip " .. editor.Text
		)
		key(Enum.KeyCode.Return)
		assert(editor.Text == "" and not editor:FindFirstChild("Chip0"), "submit")
		local tag = query("@cl").Clients
		local point = tag.AbsolutePosition + tag.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
		mouse:SendMousePosition(point)
		task.wait(0.1)
		mouse:SendKey(true, Enum.KeyCode.LeftShift, false)
		mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, true, 0)
		task.wait(0.07)
		mouse:SendMouseButton(point, Enum.UserInputType.MouseButton1, false, 0)
		task.wait(0.2)
		mouse:SendKey(false, Enum.KeyCode.LeftShift, false)
		assert(
			editor.Text:sub(-3) == "@cl"
				and editor:FindFirstChild("Chip0")
				and gui.Parent:FindFirstChild("CossSuggestions"),
			"Shift-click kept query " .. editor.Text
		)
		-- Roblox reserves Escape and ButtonB, so test ordinary focus dismissal separately.
		mouse:SendMousePosition(Vector2.new(90, 400))
		task.wait(0.1)
		editor:ReleaseFocus()
		task.wait(0.2)
		assert(not gui.Parent:FindFirstChild("CossSuggestions"), "focus dismissal")
	end
end
local ok, err = pcall(run)
root:unmount()
gui:Destroy()
assert(ok, err)
return "Directory and host file picker passed at both widths"
