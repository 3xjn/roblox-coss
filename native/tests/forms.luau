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
local result = require(r.Coss.Selection).FormResult
local messages = {}
local function mount(id, dark, width)
	local example
	for _, pair in examples do
		if pair[1] == id then
			example = pair[2]
		end
	end
	assert(example, id)
	root:render(e(Coss.Provider, { dark = dark, viewport = width }, {
		Host = e(
			"Frame",
			{ Position = UDim2.fromOffset(150, 100), Size = UDim2.fromOffset(256, 360), BackgroundTransparency = 1 },
			{
				[id] = e(result.Provider, {
					value = function(message)
						table.insert(messages, message)
					end,
				}, { e(example) }),
			}
		),
	}))
	task.wait(0.3)
	local host = gui:WaitForChild("Host", 3)
	local inputs = {}
	for _, n in host:GetDescendants() do
		if n:IsA("TextBox") then
			table.insert(inputs, n)
		end
	end
	table.sort(inputs, function(a, b)
		return a.AbsolutePosition.Y < b.AbsolutePosition.Y
	end)
	local function button()
		return assert(host:FindFirstChild("Button", true), id .. " submit")
	end
	local function shows(s)
		for _, n in host:GetDescendants() do
			if n:IsA("TextLabel") and n.Text == s then
				return true
			end
		end
		return false
	end
	return inputs, button, shows
end
local function fill(box, text)
	box.Text = text
	task.wait(0.12)
end
for _, width in { 1024, 390 } do
	local boxes, button, shows = mount("p-form-1", width == 1024, width)
	local email = boxes[1]
	local invalid = "Please enter a valid email."
	local top = button().AbsolutePosition.Y
	click(button())
	assert(shows(invalid) and email:IsFocused(), "required email")
	assert(button().AbsolutePosition.Y > top, "error layout")
	fill(email, "broken")
	assert(shows(invalid), "keep invalid email")
	fill(email, "name@example.org")
	assert(not shows(invalid) and button().AbsolutePosition.Y == top, "correct email")
	email:ReleaseFocus(true)
	task.wait(0.15)
	assert(not button().Interactable, "email loading")
	task.wait(0.9)
	assert(button().Interactable and #messages == 1 and messages[1] == "Email: name@example.org", "email submit")
	table.clear(messages)
	boxes, button, shows = mount("p-textarea-6", width == 1024, width)
	local message = boxes[1]
	local required = "This field is required."
	assert(message.MultiLine, "required textarea")
	top = button().AbsolutePosition.Y
	click(button())
	assert(shows(required) and message:IsFocused() and button().AbsolutePosition.Y > top, "required message")
	fill(message, "A\nB\nC\nD\nE")
	assert(button().AbsolutePosition.Y == top + (if width == 390 then 48 else 40), "submit follows growth")
	fill(message, string.rep("word ", 70))
	assert(button().AbsolutePosition.Y > top + 48, "submit follows wrapped lines")
	local draft = "  First line\nSecond line  "
	fill(message, draft)
	assert(not shows(required) and button().AbsolutePosition.Y == top, "correct message")
	message:ReleaseFocus(true)
	task.wait(0.12)
	assert(button().Interactable, "newline must not submit")
	click(button())
	assert(not button().Interactable, "message loading")
	task.wait(0.9)
	assert(button().Interactable and #messages == 1 and messages[1] == "Message: " .. draft, "message submit")
	table.clear(messages)
	boxes, button, shows = mount("p-form-2", width ~= 1024, width)
	local name, age = boxes[1], boxes[2]
	local missing, positive, numeric = "Please enter a name.", "Number must be positive.", "Please enter a number."
	click(button())
	assert(not button().Interactable and not shows(missing), "deferred validation")
	task.wait(0.9)
	assert(shows(missing) and shows(positive) and name:IsFocused(), "both errors")
	fill(name, "Ada")
	assert(not shows(missing) and shows(positive), "independent errors")
	click(button())
	assert(button().Interactable and age:IsFocused(), "blocked resubmission")
	fill(age, "abc")
	assert(not shows(positive), "age error reset")
	click(button())
	task.wait(0.9)
	assert(shows(numeric) and name.Text == "Ada" and age.Text == "abc", "number error")
	fill(age, "37")
	click(button())
	task.wait(0.9)
	assert(#messages == 1 and messages[1] == "Name: Ada\nAge: 37", "profile submit")
	table.clear(messages)
	click(button())
	root:render(nil)
	task.wait(1)
	assert(#messages == 0, "unmounted form submitted")
end
root:unmount()
gui:Destroy()
return "Form validation, loading, correction, focus, submission and cleanup passed at both widths"
