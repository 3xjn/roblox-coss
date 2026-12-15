#[path = "drawer.rs"]
mod drawer;
use super::{layout, style};
use serde_json::{json, Value};
use std::fmt::Write;

// Compile browser presentation into theme descriptors and static React JSX.
// Tree order must match in each theme. Layout direction can vary by breakpoint.
struct Template<'a> {
    styles: &'a mut String,
    id: usize,
    jsx: String,
    breaks: Vec<String>,
    child: String,
}
impl Template<'_> {
    fn emit_style(&mut self, src: &Value, order: usize, stretch: bool) -> usize {
        let id = self.id;
        self.id += 1;
        let mut s = src.clone();
        let sides = s["sides"].as_array().unwrap().clone();
        let edge = if sides.iter().filter(|v| **v != 0).count() == 1 {
            sides.iter().position(|v| *v != 0)
        } else {
            None
        };
        assert!(
            edge.is_some() || sides.iter().all(|v| v == &sides[0]),
            "unsupported border {sides:?}"
        );
        if let Some(i) = edge {
            let key = ["y", "pr", "pb", "x"][i];
            s[key] = json!(s[key].as_f64().unwrap() + sides[i].as_f64().unwrap());
            s["stroke"] = s["edge"][i].clone();
            s["border"] = json!(0);
        }
        s["row"] = json!(
            s["display"] == "flex"
                && matches!(s["direction"].as_str(), Some("row" | "row-reverse"))
        );
        s["grow"] = json!(false);
        s["flex"] = json!(s["display"] == "flex");
        style(self.styles, &s, "registry", "utilities");
        write!(self.styles, "textShift:{},", super::text_shift(&s)).unwrap();
        layout(self.styles, &s);
        if let Some(i) = edge {
            let (right, bottom) = (i == 1, i == 2);
            let thickness = sides[i].as_f64().unwrap();
            let size = if i % 2 == 0 {
                format!("1,0,0,{thickness}")
            } else {
                format!("0,{thickness},1,0")
            };
            write!(
                self.styles,
                "edge:{{position:UDim2.fromScale({},{}),size:new UDim2({size})}},",
                right as u8, bottom as u8
            )
            .unwrap();
        } else {
            self.styles.push_str("edge:undefined,");
        }
        write!(
            self.styles,
            "peek:{},peekOpacity:{},scrollFade:{},startX:{},anchorX:{},gutter:{},fillHeight:{},",
            s["snap"]["peek"].as_f64().unwrap_or(0.),
            s["snap"]["opacity"].as_f64().unwrap_or(0.),
            s["scrollFade"].as_f64().unwrap_or(0.),
            s["enter"]["dx"].as_f64().unwrap_or(0.),
            s["anchorX"].as_f64().unwrap_or(0.5),
            s["gutter"].as_f64().unwrap_or(0.),
            s["fillHeight"] == true
        )
        .unwrap();
        if let Some(slide) = s["enter"].get("slide") {
            write!(
                self.styles,
                "slide:{slide} as number[],corners:{} as number[],",
                s["corners"]
            )
            .unwrap();
        } else {
            self.styles.push_str("slide:undefined,corners:undefined,");
        }
        if let Some(h) = s.get("handle") {
            write!(
                self.styles,
                "handle:{{size:UDim2.fromOffset({},{}),color:{},fade:{},radius:new UDim(0,{})}},",
                h["width"],
                h["height"],
                super::color(&h["bg"]),
                super::alpha(&h["bg"]),
                h["radius"]
            )
            .unwrap();
        } else {
            self.styles.push_str("handle:undefined,");
        }
        if let Some(rows) = s.get("breaks") {
            let key = rows.to_string();
            let index = self
                .breaks
                .iter()
                .position(|r| r == &key)
                .unwrap_or_else(|| {
                    let next = self.breaks.len();
                    self.breaks.push(key);
                    next
                });
            write!(self.styles, "breaks:wrap{index},").unwrap();
        } else {
            self.styles.push_str("breaks:undefined,");
        }
        if let Some(inline) = s.get("inline") {
            writeln!(self.styles, "inline:{{position: UDim2.fromOffset({},{}),hover: UDim2.fromOffset({},{}), runs:{} as number[][]}},",
                inline["x"],inline["y"],inline["hx"],inline["hy"],inline["runs"]).unwrap();
        } else {
            self.styles.push_str("inline:undefined,");
        }
        if let Some(offset) = s.get("closeOffset") {
            write!(
                self.styles,
                "floating: new UDim2(1,-{},0,{}),",
                offset[0], offset[1]
            )
            .unwrap();
        } else {
            self.styles.push_str("floating:undefined,");
        }
        if let Some(stack) = s.get("stack") {
            write!(self.styles, "stack:{stack} as number[][],").unwrap();
        } else {
            self.styles.push_str("stack:undefined,");
        }
        let enter = &s["enter"];
        writeln!(self.styles,"order:{order},stretch:{stretch},maxWidth:{},bottomRadius:new UDim(0,{}),anchor:{},startScale:{},startY:{} }},",
 s["maxWidth"],
 s["bottomRadius"],s["anchor"].as_f64().unwrap_or(0.),
 enter["scale"].as_f64().unwrap_or(1.),enter["dy"].as_f64().unwrap_or(0.)).unwrap();
        id
    }
    // Literal-size controls have no runtime constraints on their content.
    // Lower flex gaps, negative margins and anonymous text boxes into
    // parent-relative offsets for each breakpoint and hover state.
    fn inline_children(&mut self, parent: &Value, hot: &Value, out: &mut String) {
        let children = parent["children"].as_array().unwrap();
        let hovered = hot["children"].as_array().unwrap();
        assert_eq!(children.len(), hovered.len(), "hover changed structure");
        for (i, (n, h)) in children.iter().zip(hovered).enumerate() {
            assert_eq!(n["tag"], h["tag"]);
            let relative = |node: &Value, p: &Value, axis: usize| {
                (node["bounds"][axis].as_f64().unwrap() - p["bounds"][axis].as_f64().unwrap())
                    .round()
            };
            let mut s = n["style"].clone();
            if n["menuText"] == true {
                s["textAlign"] = json!("left");
                s["text"][3] = json!((s["text"][3].as_f64().unwrap()*parent["style"]["opacity"].as_f64().unwrap()).round());
            }
            s["inline"] = json!({
              "x":relative(n,parent,0),"y":relative(n,parent,1),
              "hx":relative(h,hot,0),"hy":relative(h,hot,1),
              "runs":n.get("runs").cloned().unwrap_or(json!([]))
            });
            let mut props = "";
            if n["inlineEnd"] == true {
                props = " right";
                for key in ["x","hx"] {
                    s["inline"][key]=json!(s["inline"][key].as_f64().unwrap()-parent["bounds"][2].as_f64().unwrap());
                }
            } else if n["menuText"] == true {
                props = " fluid";
                s["width"]=json!(parent["bounds"][2].as_f64().unwrap()-s["width"].as_f64().unwrap());
            }
            let id = self.emit_style(&s, i, false);
            writeln!(
                out,
                "<Inline{props} key=\"{i}\" name={{{}}} s={{p[{id}]}} text={{{}}}>",
                n["slot"], n["text"]
            )
            .unwrap();
            self.inline_children(n, h, out);
            out.push_str("</Inline>\n");
        }
    }
    fn node(&mut self, n: &Value, order: usize, stretch: bool) {
        if n["drawerMenu"] == true {return self.drawer_menu(n, order);}
        let slot = n["slot"].as_str().unwrap();
        let st = &n["style"];
        let id = self.emit_style(st, order, stretch);
        let text = &n["text"];
        let children = n["children"].as_array().unwrap();
        match n["tag"].as_str().unwrap() {
            "div" if children.is_empty() && st["display"] == "block" => {
                writeln!(self.jsx, "<Block name={slot:?} s={{p[{id}]}}/>").unwrap();
            }
            "div" | "nav" | "ul" => {
                assert!(
                    st["display"] == "flex"
                        || (matches!(slot, "sheet-panel" | "drawer-panel" | "dialog-panel" | "ul")
                            && st["display"] == "block"),
                    "unhandled {slot}"
                );
                let reverse = st["direction"].as_str().unwrap().ends_with("-reverse");
                let stretch = st["display"] == "block"
                    || st["direction"].as_str().unwrap().starts_with("column")
                        && matches!(st["align"].as_str(), Some("normal" | "stretch"));
                writeln!(self.jsx, "<Panel name={:?} s={{p[{id}]}}>", slot).unwrap();
                for (i, ch) in children.iter().enumerate() {
                    self.node(
                        ch,
                        if reverse { children.len() - 1 - i } else { i },
                        stretch,
                    )
                }
                self.jsx.push_str("</Panel>\n");
            }
            "span" | "svg" if text == "" => {
                let runs = if n["runs"].is_null() {
                    json!([])
                } else {
                    n["runs"].clone()
                };
                writeln!(
                    self.jsx,
                    "<Graphic name={slot:?} s={{p[{id}]}} runs={{{runs}}}/>"
                )
                .unwrap();
            }
            "p" | "li" if st.get("breaks").is_some() => {
                writeln!(
                    self.jsx,
                    "<Paragraph name={slot:?} s={{p[{id}]}} text={{{text}}}/>"
                )
                .unwrap();
            }
            "h2" | "h4" | "p" | "span" => {
                let field = if slot.ends_with("-title") {
                    "title"
                } else if slot.ends_with("-description") {
                    "description"
                } else {
                    writeln!(
                        self.jsx,
                        "<Label name={slot:?} s={{p[{id}]}} text={{{text}}}/>"
                    )
                    .unwrap();
                    return;
                };
                writeln!(
                    self.jsx,
                    "<Label name={:?} s={{p[{id}]}} text={{options?.{field} ?? {text}}}/>",
                    slot
                )
                .unwrap();
            }
            "button" if n["nextLevel"].is_number() => {
                let hot = self.emit_style(&n["hot"], order, stretch);
                writeln!(self.jsx, "<{} base={{{id}}} hot={{{hot}}}/>", self.child).unwrap();
            }
            "button" | "a" => {
                assert!(
                    (slot.ends_with("-close") || n["submit"] == true || n["passive"] == true || n["finish"] == true)
                        && children.is_empty(),
                    "unsupported action {slot}"
                );
                let hot = self.emit_style(&n["hot"], order, stretch);
                if n["finish"] == true {
                    writeln!(self.jsx,"<Action name={slot:?} s={{p[{id}]}} hover={{p[{hot}]}} text={{{text}}} dismiss={{finish}}/>").unwrap();
                    return;
                }
                if n["submit"] == true || n["passive"] == true {
                    writeln!(self.jsx,"<Action name={slot:?} s={{p[{id}]}} hover={{p[{hot}]}} text={{{text}}} dismiss={{()=>{{}}}}/>").unwrap();
                    return;
                }
                let action = if n["primary"] == true { " primary" } else { "" };
                writeln!(self.jsx,"<Action name={:?} s={{p[{id}]}} hover={{p[{hot}]}} text={{{text}}} dismiss={{dismiss}} options={{options}}{action}/>",slot).unwrap();
            }
            other => panic!("unhandled tag {other} in {slot}"),
        }
    }
}
// Both generators need the same component name for a form in a portal.
pub(super) fn form_panel<'a>(
    id: &str,
    index: usize,
    example: &'a Value,
) -> Option<(String, &'a Value)> {
    let form = example["viewport"]["children"][0]["children"]
        .as_array()?
        .iter()
        .find(|n| n["tag"] == "form")?;
    if form["slot"] == "composer" {
        return None;
    }
    let (family, num) = id.rsplit_once('-').unwrap();
    let kind = match family {
        "p-sheet" => "Sheet",
        "p-drawer" => "Drawer",
        "p-dialog" => "Dialog",
        _ => panic!("Unsupported form popup {id}"),
    };
    let suffix = if index == 0 {
        String::new()
    } else {
        format!("Branch{index}")
    };
    Some((format!("{kind}Panel{num}{suffix}"), form))
}

