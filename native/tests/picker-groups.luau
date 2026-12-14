local r = game.ReplicatedStorage
local libs = r.rbxts_include.node_modules["@rbxts"].ReactLua
local e = require(libs.React).createElement
local Coss = require(r.Coss)
local examples = require(r.Coss.generated.joined).joinedExamples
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
	game:GetService("RunService").PreRender:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, true, 0)
	game:GetService("RunService").PreRender:Wait()
	mouse:SendMouseButton(pos, Enum.UserInputType.MouseButton1, false, 0)
	task.wait(0.085)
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
local cases = {
	["p-group-14"] = { { "$", "€", "£" } },
	["p-group-15"] = { { "http", "https", "http + https" }, { "Subdomains", "www", "api", "cdn" } },
	["p-group-18"] = { { "https://", "http://", "ftp://", "sftp://" } },
	["p-group-19"] = { { ".com", ".org", ".net" } },
}
local checks = 0
for _, mode in { "darkwide", "lightcompact", "darkcompact", "lightwide" } do
	for _, pair in examples do
		local id = pair[1]
		local options = cases[id]
		if not options then
			continue
		end
		local compact = mode:find("compact") ~= nil
		root:render(e(Coss.Provider, { dark = mode:find("dark") ~= nil, viewport = if compact then 390 else 1024 }, {
			Host = e("Frame", {
				Position = UDim2.fromOffset(300, 225),
				Size = UDim2.fromOffset(if compact then 344 else 512, 90),
				BackgroundTransparency = 1,
			}, { [mode .. id] = e(pair[2]) }),
		}))
		task.wait(0.16)
		local host = gui:WaitForChild("Host", 5)
		local editor = get(host, if id == "p-group-14" then "Number" else "Editor")
		assert(math.abs(get(host, "Picker0").AbsolutePosition.Y - host.AbsolutePosition.Y) <= 1, id .. " page offset")
		local current = { if id == "p-group-15" then 3 else 1, 1 }
		local function picker(k)
			return get(host, "Picker" .. (k - 1))
		end
		if id == "p-group-15" and mode == "darkwide" then
			benchmark(picker(1), picker(2))
		end
		if compact and options[2] then
			-- At the browser's min-content width the editor is all padding.
			host.Size = UDim2.fromOffset(320, 90)
			task.wait(0.08)
			assert(math.abs(editor.AbsoluteSize.X) <= 1, id .. " minimum width")
			host.Size = UDim2.fromOffset(344, 90)
			task.wait(0.08)
			assert(math.abs(editor.AbsoluteSize.X - 21) <= 1, id .. " restored width")
		end
		click(editor)
		assert(editor:IsFocused(), id .. " focus")
		local value = if id == "p-group-14" then "27" else mode .. id
		editor.Text = value
		task.wait(0.08)
		local function selectItem(k, j)
			local trigger = get(picker(k), "Trigger")
			text(trigger, options[k][current[k]])
			click(trigger)
			local overlay = assert(playerGui:WaitForChild("CossOverlay", 1), id .. " popup")
			local surface = get(overlay, "Surface")
			assert(surface.AbsoluteSize.X >= trigger.AbsoluteSize.X, id .. " narrow menu")
			get(get(surface, "Option" .. current[k]), "Icon")
			click(get(surface, "Option" .. j))
			assert(not playerGui:FindFirstChild("CossOverlay"), id .. " stale popup")
			current[k] = j
			text(picker(k), options[k][j])
			assert(editor:IsDescendantOf(host) and editor.Text == value, id .. " lost input " .. editor.Text)
		end
		for j = 1, if options[2] then #options[2] else 1 do
			if options[2] then
				selectItem(2, j)
			end
			for i = 1, #options[1] do
				selectItem(1, i)
				if options[2] then
					text(picker(2), options[2][j])
				end
				assert(editor.AbsoluteSize.X > 0, id .. " collapsed editor")
				checks += 1
			end
		end
	end
end
root:unmount()
gui:Destroy()
assert(checks == 88)
return { checks = checks, timing = timing }
