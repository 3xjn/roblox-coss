--!optimize 2
-- Run in a fresh native gallery Studio client.
local r=game.ReplicatedStorage
local vendor=r.rbxts_include.node_modules["@rbxts"].ReactLua
local e=require(vendor.React).createElement
local provider=require(r.Coss.shared).Provider
local player=game.Players.LocalPlayer
local Card=require(player.PlayerScripts.Notifications).Card
local gui=Instance.new("ScreenGui")
gui.Name="InlineCheck"
gui.DisplayOrder=20
gui.ScreenInsets=Enum.ScreenInsets.None
gui.Parent=player.PlayerGui
local root=require(vendor.ReactRoblox).createRoot(gui)
local mouse=game:GetService("UserInputService"):CreateVirtualInput()
local button=Enum.UserInputType.MouseButton1
local inset=game:GetService("GuiService"):GetGuiInset()
local function click(node)
    local p=node.AbsolutePosition+node.AbsoluteSize/2+inset
    mouse:SendMousePosition(p)
    task.wait(.08)
    mouse:SendMouseButton(p,button,true,0)
    task.wait(.05)
    mouse:SendMouseButton(p,button,false,0)
    task.wait(.08)
end
local function check()
    for _,width in {420,320,420} do
        local wide=width==420
        root:render(e("Frame",{Size=UDim2.fromOffset(width,320),Position=UDim2.fromScale(.5,.5),
            AnchorPoint=Vector2.new(.5,.5),BackgroundTransparency=1},{
            Demo=e(provider,{viewport=if wide then 640 else 639},{Card=e(Card)})}))
        task.wait(.2)
        local host=gui.Frame
        local save=host:FindFirstChild("Save",true)
        local all=host:FindFirstChild("All",true)
        local mentions=host:FindFirstChild("Mentions",true)
        local digest=host:FindFirstChild("Digest",true)
        local inner=width-(if wide then 50 else 42)
        assert(save.AbsoluteSize==Vector2.new(inner,44),"sm padding or border")
        assert(math.abs(all.AbsoluteSize.X-(inner-16)/3)<1,"flex-1")
        assert(math.abs(mentions.AbsolutePosition.X-all.AbsolutePosition.X-all.AbsoluteSize.X-4)<1,"gap")
        for _,node in host:GetDescendants() do
            if node:IsA("TextButton") or node:IsA("TextLabel") then assert(node.TextFits,node.Text) end
        end
        local base=save.BackgroundColor3
        click(save)
        assert(save.Text=="Saved" and save.BackgroundColor3~=base,"hover and click")
        click(all)
        assert(save.Text=="Save changes" and all.BackgroundColor3.G>all.BackgroundColor3.R+.1,"selection")
        click(mentions)
        click(save)
        local track=digest.BackgroundColor3
        click(digest)
        assert(save.Text=="Save changes" and digest.BackgroundColor3~=track,"toggle")
        click(digest)
    end
end
local ok,why=pcall(check)
root:unmount()
-- Let the concurrent root finish its cleanup before stud removes the probe.
game:GetService("RunService").Heartbeat:Wait()
game:GetService("RunService").Heartbeat:Wait()
gui:Destroy()
assert(ok,tostring(why))
return {layouts=3,clicks=18}
