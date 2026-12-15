local fs = require("@lune/fs")
local serde = require("@lune/serde")
local luau = require("@lune/luau")
local email = require("../dist/out/components/EmailValidity")
local captures = serde.decode("json", fs.readFile("dist/fields.json"))

for mode, fields in captures do
	local group = fields["p-field-5"]
	local messages = group.messages
	assert(email.emailValue("  a@\nb.test\t") == "a@b.test")
	assert(email.emailError("a+b@b.test", messages) == "")
	for value, key in
		{
			[""] = "required",
			["@b"] = "missingLocal",
			["a@"] = "missingDomain",
			["a:b@c"] = "localSymbol",
			["a@b_c"] = "domainSymbol",
			["a@b..c"] = "domainDot",
			["a@-b"] = "invalid",
		}
	do
		local part = ({ localSymbol = ":", domainSymbol = "_", domainDot = "b..c" })[key] or value
		assert(email.emailError(value, messages) == (messages[key]:gsub("{part}", part)), value)
	end
	local special = 'a"%\\\t{value}\n\001'
	assert(serde.decode("json", email.jsonString(special)) == special)
	-- Check emitted templates against the full browser text, including whitespace.
	local source = fs.readFile("dist/out/components/generated/field" .. mode .. ".luau")
	local templates = {}
	for literal in source:gmatch('text = ("[^\n]+"),') do
		if literal:find("{value}", 1, true) then
			table.insert(templates, luau.load("return " .. literal)())
		end
	end
	for i = 3, 9, 2 do
		local children = group.views[i].children
		local panel = children[#children].children
		local raw = panel[#panel].children[1].text
		local value = serde.decode("json", raw).value
		local message = email.emailError(value, messages)
		local matched = false
		for _, template in templates do
			local text = template:gsub("{(%a+)}", function(key)
				return email.jsonString(if key == "value" then value else message)
			end)
			if text == raw then
				matched = true
				break
			end
		end
		assert(matched, mode .. " validity state " .. i)
	end
end
print("Email validation and generated JSON match Chromium in all four modes")
