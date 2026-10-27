--!strict

local Css = require(script.Parent.Parent.Css)
local CssReact = require(script.Parent.Parent.CssReact)
local Primitives = require(script.Parent.Parent.Primitives)

export type Definition = {
	base: string,
	control: string,
	sizes: { [string]: string },
	types: { [string]: { [string]: string } }?,
}
export type FlushSync = (() -> ()) -> ()
export type Props = {
	target: GuiObject,
	stylesheet: Css.Stylesheet,
	options: Css.HostOptions,
	value: string?,
	defaultValue: string?,
	placeholder: string?,
	type: ("text" | "search")?,
	size: string?,
	unstyled: boolean?,
	disabled: boolean?,
	readOnly: boolean?,
	invalid: boolean?,
	onValueChange: ((string) -> ())?,
	onFocusLost: ((string, boolean, InputObject) -> ())?,
}

local function inputStates(
	props: { disabled: boolean?, readOnly: boolean?, placeholder: string? },
	text: string,
	native: Primitives.TextInputState?
): { [string]: boolean }
	local disabled = if native then native.disabled else props.disabled == true
	local readOnly = disabled or (if native then native.readOnly else props.readOnly == true)
	return {
		focus = if native then native.focused else false,
		["focus-visible"] = if native then native.focusVisible else false,
		disabled = disabled,
		enabled = not disabled,
		["read-only"] = readOnly,
		["read-write"] = not readOnly,
		["placeholder-shown"] = props.placeholder ~= nil and text == "",
	}
end

local function selectClass(definition: Definition, inputType: string?, size: string): string
	local kind = inputType or "text"
	assert(kind == "text" or kind == "search", "Unsupported Coss Input type")
	local sizes = if definition.types then definition.types[kind] else if kind == "text" then definition.sizes else nil
	assert(sizes and sizes[size], "Unknown Coss Input type or size")
	return sizes[size]
end

local function create(react: CssReact.React, definition: Definition, flushSync: FlushSync?)
	local bindings = CssReact.createBindings(react)
	return function(props: Props)
		local size = props.size or "default"
		local className = selectClass(definition, props.type, size)
		local controlled = react.useRef(props.value ~= nil)
		assert(
			not controlled.current or flushSync ~= nil,
			"Controlled Coss Input requires the renderer's flushSync option"
		)
		assert(controlled.current == (props.value ~= nil), "Coss Input cannot switch value ownership while mounted")
		local accepted = react.useRef(props.value or props.defaultValue or "")
		local latest = react.useRef(props)
		react.useLayoutEffect(function()
			latest.current = props
			return nil
		end)
		local function attributes(current: Props): { [string]: string }
			return {
				["data-slot"] = "input",
				type = current.type or "text",
				value = current.value,
				["default-value"] = accepted.current,
				placeholder = current.placeholder,
				["aria-invalid"] = if current.invalid then "true" else nil,
			}
		end
		local states = react.useRef(inputStates(props, accepted.current, nil))
		local native = react.useRef(nil :: Primitives.TextInputBinding?)
		local tree = bindings.useCssTree(props.target, props.stylesheet, props.options, {
			{
				key = "control",
				props = {
					tag = "span",
					className = if props.unstyled then nil else definition.control,
					attributes = { ["data-slot"] = "input-control", ["data-size"] = size },
				},
				children = {
					{
						key = "input",
						props = {
							tag = "input",
							className = className,
							attributes = attributes(props),
							states = states.current,
						},
					},
				},
			},
		})
		local function publish(state: Primitives.TextInputState)
			states.current = inputStates(latest.current, state.text, state)
			local controller = tree.current
			local host = if controller then controller.getHost() else nil
			local node = if controller then controller.getNode("input") else nil
			if host and node then
				host:update(node, { states = states.current, attributes = attributes(latest.current) })
			end
		end
		local binder = react.useRef(nil :: CssReact.TargetBinder?)
		if not binder.current then
			binder.current = function(target: GuiObject): (() -> ())?
				assert(target:IsA("TextBox"), "Coss Input requires a native TextBox")
				local scope = Primitives.createScope()
				local current = latest.current
				local settings: Primitives.TextInputOptions = {
					disabled = current.disabled,
					readOnly = current.readOnly,
					onState = publish,
					onTextChanged = function(text)
						accepted.current = text
						local currentProps = latest.current
						-- An applied controlled prop is an echo, not another edit request.
						if controlled.current and currentProps.value == text then
							return
						end
						local callback = currentProps.onValueChange
						if callback then
							if flushSync then
								flushSync(function()
									callback(text)
								end)
							else
								callback(text)
							end
						end
					end,
					onFocusLost = function(text, enterPressed, input)
						local callback = latest.current.onFocusLost
						if callback then
							callback(text, enterPressed, input)
						end
					end,
				}
				local ok, binding = pcall(scope.bindTextInput, target, settings)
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
		bindings.useNativeTarget(tree, "input", binder.current)
		react.useLayoutEffect(function()
			local binding = native.current
			if binding then
				binding.setDisabled(props.disabled == true)
				binding.setReadOnly(props.readOnly == true)
				local state = binding.getState()
				if state then
					publish(state)
				end
			end
			return nil
		end)
		return nil
	end
end

return { create = create, states = inputStates, selectClass = selectClass }
