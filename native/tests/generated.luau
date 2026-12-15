-- Check both generated modules and their native components before opening the place.
-- TypeScript cannot detect Luau syntax errors or register limits.
local fs = require("@lune/fs")
local luau = require("@lune/luau")

local function check(path)
	local count = 0
	for _, file in fs.readDir(path) do
		if file:match("%.luau$") then
			luau.load(fs.readFile(path .. file), { debugName = file })
			count += 1
		end
	end
	assert(count > 0, "No modules in " .. path .. ". Run npm run compile first.")
	return count
end

local directory = "dist/out/components/"
print("Compiled", check(directory), "native and", check(directory .. "generated/"), "generated Luau modules")
