--!optimize 2
-- The build injects the independent Chromium sample table after this line.
local r=game.ReplicatedStorage
local vendor=r.rbxts_include.node_modules["@rbxts"].ReactLua
local React=require(vendor.React)
local Coss=require(r.Coss)
local e=React.createElement
local gui=Instance.new("ScreenGui")
gui.Parent=game.Players.LocalPlayer.PlayerGui
local root=require(vendor.ReactRoblox).createRoot(gui)
local errors,checks={},0
local function compare(key,actual,expected,tolerance)
    checks+=1
    if math.abs(actual-expected)>tolerance then
        table.insert(errors,key.." got "..actual.." expected "..expected)
    end
end
local function verify()
    for _,mode in {"darkwide","lightwide","lightcompact","darkcompact","darkwide"} do
        local wide=mode:find("wide")~=nil
        local s=browser[mode]
        root:render(e(Coss.Provider,{dark=mode:find("dark")~=nil,viewport=if wide then 640 else 639},{
            Host=e("Frame",{Size=UDim2.fromOffset(512,600)},{
                checkbox=e(Coss.Checkbox),switch=e(Coss.Switch),slider=e(Coss.Slider,{defaultValue=50}),
                checked=e(Coss.Switch,{checked=true}),inputControl=e(Coss.Input),textareaControl=e(Coss.Textarea),
                badge=e(Coss.Badge,{text="Badge"}),button=e(Coss.Button,{text="Save"}),
                tabs=e(Coss.Tabs,{items={{value="a",label="Tab 1",content="Content"},{value="b",label="Tab 2",content="Other"}}}),
                separator=e(Coss.Separator),progressTrack=e(Coss.Progress,{value=50}),
                toast=e(Coss.Toast,{open=true,title="Saved",description="Changes saved.",timeout=0}),
            }),
        }))
        task.wait(.6)
        local h=gui.Host
        local nodes={checkbox=h.checkbox,switch=h.switch,checked=h.checked,switchThumb=h.switch.Thumb,
            sliderThumb=h.slider.Thumb,rail=h.slider.Rail,sliderIndicator=h.slider.Fill,
            inputControl=h.inputControl,textareaControl=h.textareaControl,separator=h.separator,progressTrack=h.progressTrack,
            badge=h.badge,button=h.button,tabsList=h.tabs.List,toast=h.toast}
        for name,node in nodes do
            local ref=s[name]
            local key=mode.."."..name
            compare(key..".height",node.AbsoluteSize.Y,ref.height,.1)
            compare(key..".width",node.AbsoluteSize.X,ref.width,1)
            compare(key..".alpha",1-node.BackgroundTransparency,ref.bg[4]/255,.001)
            if ref.bg[4]>0 then
                for index,channel in {"R","G","B"} do
                    compare(key..channel,node.BackgroundColor3[channel]*255,ref.bg[index],.1)
                end
            end
        end
        compare("thumb center",h.slider.Thumb.AbsolutePosition.X+h.slider.Thumb.AbsoluteSize.X/2-h.slider.AbsolutePosition.X,256,.1)
        compare("switch travel",h.checked.Thumb.AbsolutePosition.X-h.checked.AbsolutePosition.X,s.switch.width-s.switchThumb.width-s.switch.x,.1)
    end
end
local ok,err=pcall(verify)
root:unmount()
-- Let the concurrent root finish its cleanup before stud removes the probe.
game:GetService("RunService").Heartbeat:Wait()
game:GetService("RunService").Heartbeat:Wait()
gui:Destroy()
assert(ok,tostring(err))
assert(#errors==0,table.concat(errors,"\n"))
return {checks=checks,errors=errors}
