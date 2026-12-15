--!optimize 2

local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local result = require(r.Coss.Selection).FormResult
local example
for _, pair in require(r.Coss.generated.fields).fieldExamples do
	if pair[1] == "p-field-18" then
		example = pair[2]
	end
end
assert(example, "registration example missing")

local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function click(node)
	local pos = node.AbsolutePosition + node.AbsoluteSize / 2 + inset
	mouse:SendMousePosition(pos)
	task.wait(0.04)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.04)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.12)
end
local function find(node, name)
	return assert(node:FindFirstChild(name, true), "missing " .. name)
end
local function text(label)
	for _, node in gui:GetDescendants() do
		if (node:IsA("TextLabel") or node:IsA("TextButton")) and node.Text == label then
			return node
		end
	end
	return nil
end
local nameError, emailError = "Please enter a valid name.", "Please enter a valid email."
for _, width in { 1024, 390 } do
	local compact = width == 390
	local messages = {}
	root:render(e(Coss.Provider, { dark = not compact, viewport = width }, {
		Host = e("Frame", {
			Position = UDim2.fromOffset(150, 70),
			Size = UDim2.fromOffset(if compact then 256 else 420, 400),
			BackgroundTransparency = 1,
		}, {
			[tostring(width)] = e(result.Provider, {
				value = function(message)
					table.insert(messages, message)
				end,
			}, { e(example) }),
		}),
	}))
	task.wait(0.25)
	local host = assert(gui:WaitForChild("Host", 3))
	local inputs = {}
	for _, node in host:GetDescendants() do
		if node:IsA("TextBox") then
			table.insert(inputs, node)
		end
	end
	assert(#inputs == 2, "form proxies became editors")
	table.sort(inputs, function(a, b)
		return a.AbsolutePosition.Y < b.AbsolutePosition.Y
	end)
	local name, email = inputs[1], inputs[2]
	local function submit()
		-- Labels and the checkbox are also native buttons.
		local submitButton
		for _, node in host:GetDescendants() do
			if
				node:IsA("TextButton")
				and node.Name == "Button"
				and (not submitButton or node.AbsolutePosition.Y > submitButton.AbsolutePosition.Y)
			then
				submitButton = node
			end
		end
		return assert(submitButton, "missing submit button")
	end
	local top = submit().AbsolutePosition.Y
	click(submit())
	assert(name:IsFocused() and text(nameError) and text(emailError), "missing required errors")
	assert(submit().AbsolutePosition.Y == top + 48, "two error rows")
	name.Text = "Ada"
	task.wait(0.12)
	assert(
		not text(nameError) and text(emailError) and submit().AbsolutePosition.Y == top + 24,
		"independent name correction"
	)
	click(submit())
	assert(email:IsFocused(), "focus remaining invalid input")
	email.Text = "bad"
	task.wait(0.12)
	assert(text(emailError), "malformed email")
	email.Text = "ada@example.org"
	task.wait(0.12)
	assert(not text(emailError) and submit().AbsolutePosition.Y == top, "email correction")
	email:ReleaseFocus(true)
	task.wait(0.15)
	assert(not submit().Interactable, "Enter submission loading")
	task.wait(0.9)
	local prefix = "Full name: Ada\nEmail: ada@example.org\nRole: "
	assert(#messages == 1 and messages[1] == prefix .. "\nNewsletter: null", "empty role and unchecked checkbox")
	click(assert(text("Select your role")))
	local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), "role menu")
	click(find(overlay, "Option3"))
	assert(text("Product Manager") and not playerGui:FindFirstChild("CossOverlay"), "role selection")
	click(assert(text("Subscribe to newsletter")))
	host.Size = UDim2.fromOffset(if compact then 340 else 280, 400)
	task.wait(0.12)
	assert(name.Text == "Ada" and email.Text == "ada@example.org" and text("Product Manager"), "resize lost form data")
	click(submit())
	assert(not submit().Interactable, "button submission loading")
	task.wait(0.9)
	assert(
		submit().Interactable and #messages == 2 and messages[2] == prefix .. "manager\nNewsletter: on",
		"selected role and newsletter"
	)
end
root:unmount()
gui:Destroy()
return "Registration validation, role selection, newsletter, resize, and submission passed at both widths"
