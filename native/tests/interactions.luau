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
local slider=a.Slider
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
result.checkbox=click(a.Checkbox,function() return a.Checkbox:FindFirstChild("Check") end)
result.switch=click(a.Switch,function() return a.Switch.Thumb.Position.X.Offset>1 end)
local tabs=b.Tabs
result.tabs=click(tabs.List.Buttons.two,function() return tabs.Content.Text=="Tab 2 content" end)
task.wait(.25)
assert(math.abs(tabs.List.Buttons.two.AbsolutePosition.X-tabs.List.Indicator.AbsolutePosition.X)<1,"tab indicator")
local before=b.Notify.AbsolutePosition.Y
result.accordion=click(b.Accordion.license.Trigger,function() return b.Accordion.license.Panel.AbsoluteSize.Y>0 end)
task.wait(.25)
assert(math.abs(b.Notify.AbsolutePosition.Y-before-36)<1,"accordion reflow")
result.toast=click(b.Notify,function() return gallery.Toast.GroupTransparency<1 end)
task.wait(.6)
assert(gallery.Toast.GroupTransparency==0,"toast enter")
result.theme=click(b.Theme,function() return gallery.BackgroundColor3.R>.8 end)
task.wait(5)
assert(gallery.Toast.GroupTransparency==1,"toast exit")
assert(maxError<1.6,"held pointer error "..maxError)
return result
