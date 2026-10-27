--!strict

-- Classes are extracted from the retained upstream source by the existing
-- Tailwind build. This adapter owns composition and native target lifetimes.
local Primitives = require(script.Parent.Parent.Primitives)
local StyleClasses = require(script.Parent.StyleClasses)

export type Align = "inline-start" | "inline-end" | "block-start" | "block-end"
export type Props = { children: any, className: string? }
export type AddonProps = Props & { align: Align? }
export type TextProps = { text: string?, children: any, className: string? }
export type Definition = {
	root: string,
	text: string,
	addon: { defaultVariants: { align: string }, resolved: { [string]: string } },
}
type Reference = { current: GuiObject? }
type Value = { root: Reference }
type Context = { Provider: any }
export type React = Primitives.React & {
	createElement: (any, any?, any?) -> any,
	createContext: (Value?) -> Context,
	useContext: (Context) -> Value?,
}

local InputGroup = {}

function InputGroup.create(react: React, definition: Definition, Input: any, merge: StyleClasses.Merger?)
	local context = react.createContext(nil)
	local function Group(props: Props)
		local root = react.useRef(nil :: GuiObject?)
		local value = react.useRef(nil :: Value?)
		if not value.current then
			value.current = { root = root }
		end
		local binder = react.useRef(nil :: ((GuiObject) -> (() -> ())?)?)
		if not binder.current then
			binder.current = function(target)
				root.current = target
				return function()
					if root.current == target then
						root.current = nil
					end
				end
			end
		end
		return react.createElement(
			context.Provider,
			{ value = value.current },
			react.createElement("div", {
				className = StyleClasses.compose(definition.root, props.className, merge),
				attributes = { ["data-slot"] = "input-group", role = "group" },
				bindTarget = binder.current,
			}, props.children)
		)
	end
	local function GroupInput(props: any)
		local input = table.clone(props)
		-- The upstream spread permits an explicit unstyled override.
		if input.unstyled == nil then
			input.unstyled = true
		end
		return react.createElement(Input, input)
	end
	local function Addon(props: AddonProps)
		local owner = react.useContext(context)
		local latest = react.useRef(owner)
		react.useLayoutEffect(function()
			latest.current = owner
			return nil
		end)
		local binder = react.useRef(nil :: ((GuiObject) -> (() -> ())?)?)
		if not binder.current then
			binder.current = function(target)
				local scope = Primitives.createScope()
				local options: Primitives.FocusDelegateOptions = {
					focus = function(): (boolean, string?)
						local current = latest.current
						local root = if current then current.root.current else nil
						if not root then
							return false, "input-group-target-unavailable"
						end
						local editor: TextBox? = nil
						local count = 0
						for _, child in root:GetDescendants() do
							if child:IsA("TextBox") then
								if child:IsFocused() then
									return Primitives.focusTextInput(child)
								end
								editor, count = child, count + 1
							end
						end
						if count ~= 1 or not editor then
							return false, "input-group-single-editor-focus-provider-required"
						end
						return Primitives.focusTextInput(editor :: TextBox)
					end,
				}
				local ok, failure = pcall(scope.bindFocusDelegate, target, options)
				if not ok then
					scope.destroy()
					error(failure, 0)
				end
				return scope.destroy
			end
		end
		local align = props.align or definition.addon.defaultVariants.align
		local className = definition.addon.resolved[align]
		assert(className, "Unknown Coss InputGroup addon alignment")
		return react.createElement("div", {
			className = StyleClasses.compose(className, props.className, merge),
			attributes = { ["data-slot"] = "input-group-addon", ["data-align"] = align },
			bindTarget = if owner then binder.current else nil,
		}, props.children)
	end
	local function Text(props: TextProps)
		assert(props.text == nil or props.children == nil, "InputGroupText accepts text or children, not both")
		return react.createElement("span", { className = StyleClasses.compose(definition.text, props.className, merge) }, props.children or props.text)
	end
	return { InputGroup = Group, InputGroupInput = GroupInput, InputGroupAddon = Addon, InputGroupText = Text }
end

return InputGroup
