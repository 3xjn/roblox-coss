--!optimize 2

local r = game.ReplicatedStorage
local vendor = r.rbxts_include.node_modules["@rbxts"].ReactLua
local React = require(vendor.React)
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.fields).fieldExamples
local e = React.createElement
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(vendor.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local frame = game:GetService("RunService").PreRender

local function click(node)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	frame:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.1)
end
local count, focused = 0, 0
local popovers = {
	["p-input-8"] = "The URL of your website",
	["p-input-group-7"] = "Min. 8 characters",
	["p-input-group-12"] = "We'll use this to send you notifications",
}
assert(#examples == 81)
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local width = if mode:find("wide") then 1024 else 390
	local hosts = {}
	for _, pair in examples do
		hosts[pair[1]] = e(
			"Frame",
			{ Position = UDim2.fromOffset(110, 110), Size = UDim2.fromOffset(256, 180), Visible = false },
			{ [mode] = e(pair[2]) }
		)
	end
	root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = width }, hosts))
	task.wait(0.45)
	for _, pair in examples do
		local id = pair[1]
		local host = assert(gui:WaitForChild(id, 5), "missing host " .. id)
		host.Visible = true
		frame:Wait()
		local editor = assert(host:FindFirstChildWhichIsA("TextBox", true), id)
		local clip = if editor.Parent.Name == "Measure" then editor.Parent.Parent else editor.Parent
		local hint = clip.Placeholder
		assert(hint.Visible == (editor.Text == ""), id)
		assert(
			editor.MultiLine
				== (
					id:find("textarea") ~= nil
					or id:find("composer") ~= nil
					or id == "p-field-10"
					or id == "p-input-group-19"
					or id == "p-input-group-27"
					or id == "p-input-group-28"
					or id == "p-input-group-29"
				),
			id
		)
		assert(editor.AbsoluteSize.X > 0 and editor.AbsoluteSize.X <= 256, id)
		if popovers[id] then
			local button = assert(host:FindFirstChild("Button", true), id)
			mouse:SendMousePosition(Vector2.new(90, 400))
			task.wait(0.12)
			mouse:SendMousePosition(button.AbsolutePosition + button.AbsoluteSize / 2 + inset)
			task.wait(0.1)
			assert(not gui.Parent:FindFirstChild("CossFieldPopover"), id .. " opened early")
			local info = assert(gui.Parent:WaitForChild("CossFieldPopover", 1), id .. " hover")
			local label = assert(info:WaitForChild("Surface", 1))
			assert(
				label.Text == popovers[id]
					and label.AbsolutePosition.Y + label.AbsoluteSize.Y == button.AbsolutePosition.Y - 4,
				id .. " popup"
			)
			mouse:SendMousePosition(label.AbsolutePosition + label.AbsoluteSize / 2 + inset)
			task.wait(0.2)
			assert(info.Parent, id .. " lost on entering popup")
			mouse:SendMousePosition(Vector2.new(90, 400))
			task.wait(0.2)
			assert(not info.Parent, id .. " hover leave")
			click(button)
			mouse:SendMousePosition(Vector2.new(90, 400))
			task.wait(0.2)
			assert(gui.Parent:FindFirstChild("CossFieldPopover"), id .. " pin")
			click(editor)
			assert(not gui.Parent:FindFirstChild("CossFieldPopover"), id .. " outside press")
			editor:ReleaseFocus()
			task.wait(0.15)
		end
		local disabled = table.find({
			"p-field-3",
			"p-input-4",
			"p-input-12",
			"p-input-16",
			"p-input-group-15",
			"p-input-group-16",
			"p-textarea-4",
		}, id) ~= nil
		local readonly = id == "p-input-17" or id == "p-textarea-10"
		assert(editor.TextEditable == (not disabled and not readonly), id)
		if readonly then
			assert(editor.Text:find("read%-only"), id)
		end
		if not readonly then
			if id == "p-input-group-22" then
				click(assert(host:FindFirstChild("Button", true), id))
				assert(
					editor.Text == "" and editor:IsFocused() and not host:FindFirstChild("Button", true),
					id
						.. " text="
						.. editor.Text
						.. " focused="
						.. tostring(editor:IsFocused())
						.. " same="
						.. tostring(editor == host:FindFirstChildWhichIsA("TextBox", true))
						.. " button="
						.. tostring(host:FindFirstChild("Button", true))
				)
			end
			click(
				if id == "p-fieldset-1" or id == "p-form-2"
					then editor
					else host:FindFirstChild("Focus", true) or editor
			)
			assert(editor:IsFocused() ~= disabled, "focus " .. id)
			if not disabled then
				focused += 1
				assert(host:FindFirstChild("FocusRing", true), "ring " .. id)
				if editor.MultiLine and not id:find("^p%-composer%-") then
					local initial = clip.AbsoluteSize.Y
					local delta = if id == "p-textarea-13" then 0 elseif width == 390 then 48 else 40
					editor.Text = "A\nB\nC\nD\n"
					task.wait(0.1)
					assert(
						clip.AbsoluteSize.Y == initial + delta,
						id .. " growth " .. tostring(clip.AbsoluteSize.Y - initial)
					)
					editor.Text = ""
					task.wait(0.1)
					assert(clip.AbsoluteSize.Y == initial, id .. " shrink")
				end
				if id == "p-input-18" or id == "p-input-group-24" or id == "p-textarea-11" then
					local limit = if id == "p-textarea-11" then 280 else 14
					editor.Text = string.rep("a", limit - 3) .. "😀abc"
					task.wait(0.12)
					assert(editor.Text == string.rep("a", limit - 3) .. "😀a" and editor:IsFocused(), "limit " .. id)
					local counter = assert(host:FindFirstChild("span", true), id)
					assert(
						counter.Text == (if id == "p-input-group-24" then "14/14" else "0"),
						id .. " " .. counter.Text
					)
				end
				if id == "p-input-group-7" or id == "p-field-2" then
					editor.Text = utf8.char(97, 0xe9, 0x1f642)
					task.wait(0.1)
					assert(
						editor.TextTransparency == 1 and editor.Parent.Mask.Text == string.rep(utf8.char(0x2022), 3),
						"mask"
					)
				end
				if id == "p-input-9" or id == "p-input-group-26" then
					local function checkFeedback(prefix, fraction)
						if id == "p-input-group-26" then
							task.wait(0.6)
							local label = assert(host:FindFirstChild("StrengthText", true), id)
							local heading = assert(host:FindFirstChild("label", true), id)
							assert(
								heading.Text == "Password" and heading.TextXAlignment == Enum.TextXAlignment.Left,
								id .. " label alignment"
							)
							assert(label.Text:find("^" .. prefix), label.Text)
							local fill = assert(host:FindFirstChild("Indicator", true), id)
							assert(math.abs(fill.Size.X.Scale - fraction) < 0.001, tostring(fill.Size))
						end
					end
					editor.Text = "aA1"
					task.wait(0.1)
					assert(
						editor.TextTransparency == 1 and editor.Parent.Mask.Text == string.rep(utf8.char(0x2022), 3),
						id
					)
					checkFeedback("Medium", 0.75)
					click(assert(host:FindFirstChild("Button", true), id))
					assert(
						editor.Text == "aA1"
							and editor.TextTransparency < 1
							and not editor.Parent:FindFirstChild("Mask"),
						id .. " reveal"
					)
					editor:CaptureFocus()
					task.wait(0.1)
					editor.Text = "aA1234" .. utf8.char(0x1f642)
					checkFeedback("Strong", 1)
					click(assert(host:FindFirstChild("Button", true), id))
					assert(
						editor.Text == "aA1234" .. utf8.char(0x1f642)
							and editor.TextTransparency == 1
							and editor.Parent.Mask.Text == string.rep(utf8.char(0x2022), 7),
						id .. " hide"
					)
					editor.Text = "12345678"
					checkFeedback("Weak", 0.5)
					if id == "p-input-group-26" then
						local function requirementColors()
							local result = {}
							for _, child in assert(host:FindFirstChild("Requirements", true)):GetDescendants() do
								if child:IsA("TextLabel") then
									result[child.Text] = child.TextColor3
								end
							end
							return result
						end
						local digits = requirementColors()
						editor.Text = "aA"
						task.wait(0.1)
						local letters = requirementColors()
						for _, suffix in { "8 characters", "1 number", "1 lowercase letter", "1 uppercase letter" } do
							local label = "At least " .. suffix
							assert(digits[label] and letters[label] and digits[label] ~= letters[label], label)
						end
					end
					editor.Text = ""
					checkFeedback("Enter", 0)
				end
				editor.Text = "Testing"
				frame:Wait()
				assert(not hint.Visible, id)
				editor:ReleaseFocus()
				task.wait(0.065)
				assert(editor.Text == "Testing" and not host:FindFirstChild("FocusRing", true), "blur " .. id)
			end
		end
		if id == "p-fieldset-1" then
			local labels, inputs = {}, {}
			for _, child in host:GetDescendants() do
				if child.Name == "Focus" then
					table.insert(labels, child)
				elseif child:IsA("TextBox") then
					table.insert(inputs, child)
				end
			end
			local function above(a, b)
				return a.AbsolutePosition.Y < b.AbsolutePosition.Y
			end
			table.sort(labels, above)
			table.sort(inputs, above)
			assert(#labels == 2 and #inputs == 2, id)
			for j, label in labels do
				click(label)
				assert(inputs[j]:IsFocused(), id .. " label " .. j)
			end
			inputs[2]:ReleaseFocus()
		end
		count += 1
		host.Visible = false
	end
end
root:unmount()
gui:Destroy()
return { count = count, focused = focused }
