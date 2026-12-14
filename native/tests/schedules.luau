-- The test runner supplies browser outcomes for each upstream variant.
local schedule = require(game.ReplicatedStorage.Coss.generated.schedule)
local checks = 0
for id, steps in cases do
	local state = schedule.defaultAvailability
	local function setState(update)
		state = update(state)
	end
	for index, step in steps do
		local actions = schedule.scheduleActions(state, setState)
		local kind, args = step.action, step.args
		local context = id .. " step " .. index .. " " .. kind
		if kind == "toggleDay" then
			actions.toggleDay("Monday", args[1])
		elseif kind == "addRange" then
			actions.addRange("Monday")
		elseif kind == "removeRange" then
			actions.removeRange("Monday", state.Monday[args[1]].id)
		elseif kind == "copyTo" then
			actions.copyTo("Monday", args[1])
			for _, target in args[1] do
				for i, range in state.Monday do
					assert(state[target][i].id ~= range.id, context .. " copied id")
				end
			end
		elseif kind == "updateStart" or kind == "updateEnd" then
			local range = state.Monday[args[1]]
			local options = if kind == "updateStart" then schedule.startTimeOptions else schedule.endTimes(range)
			assert(#options == #step.options, context .. " options")
			for i, value in options do
				assert(step.options[i] == value, context .. " " .. value)
			end
			actions[kind]("Monday", range.id, args[2])
		else
			assert(kind == "initial", context)
		end
		assert(#step.days == #schedule.days)
		for i, name in schedule.days do
			local expected, ranges = step.days[i], state[name]
			assert((#ranges > 0) == expected.enabled, context .. " " .. name .. " enabled")
			assert(schedule.addDisabled(ranges) == expected.disabled, context .. " add disabled")
			assert(#ranges * 2 == #expected.ranges, context .. " " .. name .. " count")
			for j, range in ranges do
				assert(range.start == expected.ranges[2 * j - 1], context .. " " .. name .. " start")
				assert(range.finish == expected.ranges[2 * j], context .. " " .. name .. " finish")
			end
			checks += 1
		end
	end
end
return { checks = checks }
