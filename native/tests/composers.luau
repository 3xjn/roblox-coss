-- Verify compiled composers in a disposable Studio session.
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local function click(n)
	local p = n.AbsolutePosition + n.AbsoluteSize / 2 + game:GetService("GuiService"):GetGuiInset()
	mouse:SendMousePosition(p)
	task.wait(0.05)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.035)
	mouse:SendMouseButton(p, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.14)
end
local function text(root, value)
	for _, node in root:GetDescendants() do
		if (node:IsA("TextLabel") or node:IsA("TextButton")) and node.Text == value then
			return node
		end
	end
	error(root.Name .. " missing " .. value .. " nodes " .. #root:GetDescendants())
end

local function actions(host)
	local buttons = {}
	for _, n in host:GetDescendants() do
		if n:IsA("TextButton") then
			table.insert(buttons, n)
		end
	end
	table.sort(buttons, function(a, b)
		return a.AbsolutePosition.X < b.AbsolutePosition.X
	end)
	return buttons[#buttons], buttons[1]
end
local function key(code)
	mouse:SendKey(true, code, false)
	task.wait(0.04)
	mouse:SendKey(false, code, false)
	task.wait(0.12)
end
local function suggestions(editor, draft)
	editor:CaptureFocus()
	task.wait(0.1)
	editor.Text = draft
	editor.CursorPosition = #draft + 1
	task.wait(0.2)
	local menu = assert(gui.Parent:WaitForChild("CossSuggestions", 2), "no suggestions for " .. draft)
	local list = assert(menu:FindFirstChild("Suggestions", true))
	assert(list.AbsoluteSize.X > 0 and list.AbsoluteSize.Y > 0, "menu geometry")
	return list
end
local count = 0
for _, pair in require(storage.Coss.generated.fields).fieldExamples do
	local id = pair[1]
	if not id:find("p%-composer%-") then
		continue
	end
	for _, compact in { false, true } do
		root:render(e(provider, { dark = not compact, viewport = if compact then 390 else 1024 }, {
			Host = e(
				"Frame",
				{ Position = UDim2.fromOffset(220, 130), Size = UDim2.fromOffset(360, 190), BackgroundTransparency = 1 },
				{ [id .. tostring(compact)] = e(pair[2]) }
			),
		}))
		task.wait(0.2)
		local host = assert(gui:WaitForChild("Host", 5))
		local editor = assert(host:FindFirstChildWhichIsA("TextBox", true), id)
		assert(editor.MultiLine and editor.Parent.Placeholder.Visible, id)
		local send, attach = actions(host)
		assert(not send.Interactable, id .. " empty")
		local silent = id == "p-composer-13" or id == "p-composer-2" or id == "p-composer-5" or id == "p-composer-10"
		if id == "p-composer-2" then
			local first = text(host, "Search by name or team. Try @design, or @zz for no")
			local last = text(host, "menu.")
			assert(
				last.AbsolutePosition.Y - first.AbsolutePosition.Y == 20
					and first.TextXAlignment == Enum.TextXAlignment.Left,
				"help line boxes"
			)
			local scope = host:FindFirstChildWhichIsA("Frame")
			local narrow = scope.AbsoluteSize.Y
			host.Size = UDim2.fromOffset(540, 190)
			task.wait(0.15)
			text(host, "Search by name or team. Try @design, or @zz for no menu.")
			assert(scope.AbsoluteSize.Y == narrow - 20, "help did not collapse")
			host.Size = UDim2.fromOffset(360, 190)
			task.wait(0.15)
			assert(scope.AbsoluteSize.Y == narrow, "help did not expand")
			click(editor)
			local function search(draft)
				editor.Text = draft
				editor.CursorPosition = #draft + 1
				task.wait(0.11)
				local screen = assert(gui.Parent:FindFirstChild("CossSuggestions"), "no async menu " .. draft)
				text(screen, "Searching...")
				assert(not screen:FindFirstChild("Suggestions", true), "stale results")
				return screen
			end
			local panel = search("Hi @sam")
			local spinner = assert(panel:FindFirstChild("Icon", true), "missing spinner")
			local start = spinner.Rotation
			task.wait(0.12)
			assert(spinner.Rotation ~= start, "static spinner")
			panel = search("Hi @design")
			task.wait(0.21)
			text(panel, "Searching...")
			task.wait(0.30)
			local list = assert(panel:FindFirstChild("Suggestions", true), "missing results")
			assert(#list:GetChildren() == 1, "async filter")
			text(list, "Design")
			click(list["Alex Morgan"])
			assert(editor.Text == "Hi @Alex Morgan ", "failed team selection " .. editor.Text)
			search("@zz")
			task.wait(0.55)
			assert(not gui.Parent:FindFirstChild("CossSuggestions"), "unmatched search")
			search("@s")
			editor:ReleaseFocus()
			task.wait(0.55)
			assert(not gui.Parent:FindFirstChild("CossSuggestions"), "search reopened")
		elseif id == "p-composer-12" then
			click(editor)
			editor.Text = "Hi :t"
			editor.CursorPosition = #editor.Text + 1
			task.wait(0.15)
			assert(not gui.Parent:FindFirstChild("CossSuggestions"), "single character query")
			local list = suggestions(editor, "Hi :TH")
			assert(#list:GetChildren() == 8, "emoji results limit")
			text(list.thumbsup, "👍")
			text(list.thumbsup, ":thumbsup:")
			key(Enum.KeyCode.Down)
			key(Enum.KeyCode.Return)
			assert(editor.Text == "Hi 👎 ", "emoji keyboard insertion [" .. editor.Text .. "]")
			list = suggestions(editor, "Hi 👎 :like")
			assert(
				#list:GetChildren() == 3 and list.heart.AbsolutePosition.Y > list.thumbsup.AbsolutePosition.Y,
				"alias order"
			)
			click(list.heart)
			assert(
				editor.Text == "Hi 👎 ❤️ " and editor:IsFocused(),
				"emoji alias insertion [" .. editor.Text .. "]"
			)
			click(actions(host))
			text(host, "Sent: Hi 👎 ❤️ ")
		elseif id == "p-composer-1" or (silent and id ~= "p-composer-13") then
			if id == "p-composer-10" then
				click(attach)
				assert(editor.Text == "@" and editor:IsFocused(), "insert mention")
				assert(gui.Parent:WaitForChild("CossSuggestions", 1))
			end
			local list = suggestions(editor, "Hi @")
			if id == "p-composer-5" then
				assert(list.AbsoluteCanvasSize.Y > list.AbsoluteSize.Y, "overflow")
				list = suggestions(editor, "Hi @al")
				assert(#list:GetChildren() == 1, "accent insensitive prefix")
				list = suggestions(editor, "Hi @sam")
			else
				list = suggestions(editor, "Hi @iver")
			end
			local sam = assert(list:FindFirstChild("Sam Rivera"), id .. " missing Sam")
			click(sam)
			assert(editor.Text == "Hi @Sam Rivera " and editor:IsFocused(), id .. " selection [" .. editor.Text .. "]")
			assert(not gui.Parent:FindFirstChild("CossSuggestions"), "popup remains")
			key(Enum.KeyCode.Left)
			assert(editor.CursorPosition == #"Hi @Sam Rivera" + 1, id .. " space")
			key(Enum.KeyCode.Left)
			assert(editor.CursorPosition == 4, id .. " left across mention " .. editor.CursorPosition)
			key(Enum.KeyCode.Right)
			assert(
				editor.CursorPosition == #"Hi @Sam Rivera" + 1,
				id .. " right across mention " .. editor.CursorPosition
			)
			key(Enum.KeyCode.Delete)
			assert(editor.Text == "Hi @Sam Rivera", id .. " separator [" .. editor.Text .. "]")
			key(Enum.KeyCode.Backspace)
			assert(editor.Text == "Hi ", id .. " backspace [" .. editor.Text .. "]")
			assert(not gui.Parent:FindFirstChild("CossSuggestions"), "deleted token reopened popup")
			click(suggestions(editor, "Hi @sam"):WaitForChild("Sam Rivera", 1))
			editor.CursorPosition = 4
			task.wait(0.1)
			key(Enum.KeyCode.Delete)
			assert(editor.Text == "Hi  " and editor.CursorPosition == 4, id .. " delete [" .. editor.Text .. "]")
			click(suggestions(editor, "Hi @sam"):WaitForChild("Sam Rivera", 1))
			click(actions(host))
			assert(editor.Text == "", id .. " " .. tostring(compact) .. " submit: " .. editor.Text)
			if not silent then
				text(host, "Sent: Hi @Sam Rivera ")
			end
			if id ~= "p-composer-5" then
				suggestions(editor, "Hi /")
				key(Enum.KeyCode.Down)
				key(Enum.KeyCode.Return)
				assert(editor.Text == "Hi /Rewrite ", id .. " action [" .. editor.Text .. "]")
				click(actions(host))
			end
		elseif send ~= attach then
			click(attach)
			text(host, if id == "p-composer-4" then "Attach a file" else "Add an attachment")
		end
		click(editor)
		assert(editor:IsFocused(), id .. " focus")
		editor.Text = "test"
		task.wait(0.1)
		assert(editor:IsFocused() and actions(host).Interactable, id .. " draft")
		click(actions(host))
		if not silent then
			text(host, "Sent: test")
		end
		assert(editor.Text == "" and not actions(host).Interactable, id .. " reset")
		click(editor)
		local y = actions(host).AbsolutePosition.Y
		editor.Text = "Hello"
		editor.CursorPosition = 6
		task.wait(0.1)
		mouse:SendKey(true, Enum.KeyCode.LeftShift, false)
		mouse:SendKey(true, Enum.KeyCode.Return, false)
		task.wait(0.04)
		mouse:SendKey(false, Enum.KeyCode.Return, false)
		mouse:SendKey(false, Enum.KeyCode.LeftShift, false)
		task.wait(0.1)
		assert(editor.Text == "Hello\n", id .. " Shift+Enter " .. editor.Text)
		editor.Text ..= "World"
		task.wait(0.15)
		assert(editor:IsFocused() and editor.Text == "Hello\nWorld", id .. " multiline")
		local stacked = id == "p-composer-13"
			or id == "p-composer-6"
			or id == "p-composer-12"
			or id == "p-composer-1"
			or id == "p-composer-4"
			or silent
		local delta = if stacked then (if compact then 24 else 0) else (if compact then 56 else 48)
		assert(actions(host).AbsolutePosition.Y == y + delta, id .. " expand")
		editor.Text = "keyboard"
		task.wait(0.1)
		mouse:SendKey(true, Enum.KeyCode.Return, false)
		task.wait(0.04)
		mouse:SendKey(false, Enum.KeyCode.Return, false)
		task.wait(0.2)
		assert(editor.Text == "", id .. " enter " .. editor.Text)
		if not silent then
			text(host, "Sent: keyboard")
		end
		count += 1
	end
end
root:unmount()
gui:Destroy()
assert(count == 24)
return { composers = count }