pub fn compile(examples: &Value, styles: &mut String) -> String {
    styles.push_str("particles:[\n");
    let mut t=Template{styles,id:0,child:String::new(),breaks:vec![],jsx:String::from("import React from '@rbxts/react';\nimport {Context,MobileOverlay} from '../shared';\nimport {ComposerDraft} from '../ComposerMenu';\nimport {Modal,Action,Label,Panel,Options,Graphic,Preview,Control,Inline,TriggerList,ScrollPanel,GrowingPanel,Paragraph,Block} from '../Compiled';\n")};
    let mut rows = String::new();
    for (name, example) in examples.as_object().expect("missing reference theme") {
        if let Some(node) = example.get("control") {
            let base = t.emit_style(&node["style"], 0, false);
            let hover = example
                .get("hover")
                .map_or(base, |n| t.emit_style(&n["style"], 0, false));
            let press = example
                .get("press")
                .map_or(hover, |n| t.emit_style(&n["style"], 0, false));
            writeln!(rows,"[{name:?},<Control name={name:?} s={{p[{base}]}} hover={{p[{hover}]}} press={{p[{press}]}} text={{{}}} button={{{}}} disabled={{{}}}>",node["text"],node["tag"]=="button",node["disabled"]).unwrap();
            t.inline_children(node, example.get("hover").unwrap_or(node), &mut rows);
            rows.push_str("</Control>],\n");
            continue;
        }
        if example.get("popover").is_some() {
            // Popovers share their editor states with the fields sheet.
            continue;
        }
        let component = name
            .split('-')
            .map(|s| s[..1].to_uppercase() + &s[1..])
            .collect::<String>();
        let mut branches = vec![example];
        if let Some(group) = example.get("group") {
            let layout = t.emit_style(&group["style"], 0, true);
            branches = example["branches"].as_array().unwrap().iter().collect();
            assert_eq!(branches.len(), group["children"].as_array().unwrap().len());
            writeln!(t.jsx,"export function {component}(){{const p=React.useContext(Context).particles;return <TriggerList s={{p[{layout}]}}>").unwrap();
            for i in 0..branches.len() {
                writeln!(t.jsx, "<{component}Branch{i}/>").unwrap();
            }
            t.jsx.push_str("</TriggerList>;}\n");
        }
        let drawer_menu=example["drawerMenu"]==true;
        if drawer_menu {
            t.jsx.push_str("import {Drawer13} from './joined';\nimport {DrawerMenu,DrawerRow} from '../DrawerContent';\n");
            writeln!(t.jsx,"export function {component}(){{return React.useContext(MobileOverlay)?<{component}Branch0/>:<Drawer13/>;}}").unwrap();
        }
        let nested = example["nested"] == true;
        if nested || example["responsive"] == true {
            branches = example["branches"].as_array().unwrap().iter().collect();
            if !nested {
                assert_eq!(branches.len(), 2);
                writeln!(t.jsx,"export function {component}(){{return React.useContext(MobileOverlay)?<{component}Branch1/>:<{component}Branch0/>;}}").unwrap();
            }
        }
        for (index, example) in branches.iter().enumerate() {
            t.child = format!("{component}Branch{}", index + 1);
            let trigger = &example["trigger"];
            let viewport = &example["viewport"];
            let popup = &viewport["children"][0];
            let base = t.emit_style(&trigger["style"], index, false);
            let hot = t.emit_style(&trigger["hot"], 0, false);
            let function = if branches.len() > 1 && !(nested && index == 0 && !drawer_menu) {
                format!("{component}Branch{index}")
            } else {
                component.clone()
            };
            if let Some(card) = example.get("card") {
                let surface = t.emit_style(&card["style"], 0, false);
                writeln!(t.jsx,"export function {function}(){{\nconst p=React.useContext(Context).particles;\nreturn <Preview name={name:?} s={{p[{base}]}} hover={{p[{hot}]}} label={{{}}} popup={{p[{surface}]}}>",trigger["text"]).unwrap();
                for (i, ch) in card["children"].as_array().unwrap().iter().enumerate() {
                    t.node(ch, i, true);
                }
                t.jsx.push_str("</Preview>;\n}\n");
                continue;
            }
            let bg = t.emit_style(&example["backdrop"]["style"], 0, false);
            let grid = t.emit_style(&viewport["style"], 0, false);
            let surface = t.emit_style(&popup["style"], 0, false);
            let mut extras = String::new();
            if popup["style"].get("stack").is_some() {
                write!(extras, " stack={{p[{surface}].stack}}").unwrap();
            }
            let mut back_prop = "";
            let mut finish_prop = "";
            let mut trigger_prop="";
            if let Some(tree)=trigger.get("swipe"){
                t.jsx.push_str("import {SwipeArea} from '../DrawerContent';\n");
                t.swipe_area(tree,&mut extras);
            } else if drawer_menu {
                if index==0{
                    write!(extras," trigger={{open=><Action name=\"Menu\" text=\"\" s={{p[base]}} hover={{p[hot]}} dismiss={{open}}>").unwrap();
                    t.inline_children(trigger,trigger,&mut extras);
                    extras.push_str("</Action>}");
                }else{
                    trigger_prop=",trigger";
                    extras.push_str(" trigger={trigger}");
                }
            }
            if popup["menuTrigger"] == true {
                t.jsx.push_str("import {Dialog2} from './joined';\n");
                extras.push_str(" trigger={open=><Dialog2 onSelect={open}/>}");
            }
            if popup["confirmDraft"] == true {
                write!(extras," confirmDraft={{back=><{} onBack={{back}}/>}}", t.child).unwrap();
                finish_prop = ",finish";
            }
            if popup["confirmation"] == true {
                extras.push_str(" onBack={onBack}");
                back_prop = ",onBack";
                finish_prop = ",finish";
            }
            let panel = form_panel(name, index, example);
            let embedded = popup["children"]
                .as_array()
                .unwrap()
                .iter()
                .any(|c| c.get("composerPlan").is_some());
            let wrapper = if embedded { "<ComposerDraft>" } else { "" };
            if embedded {
                writeln!(t.jsx, "import {{{component}Editor}} from './fields';").unwrap();
            }
            if let Some((panel, _)) = &panel {
                writeln!(t.jsx, "import {{{panel}}} from './fields';").unwrap();
            }
            if let Some(close) = popup["children"]
                .as_array()
                .unwrap()
                .iter()
                .find(|c| c["style"]["closeOffset"].is_array())
            {
                assert!(close["submit"] != true);
                let btn = t.emit_style(&close["style"], 0, false);
                let hover = t.emit_style(&close["hot"], 0, false);
                write!(extras," dismissOutside floating={{dismiss=><Action name=\"Close\" text=\"\" s={{p[{btn}]}} hover={{p[{hover}]}} dismiss={{dismiss}}>").unwrap();
                t.inline_children(close, close, &mut extras);
                extras.push_str("</Action>}");
            } else if !name.starts_with("p-alert-dialog-") && popup["confirmation"] != true {
                extras.push_str(" dismissOutside");
            }
            if let Some(bar) = popup["children"]
                .as_array()
                .unwrap()
                .iter()
                .find(|n| n["slot"] == "drawer-bar")
            {
                let rule = t.emit_style(&bar["style"], 0, false);
                write!(extras, " handle={{p[{rule}]}}").unwrap();
            }
            writeln!(t.jsx,"export function {function}({{options,base={base},hot={hot}{back_prop}{trigger_prop}}}:{{options?:Options;base?:number;hot?:number;onBack?:()=>void;trigger?:(open:()=>void)=>React.ReactNode}}){{\nconst p=React.useContext(Context).particles;\nreturn {wrapper}<Modal{extras} name={name:?} s={{p[base]}} hover={{p[hot]}} label={{{}}} override={{options?.label}} backdrop={{p[{bg}]}} viewport={{p[{grid}]}} popup={{p[{surface}]}} render={{(dismiss{finish_prop})=><>",trigger["text"]).unwrap();
            for (i, ch) in popup["children"].as_array().unwrap().iter().enumerate() {
                // The composer's offscreen live region is outside CSS flow.
                if embedded && ch["tag"] == "span" && ch["text"] == "" && ch["children"] == json!([]) {
                    continue;
                }
                if ch["slot"] == "drawer-bar" {
                    continue;
                }
                if ch.get("composerPlan").is_some() {
                    writeln!(t.jsx, "<{component}Editor order={{{i}}}/>").unwrap();
                } else if ch["tag"] == "form" {
                    let (panel, form) = panel.as_ref().unwrap();
                    if form["views"][0]["flow"]["stretch"] == true {
                        let panel_style = t.emit_style(&form["views"][0]["style"], 0, true);
                        writeln!(t.jsx, "<GrowingPanel panel={{p[{panel_style}]}} popup={{p[{surface}]}} viewport={{p[{grid}]}} order={{{i}}}><{panel} order={{0}}/></GrowingPanel>").unwrap();
                    } else if popup["style"]["fillHeight"] == true {
                        writeln!(
                            t.jsx,
                            "<ScrollPanel popup={{p[{surface}]}} order={{{i}}}><{panel} order={{0}}/></ScrollPanel>"
                        )
                        .unwrap();
                    } else {
                        writeln!(t.jsx, "<{panel} order={{{i}}}/>").unwrap();
                    }
                    t.node(&ch["children"][1], i + 1, true);
                } else if ch["children"][0]["slot"] == "scroll-area-viewport" {
                    let body = &ch["children"][0]["children"][0]["children"][0];
                    assert!(matches!(
                        body["slot"].as_str(),
                        Some("sheet-panel" | "drawer-panel" | "dialog-panel")
                    ));
                    if popup["style"]["fillHeight"] == true {
                        writeln!(t.jsx, "<ScrollPanel popup={{p[{surface}]}} order={{{i}}}>")
                            .unwrap();
                        t.node(body, 0, true);
                        t.jsx.push_str("</ScrollPanel>");
                    } else {
                        t.node(body, i, true);
                    }
                } else if ch["style"].get("closeOffset").is_none() {
                    t.node(ch, i, true);
                }
            }
            t.jsx.push_str("</>} />");
            if embedded { t.jsx.push_str("</ComposerDraft>"); }
            t.jsx.push_str(";\n}\n");
        }
    }
    writeln!(t.jsx,"export function registryExamples(p: React.ContextType<typeof Context>['particles']): [string,React.ReactElement][] {{return [\n{rows}];}}").unwrap();
    for (i, rows) in t.breaks.iter().enumerate() {
        t.styles
            .insert_str(0, &format!("const wrap{i}:number[][]={rows};\n"));
    }
    t.styles.push_str("],\n");
    t.jsx
}
