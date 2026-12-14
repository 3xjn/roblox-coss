-- Fresh disposable Play session only. The runner injects the theme and cell geometry.
-- SETTINGS
local r=game.ReplicatedStorage
local vendor=r.rbxts_include.node_modules["@rbxts"].ReactLua
local React=require(vendor.React)
local Coss=require(r.Coss)
local e=React.createElement
local theme=require(r.Coss.styles).themes[mode]
local gui=Instance.new("ScreenGui")
gui.DisplayOrder=50
gui.ScreenInsets=Enum.ScreenInsets.None
gui.ZIndexBehavior=Enum.ZIndexBehavior.Sibling
gui.Parent=game.Players.LocalPlayer.PlayerGui
local root=require(vendor.ReactRoblox).createRoot(gui)
local items={}
for i,pair in require(r.Coss.generated.selections).tabExamples do
    items[pair[1]]=e("Frame",{
        Size=UDim2.fromOffset(w,h),Position=UDim2.fromOffset(left+((i-1)%columns)*w,top+math.floor((i-1)/columns)*h),
        BackgroundTransparency=1,BorderSizePixel=0,
    },{e(pair[2])})
end
root:render(e(Coss.Provider,{dark=mode:find("dark")~=nil,viewport=viewport},{
    Canvas=e("Frame",{Size=UDim2.fromScale(1,1),BorderSizePixel=0,BackgroundColor3=theme.body.surface.BackgroundColor3},items)
}))
game:GetService("UserInputService"):CreateVirtualInput():SendMousePosition(Vector2.new(48,180))
task.wait(.9)
local canvas=gui:WaitForChild("Canvas",3)
assert(canvas.AbsoluteSize.X>=left+w*columns and canvas.AbsoluteSize.Y>=top+h*5,tostring(canvas.AbsoluteSize))
for name in items do assert(canvas[name].tabs["tabs-content"].p.Text~="",name) end
return {viewport=tostring(canvas.AbsoluteSize),count=#canvas:GetChildren()}
