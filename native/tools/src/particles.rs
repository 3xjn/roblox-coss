use super::{layout, style};
use serde_json::{json, Value};
use std::fmt::Write;

// Compile browser presentation into theme descriptors and static React JSX.
// Tree order must match in each theme. Layout direction can vary by breakpoint.
struct Template<'a> {
    styles: &'a mut String,
    id: usize,
    jsx: String,
}
impl Template<'_> {
    fn emit_style(&mut self, src: &Value, order: usize, stretch: bool) -> usize {
        let id = self.id;
        self.id += 1;
        let mut s = src.clone();
        let sides = s["sides"].as_array().unwrap().clone();
        let top_only = sides[0] != 0 && sides[1..].iter().all(|v| v == 0);
        assert!(
            top_only || sides.iter().all(|v| v == &sides[0]),
            "unsupported border {sides:?}"
        );
        if top_only {
            s["y"] = json!(s["y"].as_f64().unwrap() + s["border"].as_f64().unwrap());
            s["border"] = json!(0);
        }
        s["row"] = json!(matches!(
            s["direction"].as_str(),
            Some("row" | "row-reverse")
        ));
        s["grow"] = json!(false);
        s["flex"] = json!(s["display"] == "flex");
        style(self.styles, &s, "registry", "utilities");
        layout(self.styles, &s);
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
        let enter = &s["enter"];
        writeln!(self.styles,"order:{order},stretch:{stretch},maxWidth:{},topRule:{},bottomRadius:new UDim(0,{}),anchor:{},startScale:{},startY:{} }},",
 s["maxWidth"],if top_only{src["border"].as_f64().unwrap()}else{0.},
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
            s["inline"] = json!({
              "x":relative(n,parent,0),"y":relative(n,parent,1),
              "hx":relative(h,hot,0),"hy":relative(h,hot,1),
              "runs":n.get("runs").cloned().unwrap_or(json!([]))
            });
            let id = self.emit_style(&s, i, false);
            writeln!(
                out,
                "<Inline key=\"{i}\" name={{{}}} s={{p[{id}]}} text={{{}}}>",
                n["slot"], n["text"]
            )
            .unwrap();
            self.inline_children(n, h, out);
            out.push_str("</Inline>\n");
        }
    }
    fn node(&mut self, n: &Value, order: usize, stretch: bool) {
        let slot = n["slot"].as_str().unwrap();
        let st = &n["style"];
        let id = self.emit_style(st, order, stretch);
        let text = &n["text"];
        let children = n["children"].as_array().unwrap();
        match n["tag"].as_str().unwrap() {
            "div" => {
                assert_eq!(st["display"], "flex", "unhandled {slot}");
                let reverse = st["direction"].as_str().unwrap().ends_with("-reverse");
                let stretch = st["direction"].as_str().unwrap().starts_with("column")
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
            "button" => {
                assert!(
                    (slot.ends_with("-close") || n["submit"] == true) && children.is_empty(),
                    "unsupported action {slot}"
                );
                let hot = self.emit_style(&n["hot"], order, stretch);
                if n["submit"] == true {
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
pub fn compile(examples: &Value, styles: &mut String) -> String {
    styles.push_str("particles:[\n");
    let mut t=Template{styles,id:0,jsx:String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {Modal,Action,Label,Panel,Options,Graphic,Preview,Control,Inline} from '../Compiled';\n")};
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
        let trigger = &example["trigger"];
        let viewport = &example["viewport"];
        let popup = &viewport["children"][0];
        let base = t.emit_style(&trigger["style"], 0, false);
        let hot = t.emit_style(&trigger["hot"], 0, false);
        let function = name
            .split('-')
            .map(|s| s[..1].to_uppercase() + &s[1..])
            .collect::<String>();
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
        if let Some(num) = name.strip_prefix("p-dialog-") {
            writeln!(t.jsx, "import {{DialogPanel{num}}} from './fields';").unwrap();
            let close = popup["children"].as_array().unwrap().last().unwrap();
            assert!(close["style"]["closeOffset"].is_array() && close["submit"] == false);
            let btn = t.emit_style(&close["style"], 0, false);
            let hover = t.emit_style(&close["hot"], 0, false);
            write!(extras," dismissOutside floating={{dismiss=><Action name=\"Close\" text=\"\" s={{p[{btn}]}} hover={{p[{hover}]}} dismiss={{dismiss}}>").unwrap();
            t.inline_children(close, close, &mut extras);
            extras.push_str("</Action>}");
        }
        writeln!(t.jsx,"export function {function}({{options}}:{{options?:Options}}){{\nconst p=React.useContext(Context).particles;\nreturn <Modal{extras} name={name:?} s={{p[{base}]}} hover={{p[{hot}]}} label={{{}}} override={{options?.label}} backdrop={{p[{bg}]}} viewport={{p[{grid}]}} popup={{p[{surface}]}} render={{dismiss=><>",trigger["text"]).unwrap();
        for (i, ch) in popup["children"].as_array().unwrap().iter().enumerate() {
            if ch["tag"] == "form" {
                let num = name.strip_prefix("p-dialog-").unwrap();
                writeln!(t.jsx, "<DialogPanel{num} order={{{i}}}/>").unwrap();
                t.node(&ch["children"][1], i + 1, true);
            } else if ch["style"].get("closeOffset").is_none() {
                t.node(ch, i, true);
            }
        }
        t.jsx.push_str("</>} />;\n}\n");
    }
    writeln!(t.jsx,"export function registryExamples(p: React.ContextType<typeof Context>['particles']): [string,React.ReactElement][] {{return [\n{rows}];}}").unwrap();
    t.styles.push_str("],\n");
    t.jsx
}
