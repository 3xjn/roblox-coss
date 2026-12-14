--!optimize 2
-- REFERENCE
local r=game.ReplicatedStorage
local vendor=r.rbxts_include.node_modules["@rbxts"].ReactLua
local React=require(vendor.React)
local Coss=require(r.Coss)
local examples=require(r.Coss.generated.selections).tabExamples
local e=React.createElement
local gui=Instance.new("ScreenGui")
gui.DisplayOrder=30
gui.ZIndexBehavior=Enum.ZIndexBehavior.Sibling
gui.Parent=game.Players.LocalPlayer.PlayerGui
local root=require(vendor.ReactRoblox).createRoot(gui)
local mouse=game:GetService("UserInputService"):CreateVirtualInput()
local inset=game:GetService("GuiService"):GetGuiInset()
local frame=game:GetService("RunService").PreRender
local checks,clicks=0,0
local errors,times={},{}
local function check(condition,label)
    checks+=1
    if not condition and #errors<12 then table.insert(errors,label) end
end
local function position(node)
    return node.AbsolutePosition+node.AbsoluteSize/2+inset
end
local function click(node,ready)
    local p=position(node)
    mouse:SendMousePosition(p)
    frame:Wait()
    mouse:SendMouseButton(p,Enum.UserInputType.MouseButton1,true,0)
    frame:Wait()
    local start=os.clock()
    mouse:SendMouseButton(p,Enum.UserInputType.MouseButton1,false,0)
    repeat frame:Wait() until ready() or os.clock()-start>.45
    table.insert(times,1000*(os.clock()-start))
    clicks+=1
    mouse:SendMousePosition(Vector2.new(90,80))
end
local function key(k)
    mouse:SendKey(true,k,false)
    frame:Wait()
    mouse:SendKey(false,k,false)
    task.wait(.065)
end
local function run()
    for _,mode in {"darkwide","lightwide","darkcompact","lightcompact"} do
        local width=if mode:find("wide") then 1024 else 390
        local hosts={}
        for _,pair in examples do
            hosts[pair[1]]=e("Frame",{Position=UDim2.fromOffset(110,110),Size=UDim2.fromOffset(width,180),Visible=false},{[mode]=e(pair[2])})
        end
        root:render(e(Coss.Provider,{dark=mode:find("dark")~=nil,viewport=width},hosts))
        task.wait(.45)
        for _,pair in examples do
            local name=pair[1]
            local fixture=cases[mode][name]
            local host=gui[name]
            host.Visible=true
            frame:Wait()
            local strip=host:FindFirstChild("tabs-list",true)
            local panel=host:FindFirstChild("tabs-content",true).p
            local function rect(node,ref,label)
                local p=node.AbsolutePosition-host.AbsolutePosition
                local size=node.AbsoluteSize
                local prefix=mode.."."..name.."."..label
                check(math.abs(p.X-ref[1])<=1.1 and math.abs(p.Y-ref[2])<=1.1,prefix.." position "..tostring(p).." vs "..ref[1]..","..ref[2])
                check(math.abs(size.X-ref[3])<=1 and math.abs(size.Y-ref[4])<=1,prefix.." size "..tostring(size))
            end
            for j,ref in fixture.states do
                local tab=strip["Tab"..j]
                if j>1 then
                    click(tab,function() return panel.Text==ref.panel end)
                    task.wait(.23)
                end
                check(panel.Text==ref.panel,name.." panel "..j.." "..panel.Text)
                rect(host.tabs,ref.root,"root")
                rect(strip,ref.list,"list")
                rect(strip["tab-indicator"],ref.indicator,"indicator"..j)
                for k,b in ref.buttons do rect(strip["Tab"..k],b,"tab"..k) end
            end
            if mode=="darkwide" then
                key(if fixture.vertical then Enum.KeyCode.Up else Enum.KeyCode.Left)
                check(panel.Text==fixture.states[3].panel,name.." changed on focus")
                key(Enum.KeyCode.Return)
                check(panel.Text==fixture.states[2].panel,name.." keyboard activation "..panel.Text)
                if name=="p-tabs-13" then
                    mouse:SendMousePosition(position(strip.Tab1))
                    task.wait(.7)
                    local hint=game.Players.LocalPlayer.PlayerGui.CossTooltip.Surface
                    check(hint.Visible and hint.Text=="Overview","tooltip")
                    mouse:SendMousePosition(Vector2.new(90,80))
                end
            end
            host.Visible=false
        end
    end
end
local ok,err=pcall(run)
root:unmount()
frame:Wait()
frame:Wait()
gui:Destroy()
assert(ok,tostring(err))
assert(#errors==0,table.concat(errors,"\n"))
table.sort(times)
return {checks=checks,clicks=clicks,p95ms=times[math.ceil(#times*.95)],maxms=times[#times]}
