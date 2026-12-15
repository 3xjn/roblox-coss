-- Exercise the same byte offsets as the native TextBox without launching Studio.
local Document = require("../dist/out/components/ComposerDocument").ComposerDocument
local prefix = utf8.char(0x1f642) .. " "
local person = "@" .. utf8.char(0xc1) .. "lex Morgan"
local action = "/Rewrite"
local function draft()
	local doc = Document.new()
	doc:commit(prefix, person, " ")
	doc:edit(prefix .. person .. " /re")
	doc:commit(prefix .. person .. " ", action, " ")
	return doc
end

local doc = draft()
local value = prefix .. person .. " " .. action .. " "
local first = #prefix + 1
local second = first + #person + 1
assert(doc:contains(first) and doc:contains(second))
assert(doc:boundary(first + 1, -1) == first)
assert(doc:boundary(first + 1, 1) == first + #person)
assert(doc:edit("start " .. value) == nil)
assert(doc:contains(first + 6) and doc:contains(second + 6))
local deletion = doc:edit("start " .. prefix .. person:sub(2) .. " " .. action .. " ")
assert(deletion.text == "start " .. prefix .. " " .. action .. " " and deletion.caret == first + 6)
assert(doc:contains(first + 7) and not doc:contains(first + 6))
local changed = doc:edit("start " .. prefix .. " " .. action:sub(1, -2) .. " ")
assert(changed.text == "start " .. prefix .. "  " and changed.caret == first + 7)

doc = draft()
local replaced = doc:edit(prefix .. "@A replacementte ")
assert(replaced.text == prefix .. "A replacement " and replaced.caret == first + #"A replacement")
doc = draft()
doc:edit("")
doc:edit(value)
assert(not doc:contains(first), "literal text should not be promoted to a token")
doc = Document.new()
doc:commit("", person, " ")
doc:commit(person .. " ", person, " ")
local removed = doc:edit(person:sub(1, -2) .. " " .. person .. " ")
assert(removed.text == " " .. person .. " " and doc:contains(2))
print("Composer token edits passed")
