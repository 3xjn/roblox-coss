--!strict

export type Definition = {
	base: string,
	defaultVariants: { variant: string, size: string },
	variants: { variant: { [string]: string }, size: { [string]: string } },
	resolved: { [string]: { [string]: string } },
}

local function select(definition: Definition, variant: string?, size: string?): string
	local selectedVariant = variant or definition.defaultVariants.variant
	local selectedSize = size or definition.defaultVariants.size
	assert(definition.variants.variant[selectedVariant], "Unknown Coss variant")
	assert(definition.variants.size[selectedSize], "Unknown Coss size")
	return definition.resolved[selectedVariant][selectedSize]
end

return { select = select }
