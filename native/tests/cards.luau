local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.fields).cardExamples
local playerGui = game.Players.LocalPlayer.PlayerGui
local gui = Instance.new("ScreenGui")
gui.ScreenInsets = Enum.ScreenInsets.None
gui.DisplayOrder = 30
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local root = require(libs.ReactRoblox).createRoot(gui)
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local inset = game:GetService("GuiService"):GetGuiInset()
local function click(node)
	local pos = node.AbsolutePosition + inset + node.AbsoluteSize / 2
	mouse:SendMousePosition(pos)
	task.wait(0.035)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	task.wait(0.035)
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.11)
end
local function get(host, name)
	return assert(host:FindFirstChild(name, true), host.Name .. " missing " .. name)
end
local function text(host, value)
	for _, n in host:GetDescendants() do
		if (n:IsA("TextButton") or n:IsA("TextLabel")) and n.Text == value then
			return n
		end
	end
	local all = {}
	for _, n in host:GetDescendants() do
		if n:IsA("TextButton") or n:IsA("TextLabel") then
			table.insert(all, n.Name .. "=" .. n.Text)
		end
	end
	error(host.Name .. " missing text " .. value .. " got " .. table.concat(all, ","))
end
local timing = {}
local function benchmark(a, b)
	local frame = game:GetService("RunService").PreRender
	for _, active in { false, true } do
		local dt, total = {}, 0
		for i = 1, 180 do
			local node = if i % 2 == 0 then a else b
			local p = node.AbsolutePosition + inset + node.AbsoluteSize / 2
			mouse:SendMousePosition(if active then p else Vector2.new(125, p.Y))
			local elapsed = frame:Wait() * 1000
			total += elapsed
			dt[i] = elapsed
		end
		table.sort(dt)
		timing[if active then "hover" else "outside"] =
			{ fps = math.round(180000 / total), p95 = dt[171], max = dt[180] }
	end
end
local checks, choices = 0, 0
assert(#examples == 11)
for _, mode in { "darkwide", "lightcompact", "lightwide", "darkcompact" } do
	for _, pair in examples do
		local id = pair[1]
		local compact = mode:find("compact") ~= nil
		local w = if compact then 256 else 420
		local function render(w)
			root:render(
				e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 }, {
					Host = e("Frame", {
						Position = UDim2.fromOffset(300, 135),
						Size = UDim2.fromOffset(w, 490),
						BackgroundTransparency = 1,
					}, { [mode .. id] = e(pair[2]) }),
				})
			)
			task.wait(0.15)
			assert(gui:WaitForChild("Host", 5).AbsoluteSize.X == w, "host width")
		end
		render(w)
		local host = gui.Host
		local content = get(host, "Content")
		assert(content.AbsoluteSize.Y > 160, id .. " height " .. content.AbsoluteSize.Y)
		if id == "p-card-11" then
			text(host, "No projects yet")
			click(get(host, "Button"))
		elseif id == "p-card-2" or id == "p-card-3" then
			assert(not host:FindFirstChild("Trigger", true) and not host:FindFirstChild("OpenSelect", true), id)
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
			assert(#labels == 2 and #inputs == 2, id .. " login controls")
			local drafts = { "demo@example.test", "sample-only" }
			for j, label in labels do
				click(label)
				assert(inputs[j]:IsFocused(), id .. " label " .. j)
				inputs[j].Text = drafts[j]
			end
			inputs[2]:ReleaseFocus()
			render(if compact then 400 else 235)
			assert(inputs[1].TextTransparency < 1 and inputs[2].TextTransparency == 1, id .. " password visibility")
			local mask = get(inputs[2].Parent, "Mask")
			assert(mask.Text == string.rep(utf8.char(0x2022), #drafts[2]) and mask.TextTransparency < 1, id .. " mask")
			for j, input in inputs do
				assert(input:IsDescendantOf(host) and input.Text == drafts[j], id .. " draft lost on resize " .. j)
			end
			click(text(host, "Login"))
			assert(inputs[1].Text == drafts[1] and inputs[2].Text == drafts[2], id .. " submit reset text")
			inputs[1].Text = "bad"
			click(text(host, "Login"))
			assert(inputs[1]:IsFocused() and inputs[1].SelectionStart == 1, id .. " validation focus")
			inputs[2]:CaptureFocus()
			task.wait(0.1)
			inputs[2]:ReleaseFocus(true)
			task.wait(0.15)
			assert(inputs[1]:IsFocused(), id .. " Enter redirects focus")
			inputs[1].Text = drafts[1]
			click(text(host, "Login"))
			assert(not inputs[1]:IsFocused(), id .. " corrected submission")
		else
			local card = get(host, "card")
			local editor = get(host, "Editor")
			local picker = get(host, "Trigger")
			local label = get(host, "Focus")
			local function bounds(width)
				assert(card.AbsoluteSize.X <= math.min(width, 320) + 1, id .. " width " .. card.AbsoluteSize.X)
				assert(
					math.abs(picker.AbsoluteSize.X - editor.Parent.Parent.AbsoluteSize.X) <= 1,
					id .. " trigger width " .. picker.AbsoluteSize.X
				)
			end
			bounds(w)
			if id == "p-card-1" and mode == "darkwide" then
				benchmark(picker, text(host, "Deploy"))
			end
			click(label)
			assert(editor:IsFocused(), id .. " name label")
			editor.Text = mode .. id
			click(if compact then get(host, "OpenSelect") else picker)
			local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id .. " popup")
			local surface = get(overlay, "Surface")
			assert(
				math.abs(surface.AbsoluteSize.X - picker.AbsoluteSize.X - 30) <= 1,
				id .. " menu width " .. surface.AbsoluteSize.X
			)
			local choice = 1 + choices % 4
			click(get(overlay, "Option" .. choice))
			assert(not playerGui:FindFirstChild("CossOverlay"), id .. " stale menu")
			local selected = ({ "Next.js", "Vite", "Remix", "Astro" })[choice]
			text(picker, selected)
			choices += 1
			local nextWidth = if compact then 400 else 235
			render(nextWidth)
			bounds(nextWidth)
			text(picker, selected)
			assert(editor.Text == mode .. id and editor.Parent, id .. " edit lost on resize")
			click(text(host, "Deploy"))
			assert(editor.Text == mode .. id, id .. " submit reset text")
		end
		checks += 1
	end
end
root:unmount()
gui:Destroy()
return { checks = checks, choices = choices, timing = timing }
