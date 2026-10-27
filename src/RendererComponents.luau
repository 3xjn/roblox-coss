--!strict

local Primitives = require(script.Parent.Parent.Primitives)
local Variants = require(script.Parent.Variants)
local classes = require(script.Parent.ComponentClasses)
local Input = require(script.Parent.Input)
local InputGroup = require(script.Parent.InputGroup)
local StyleClasses = require(script.Parent.StyleClasses)

export type React = InputGroup.React
export type InputGroupProps = InputGroup.Props
export type InputGroupAddonProps = InputGroup.AddonProps
export type InputGroupTextProps = InputGroup.TextProps
export type ButtonProps = Primitives.ReactButtonProps & {
	className: string?,
	text: string?,
	children: any,
	variant: string?,
	size: string?,
}
export type SeparatorProps = { orientation: ("horizontal" | "vertical")?, className: string? }
export type BadgeProps = { text: string?, children: any, variant: string?, size: string?, className: string? }
export type InputProps = {
	className: string?,
	value: string?,
	defaultValue: string?,
	placeholder: string?,
	type: ("text" | "search")?,
	size: string?,
	disabled: boolean?,
	readOnly: boolean?,
	invalid: boolean?,
	unstyled: boolean?,
	onValueChange: ((string) -> ())?,
	onFocusLost: ((string, boolean, InputObject) -> ())?,
}
export type Options = { flushSync: ((() -> ()) -> ())?, mergeClasses: StyleClasses.Merger? }
export type ToggleProps = {
	className: string?,
	text: string?,
	children: any,
	variant: string?,
	size: string?,
	pressed: boolean?,
	defaultPressed: boolean?,
	disabled: boolean?,
	readOnly: boolean?,
	onPressedChange: ((boolean, InputObject, number) -> ())?,
}

local function interaction(state: Primitives.ButtonState, disabled: boolean?): { [string]: boolean }
	return {
		hover = state.hovered,
		active = state.pressed,
		focus = state.focused,
		["focus-visible"] = state.focusVisible,
		disabled = disabled == true or state.disabled,
		enabled = disabled ~= true and not state.disabled,
	}
end

local RendererComponents = {}

function RendererComponents.create(react: React, options: Options?)
	local behavior = Primitives.createBindings(react)
	local merge = if options then options.mergeClasses else nil
	local function Badge(props: BadgeProps)
		assert(props.text == nil or props.children == nil, "Badge accepts text or children, not both")
		return react.createElement("span", {
			className = StyleClasses.compose(Variants.select(classes.badge, props.variant, props.size), props.className, merge),
			attributes = { ["data-slot"] = "badge" },
		}, props.children or props.text)
	end
	local function Button(props: ButtonProps)
		assert(props.text == nil or props.children == nil, "Button accepts text or children, not both")
		local bind, state = behavior.useButton(props)
		return react.createElement("button", {
			className = StyleClasses.compose(Variants.select(classes, props.variant, props.size), props.className, merge),
			attributes = { ["data-slot"] = "button" },
			states = interaction(state, props.disabled),
			bindTarget = bind,
		}, props.children or props.text)
	end
	local function Toggle(props: ToggleProps)
		assert(props.text == nil or props.children == nil, "Toggle accepts text or children, not both")
		local bind, state = behavior.useToggle({
			value = props.pressed,
			defaultValue = props.defaultPressed,
			disabled = props.disabled,
			readOnly = props.readOnly,
			onValueChange = props.onPressedChange,
		})
		return react.createElement("button", {
			className = StyleClasses.compose(Variants.select(classes.toggle, props.variant, props.size), props.className, merge),
			attributes = {
				["data-slot"] = "toggle",
				["data-pressed"] = if state.value then "" else nil,
				["aria-pressed"] = tostring(state.value),
			},
			states = interaction(state.interaction, props.disabled),
			bindTarget = bind,
		}, props.children or props.text)
	end
	local function Separator(props: SeparatorProps)
		return react.createElement("div", {
			className = StyleClasses.compose(classes.separator, props.className, merge),
			attributes = { ["data-slot"] = "separator", ["data-orientation"] = props.orientation or "horizontal" },
		})
	end
	local function TextInput(props: InputProps)
		local size = props.size or "default"
		local className = StyleClasses.compose(Input.selectClass(classes.input, props.type, size), props.className, merge)
		local settings: Primitives.ReactTextInputProps = {
			value = props.value,
			defaultValue = props.defaultValue,
			disabled = props.disabled,
			readOnly = props.readOnly,
			onValueChange = props.onValueChange,
			onFocusLost = props.onFocusLost,
			flushSync = if options then options.flushSync else nil,
		}
		local bind, state, accepted = behavior.useTextInput(settings)
		return react.createElement(
			"span",
			{
				className = if props.unstyled then nil else classes.input.control,
				attributes = { ["data-slot"] = "input-control", ["data-size"] = size },
			},
			react.createElement("input", {
				className = className,
				attributes = {
					["data-slot"] = "input",
					type = props.type or "text",
					value = props.value,
					["default-value"] = accepted,
					placeholder = props.placeholder,
					["aria-invalid"] = if props.invalid then "true" else nil,
				},
				states = Input.states(props, state.text, state),
				bindTarget = bind,
			})
		)
	end
	local group = InputGroup.create(react, classes.inputGroup, TextInput, merge)
	return {
		Badge = Badge,
		Button = Button,
		Toggle = Toggle,
		Input = TextInput,
		Separator = Separator,
		InputGroup = group.InputGroup,
		InputGroupInput = group.InputGroupInput,
		InputGroupAddon = group.InputGroupAddon,
		InputGroupText = group.InputGroupText,
	}
end

return RendererComponents
