-- Compile each generated module independently before opening the place.
-- TypeScript cannot detect Luau's register limit. No Roblox VM is needed.
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local directory = "dist/out/components/generated/"
local count = 0
for _, file in fs.readDir(directory) do
	if file:match("%.luau$") then
		luau.load(fs.readFile(directory .. file), { debugName = file })
		count += 1
	end
end
assert(count > 0, "No generated modules. Run npm run compile first.")
print("Compiled", count, "generated Luau modules")
