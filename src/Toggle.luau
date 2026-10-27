--!strict

-- Coss owns classes and state attributes; the independent native primitive owns
-- activation, controlled requests, accepted values and interaction cleanup.
local Css = require(script.Parent.Parent.Css)
local CssReact = require(script.Parent.Parent.CssReact)
local Primitives = require(script.Parent.Parent.Primitives)
local Variants = require(script.Parent.Variants)

export type Props = {
	target: GuiObject,
	stylesheet: Css.Stylesheet,
	options: Css.HostOptions,
	text: string,
	variant: string?,
	size: string?,
	pressed: boolean?,
	defaultPressed: boolean?,
	disabled: boolean?,
	readOnly: boolean?,
	onPressedChange: ((boolean, InputObject, number) -> ())?,
}

local function interaction(state: Primitives.ButtonState): { [string]: boolean }
	return {
		hover = state.hovered,
		active = state.pressed,
		focus = state.focused,
		["focus-visible"] = state.focusVisible,
		disabled = state.disabled,
		enabled = not state.disabled,
	}
end

local function attributes(pressed: boolean): { [string]: string }
	return {
		["data-slot"] = "toggle",
		["data-pressed"] = if pressed then "" else nil,
		["aria-pressed"] = tostring(pressed),
	}
end

local function create(react: CssReact.React, definition: Variants.Definition)
	local bindings = CssReact.createBindings(react)
	return function(props: Props)
		local controlled = react.useRef(props.pressed ~= nil)
		assert(controlled.current == (props.pressed ~= nil), "Coss Toggle cannot switch value ownership while mounted")
		local accepted = react.useRef(if props.pressed ~= nil then props.pressed else props.defaultPressed == true)
		local latest = react.useRef(props)
		react.useLayoutEffect(function()
			latest.current = props
			return nil
		end)
		local value = if controlled.current then props.pressed == true else accepted.current
		local states = react.useRef({ enabled = props.disabled ~= true, disabled = props.disabled == true })
		local native = react.useRef(nil :: Primitives.ToggleBinding?)
		local tree = bindings.useCssTree(props.target, props.stylesheet, props.options, {
			{
				key = "toggle",
				props = {
					tag = "button",
					text = props.text,
					className = Variants.select(definition, props.variant, props.size),
					states = states.current,
					attributes = attributes(value),
				},
			},
		})
		local binder = react.useRef(nil :: CssReact.TargetBinder?)
		if not binder.current then
			binder.current = function(target: GuiObject): (() -> ())?
				assert(target:IsA("GuiButton"), "Coss Toggle requires a native GuiButton")
				local scope = Primitives.createScope()
				local current = latest.current
				local settings: Primitives.ToggleOptions = {
					value = if controlled.current then current.pressed == true else nil,
					defaultValue = accepted.current,
					disabled = current.disabled,
					readOnly = current.readOnly,
					onState = function(state)
						accepted.current = state.value
						states.current = interaction(state.interaction)
						local controller = tree.current
						local host = if controller then controller.getHost() else nil
						local node = if controller then controller.getNode("toggle") else nil
						if host and node then
							host:update(node, { states = states.current, attributes = attributes(state.value) })
						end
					end,
					onValueChange = function(nextValue, input, count)
						if not controlled.current then
							accepted.current = nextValue
						end
						local callback = latest.current.onPressedChange
						if callback then
							callback(nextValue, input, count)
						end
					end,
				}
				local ok, binding = pcall(scope.bindToggle, target, settings)
				if not ok then
					scope.destroy()
					error(binding, 0)
				end
				native.current = binding
				return function()
					if native.current == binding then
						native.current = nil
					end
					scope.destroy()
				end
			end
		end
		bindings.useNativeTarget(tree, "toggle", binder.current)
		react.useLayoutEffect(function()
			local binding = native.current
			if binding then
				binding.setDisabled(props.disabled == true)
				binding.setReadOnly(props.readOnly == true)
				if controlled.current then
					binding.setValue(props.pressed == true)
				end
			end
			return nil
		end)
		return nil
	end
end

return { create = create }
