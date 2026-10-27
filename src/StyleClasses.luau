--!strict

export type Merger = (string, string) -> string

local function compose(base: string, extra: string?, merge: Merger?): string
	if extra == nil or extra == "" then
		return base
	end
	assert(merge, "Coss className overrides require a mergeClasses provider")
	return merge(base, extra)
end

return { compose = compose }
