-- Passive Studio probe. Keep the viewport focused and avoid virtual input.
local input = game:GetService("UserInputService")
local render = game:GetService("RunService").PreRender
local moves = 0
local connection = input.InputChanged:Connect(function(event)
	if event.UserInputType == Enum.UserInputType.MouseMovement then
		moves += 1
	end
end)

local function summarize(times)
	if #times == 0 then
		return { frames = 0 }
	end
	table.sort(times)
	local sum = 0
	for _, dt in times do
		sum += dt
	end
	return {
		frames = #times,
		fps = math.round(#times / sum),
		p95Ms = math.round(times[math.ceil(#times * 0.95)] * 10000) / 10,
		maxMs = math.round(times[#times] * 10000) / 10,
	}
end

local function capture()
	local idle, moving = {}, {}
	local deadline = os.clock() + 45
	local lastMove = -math.huge
	local previous = 0
	local seconds = 0
	while os.clock() < deadline and seconds < 8 do
		local dt = render:Wait()
		local now = os.clock()
		-- Include gaps between input events so a stalled frame isn't counted as idle.
		if moves ~= previous then
			lastMove = now
		end
		previous = moves
		if now - lastMove < 0.1 then
			table.insert(moving, dt)
			seconds += dt
		elseif now - lastMove > 0.5 then
			table.insert(idle, dt)
		end
	end
	return { idle = summarize(idle), moving = summarize(moving), mouseEvents = moves, complete = seconds >= 8 }
end

local ok, result = pcall(capture)
connection:Disconnect()
assert(ok, result)
return result
