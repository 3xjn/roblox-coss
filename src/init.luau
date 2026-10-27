--!strict

-- Adapted from cosscom/coss d5baa69fbf30b5b3ef4511b16fffb7b16976b04a.
-- Upstream source and license are retained in this package.
local Css = require(script.Parent.Css)
local CssReact = require(script.Parent.CssReact)
local Primitives = require(script.Parent.Primitives)
local classes = require(script.ComponentClasses)
local Variants = require(script.Variants)
local Toggle = require(script.Toggle)
local Input = require(script.Input)
local RendererComponents = require(script.RendererComponents)
export type RendererReact = RendererComponents.React
export type RendererButtonProps = RendererComponents.ButtonProps
export type RendererToggleProps = RendererComponents.ToggleProps
export type RendererInputProps = RendererComponents.InputProps
export type RendererBadgeProps = RendererComponents.BadgeProps
export type RendererInputGroupProps = RendererComponents.InputGroupProps
export type RendererInputGroupAddonProps = RendererComponents.InputGroupAddonProps
export type RendererInputGroupTextProps = RendererComponents.InputGroupTextProps
export type ToggleProps = Toggle.Props
export type InputProps = Input.Props
export type Options = { flushSync: Input.FlushSync? }

export type SurfaceProps = {
	target: GuiObject,
	stylesheet: Css.Stylesheet,
	options: Css.HostOptions,
}
export type ButtonProps = SurfaceProps & {
	text: string,
	variant: string?,
	size: string?,
	disabled: boolean?,
	onActivated: ((InputObject, number) -> ())?,
}
export type SeparatorProps = SurfaceProps & { orientation: ("horizontal" | "vertical")? }

local function buttonClasses(variant: string?, size: string?): string
	return Variants.select(classes, variant, size)
end

local function createComponents(react: CssReact.React, options: Options?)
	local bindings = CssReact.createBindings(react)
	local function Button(props: ButtonProps)
		local latest = react.useRef(props)
		react.useLayoutEffect(function()
			latest.current = props
			return nil
		end)
		local interaction = react.useRef(nil :: Primitives.ButtonBinding?)
		local states = react.useRef({ enabled = props.disabled ~= true, disabled = props.disabled == true })
		local reference = bindings.useCssTree(props.target, props.stylesheet, props.options, {
			{
				key = "button",
				props = {
					tag = "button",
					text = props.text,
					className = buttonClasses(props.variant, props.size),
					attributes = { ["data-slot"] = "button" },
					states = states.current,
				},
			},
		})
		local binder = react.useRef(nil :: CssReact.TargetBinder?)
		if not binder.current then
			binder.current = function(target: GuiObject): (() -> ())?
				assert(target:IsA("GuiButton"), "Coss Button requires a native GuiButton")
				local scope = Primitives.createScope()
				local settings: Primitives.ButtonOptions = {
					disabled = latest.current.disabled,
					onState = function(state)
						states.current = {
							hover = state.hovered,
							active = state.pressed,
							focus = state.focused,
							["focus-visible"] = state.focusVisible,
							disabled = state.disabled,
							enabled = not state.disabled,
						}
						local controller = reference.current
						local host = if controller then controller.getHost() else nil
						local node = if controller then controller.getNode("button") else nil
						if host and node then
							host:update(node, { states = states.current })
						end
					end,
					onActivated = function(input, count)
						local current = latest.current
						if not current.disabled and current.onActivated then
							current.onActivated(input, count)
						end
					end,
				}
				local ok, binding = pcall(scope.bindButton, target, settings)
				if not ok then
					scope.destroy()
					error(binding, 0)
				end
				interaction.current = binding
				return function()
					if interaction.current == binding then
						interaction.current = nil
					end
					scope.destroy()
				end
			end
		end
		bindings.useNativeTarget(reference, "button", binder.current)
		react.useLayoutEffect(function()
			local binding = interaction.current
			if binding then
				binding.setDisabled(props.disabled == true)
			end
			return nil
		end)
		return nil
	end
	local function Separator(props: SeparatorProps)
		bindings.useCssTree(props.target, props.stylesheet, props.options, {
			{
				key = "separator",
				props = {
					tag = "div",
					className = classes.separator,
					attributes = {
						["data-slot"] = "separator",
						["data-orientation"] = props.orientation or "horizontal",
					},
				},
			},
		})
		return nil
	end
	return {
		Button = Button,
		Separator = Separator,
		Toggle = Toggle.create(react, classes.toggle),
		Input = Input.create(react, classes.input, if options then options.flushSync else nil),
	}
end

return {
	createComponents = createComponents,
	createRendererComponents = RendererComponents.create,
	buttonClasses = buttonClasses,
}
