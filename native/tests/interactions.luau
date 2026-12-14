--!optimize 2
-- Fresh Play session, desktop viewport, 240 Hz Studio cap.
local frame = game:GetService("RunService").PreRender
local mouse = game:GetService("UserInputService"):CreateVirtualInput()
local button = Enum.UserInputType.MouseButton1
local inset = game:GetService("GuiService"):GetGuiInset()
local gallery = game.Players.LocalPlayer.PlayerGui:WaitForChild("NativeCoss"):WaitForChild("Gallery")
local a,b = gallery.Scroll.Fields, gallery.Scroll.Panels
local function center(node)
    return node.AbsolutePosition + node.AbsoluteSize/2 + inset
end
local function press(point)
    mouse:SendMousePosition(point)
    task.wait(0.05)
    mouse:SendMouseButton(point,button,true,0)
    task.wait(0.05)
end
local function click(node,ready)
    local point = center(node)
    press(point)
    local start=os.clock()
    mouse:SendMouseButton(point,button,false,0)
    repeat frame:Wait() until ready() or os.clock()-start>1
    assert(ready(),node:GetFullName())
    return math.round((os.clock()-start)*10000)/10
end
task.wait(.5)
local slider=assert(a.Slider:FindFirstChild("Track1",true))
local width=slider.AbsoluteSize.X-slider.Thumb.AbsoluteSize.X
local left=slider.AbsolutePosition.X+inset.X+slider.Thumb.AbsoluteSize.X/2
local y=center(slider).Y
local point=Vector2.new(math.round(left+width*.3),y)
press(point)
task.wait(.2)
local maxError=0
local samples={}
frame:Wait()
local start=os.clock()
for step=1,240 do
    local i=(step-1)%80+1
    local percent=if i<=40 then 30+i else 110-i
    point=Vector2.new(math.round(left+width*percent/100),y)
    local now=os.clock()
    mouse:SendMousePosition(point)
    frame:Wait()
    table.insert(samples,1000*(os.clock()-now))
    maxError=math.max(maxError,math.abs(center(slider.Thumb).X-point.X),math.abs(slider.Fill.AbsoluteSize.X-width*percent/100-8))
end
mouse:SendMouseButton(point,button,false,0)
local hz=math.round(240/(os.clock()-start))
table.sort(samples)
local result={hz=hz,maxError=maxError,p95=samples[228],max=samples[240]}
task.wait(.25)
local checkbox=assert(a:FindFirstChild("checkbox",true))
local switch=assert(a:FindFirstChild("switch",true))
result.checkbox=click(checkbox.Parent,function() return checkbox:FindFirstChild("Check") end)
result.switch=click(switch.Parent,function() return switch.Thumb.Position.X.Offset>1 end)
local tabs=b.tabs
local list=tabs["tabs-list"]
result.tabs=click(list.Tab2,function() return tabs["tabs-content"].p.Text=="Tab 2 content" end)
task.wait(.25)
assert(math.abs(list.Tab2.AbsolutePosition.X-list["tab-indicator"].AbsolutePosition.X)<1,"tab indicator")
local before=b.Notify.AbsolutePosition.Y
result.accordion=click(b.Accordion.Item3.Trigger,function() return b.Accordion.Item3.Panel.AbsoluteSize.Y==0 end)
task.wait(.25)
assert(math.abs(b.Notify.AbsolutePosition.Y-before+36)<1,"accordion reflow")
local stack
result.toast=click(b.Notify,function()
    local portal=game.Players.LocalPlayer.PlayerGui:FindFirstChild("CossToasts")
    stack=portal and portal:FindFirstChild("Stack",true)
    local newest=stack and stack:FindFirstChild("Toast1")
    return newest and newest.GroupTransparency<1
end)
for i=2,4 do
    click(b.Notify,function() return stack:FindFirstChild("Toast"..i) end)
end
task.wait(.6)
assert(not stack:FindFirstChild("Toast1") and #stack:GetChildren()==3,"toast limit")
assert(stack.Toast4.GroupTransparency==0,"toast enter")
assert(stack.Toast2.AbsolutePosition.Y<stack.Toast3.AbsolutePosition.Y and stack.Toast3.AbsolutePosition.Y<stack.Toast4.AbsolutePosition.Y,"stack order")
mouse:SendMousePosition(center(stack.Toast4))
task.wait(.65)
assert(stack.Toast4.AbsolutePosition.Y-stack.Toast3.AbsolutePosition.Y>=79,"stack did not expand")
local p=center(stack.Toast3)
press(p)
for i=1,6 do
    mouse:SendMousePosition(p+Vector2.new(12*i,0))
    task.wait(.03)
end
local moved=center(stack.Toast3).X-p.X
mouse:SendMouseButton(p+Vector2.new(72,0),button,false,0)
assert(moved>40,"swipe moved "..moved)
task.wait(.6)
assert(not stack:FindFirstChild("Toast3") and stack:FindFirstChild("Toast2") and stack:FindFirstChild("Toast4"),"independent dismiss")
result.theme=click(b.Theme,function() return gallery.BackgroundColor3.R>.8 end)
task.wait(5.8)
assert(not stack.Parent,"toast exit")
assert(maxError<1.6,"held pointer error "..maxError)
return result
