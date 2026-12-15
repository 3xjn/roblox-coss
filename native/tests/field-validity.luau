--!optimize 2
local storage = game.ReplicatedStorage
local libs = storage.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local provider = require(storage.Coss).Provider
local demo
for _, pair in require(storage.Coss.generated.fields).fieldExamples do
	if pair[1] == "p-field-5" then
		demo = pair[2]
	end
end
assert(demo, "missing p-field-5")
local gui = Instance.new("ScreenGui")
gui.DisplayOrder = 81
gui.Parent = game.Players.LocalPlayer.PlayerGui
local root = require(libs.ReactRoblox).createRoot(gui)

local checked = 0
for _, mode in { "darkwide", "lightwide", "darkcompact", "lightcompact" } do
	local compact = mode:find("compact") ~= nil
	root:render(e(provider, { dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 }, {
		[mode] = e("Frame", {
			Position = UDim2.fromOffset(180, 80),
			Size = UDim2.fromOffset(if compact then 320 else 480, 380),
			BackgroundTransparency = 1,
		}, { Field = e(demo) }),
	}))
	local host = assert(gui:WaitForChild(mode, 5), mode)
	task.wait(0.15)
	local box = assert(host:FindFirstChildWhichIsA("TextBox", true), mode)

	local function read(height)
		local pre = assert(host:FindFirstChild("pre", true), mode .. " missing pre")
		assert(
			pre:IsA("ScrollingFrame") and pre.AbsoluteWindowSize.Y == 240 and pre.ScrollBarThickness == 0,
			mode .. " viewport"
		)
		if height then
			assert(pre.AbsoluteCanvasSize.Y == height, mode .. " canvas " .. pre.AbsoluteCanvasSize.Y)
		end
		local copy = assert(pre:FindFirstChildWhichIsA("TextLabel", true), mode .. " JSON").Text
		return game:GetService("HttpService"):JSONDecode(copy), copy, pre
	end
	local function typeDraft(draft)
		box:CaptureFocus()
		task.wait(0.1)
		assert(box:IsFocused() and host:FindFirstChild("FocusRing", true), mode .. " focus")
		box.Text = draft
		task.wait(0.25)
	end
	local function submit(height)
		box:ReleaseFocus(true)
		task.wait(0.25)
		assert(box:IsFocused(), mode .. " Enter retains focus")
		return read(height)
	end
	local data, initial, pre = read(512)
	local _, nulls = initial:gsub('"valid": null', "")
	assert(nulls == 2 and initial:find('"value": null', 1, true), mode .. " initial validity")
	assert(data.state.typeMismatch == false and data.validity.valueMissing == false and data.error == "", mode)
	pre.CanvasPosition = Vector2.new(0, 512)
	task.wait(0.1)
	assert(pre.CanvasPosition.Y == 272, mode .. " scroll to end")
	typeDraft("bad")
	box:ReleaseFocus()
	task.wait(0.25)
	local _, blurred = read(512)
	assert(not box:IsFocused() and box.Text == "bad" and blurred == initial, mode .. " blur")
	typeDraft("bad")
	local invalid = submit(544)
	assert(
		invalid.state.valid == false and invalid.state.typeMismatch and invalid.value == "bad" and invalid.error ~= "",
		mode .. " invalid email"
	)
	typeDraft("a@a.net")
	assert(read().error == "", mode .. " correction")
	local valid = submit(528)
	assert(valid.state.valid and valid.value == "a@a.net" and valid.error == "", mode .. " valid email")
	typeDraft("")
	local missing = submit()
	assert(missing.state.valueMissing and missing.error ~= "", mode .. " required")
	checked += 1
end
root:unmount()
gui:Destroy()
return { checked = checked }
