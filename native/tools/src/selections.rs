use super::{alpha, color, curve};
use serde_json::Value;
use std::{collections::HashMap, fmt::Write, fs};

// Each source node has a stable slot. Array entries select the compiled native
// props for a given value. Identical entries share one instance within a theme.
#[derive(Default)]
struct Sheet {
    ids: HashMap<String, usize>,
    masks: Vec<String>,
    rules: String,
    slots: Vec<Vec<usize>>,
    jsx: String,
    tab: usize,
}

fn paint(s: &Value) -> String {
    let opacity = s["opacity"].as_f64().unwrap();
    let fade = |v: &Value| 1. - (1. - alpha(v)) * opacity;
    format!(
        "{{bg:{},bt:{},fg:{},ft:{}}}",
        color(&s["bg"]),
        fade(&s["bg"]),
        color(&s["text"]),
        fade(&s["text"])
    )
}

fn rule(n: &Value, h: &Value, mask: Option<usize>) -> String {
    let s = &n["style"];
    let hot = if h.is_null() { s } else { &h["style"] };
    let edge = match s["sides"]
        .as_array()
        .unwrap()
        .iter()
        .map(|e| e.as_f64().unwrap() > 0.)
        .collect::<Vec<_>>()
        .as_slice()
    {
        [false, false, false, false] | [true, true, true, true] => 0,
        [false, false, true, false] => 2,
        [false, false, false, true] => 3,
        _ => panic!("Unsupported edges {}", s["sides"]),
    };
    let border = &s["edge"][edge];
    let size = (s["size"].as_f64().unwrap() * 1.26 - 1.).round();
    let weight = match s["weight"].as_u64().unwrap() {
        400 => "Regular",
        500 => "Medium",
        600 => "SemiBold",
        700 => "Bold",
        other => panic!("Unknown weight {other}"),
    };
    let x = &n["x"];
    let w = &n["w"];
    let px = |v: &Value| v.as_f64().unwrap_or(0.).round();
    let width = w[1]
        .as_f64()
        .unwrap_or_else(|| s["width"].as_f64().unwrap())
        .round();
    let mut out=format!("{{pos:new UDim2({},{},0,{}),size:new UDim2({},{width},0,{}),z:{},radius:{},base:{},hot:{},",
      x[0].as_f64().unwrap_or(0.),px(&x[1]),px(&n["y"]),w[0].as_f64().unwrap_or(0.),px(&s["height"]),s["z"],s["radius"],paint(s),paint(hot));
    write!(out,"border:{},edge:{edge},line:{},fade:{},font:new Font('rbxasset://fonts/families/BuilderSans.json',Enum.FontWeight.{weight}),px:{size},text:{},",
      s["sides"][edge],color(border),1.-(1.-alpha(border))*s["opacity"].as_f64().unwrap(),n["text"]).unwrap();
    if let Some(r) = s.get("ring") {
        write!(
            out,
            "ring:{{width:{},color:{},fade:{}}},",
            r["width"],
            color(&r["color"]),
            alpha(&r["color"])
        )
        .unwrap();
    }
    if let Some(e) = s.get("editor") {
        write!(out,"editor:{{placeholder:{},value:{},disabled:{},readOnly:{},multi:{},hint:{},fade:{},left:{},right:{},top:{},bottom:{},line:{}}},",e["placeholder"],e["value"],e["disabled"],e["readOnly"],e["multi"],color(&e["hint"]),1.-(1.-alpha(&e["hint"]))*s["opacity"].as_f64().unwrap(),s["x"],s["pr"],s["y"],s["pb"],s["line"]).unwrap();
    }
    if let Some(id) = mask {
        write!(out, "mask:m[{id}],").unwrap();
    }
    write!(
        out,
        "duration:{},curve:{} }}",
        s["durations"][0],
        curve(s["curve"].as_str().unwrap())
    )
    .unwrap();
    out
}
impl Sheet {
    fn slot(&mut self, nodes: &[&Value], hover: &[&Value]) -> usize {
        let mut row = Vec::new();
        let mask = nodes[0].get("runs").map(|v| {
            let pixels = v.to_string();
            self.masks
                .iter()
                .position(|r| r == &pixels)
                .unwrap_or_else(|| {
                    self.masks.push(pixels);
                    self.masks.len() - 1
                })
        });
        for (i, node) in nodes.iter().enumerate() {
            let code = rule(node, hover.get(i).copied().unwrap_or(&Value::Null), mask);
            let next = self.ids.len();
            let id = self.ids.entry(code.clone()).or_insert_with(|| {
                writeln!(self.rules, "{code},").unwrap();
                next
            });
            row.push(*id);
        }
        self.slots.push(row);
        self.slots.len() - 1
    }
    fn node(&mut self, nodes: Vec<&Value>, hover: Vec<&Value>, tips: &[Value], root: bool) {
        let n = nodes[0];
        let tag = &n["tag"];
        let children = n["children"].as_array().unwrap().len();
        for other in &nodes {
            assert_eq!(tag, &other["tag"]);
            assert_eq!(n["slot"], other["slot"]);
            assert_eq!(
                children,
                other["children"].as_array().unwrap().len(),
                "state changed structure at {}",
                n["slot"]
            );
        }
        let button = n["role"] == "tab";
        let hot: Vec<_> = if button {
            nodes.iter().map(|n| &n["hover"]).collect()
        } else {
            hover
        };
        let id = self.slot(&nodes, &hot);
        let kind = if button {
            "Target"
        } else if n["style"].get("editor").is_some() {
            "Editor"
        } else if tag == "label" {
            "FieldLabel"
        } else if n["slot"] == "tab-indicator" {
            "Indicator"
        } else {
            "Region"
        };
        let mut name = n["slot"].as_str().unwrap().to_owned();
        let mut extra = String::new();
        if button {
            let index = self.tab;
            self.tab += 1;
            name = format!("Tab{}", index + 1);
            write!(extra, " index={{{index}}}").unwrap();
            if let Some(tip) = tips.get(index) {
                let mut leaf = tip;
                while !leaf["children"].as_array().unwrap().is_empty() {
                    leaf = &leaf["children"][0];
                }
                let mut popup = tip.clone();
                popup["text"] = leaf["text"].clone();
                let slot = self.slot(&[&popup], &[]);
                write!(extra, " tip={{p[{slot}][0]}}").unwrap();
            }
        }
        if root {
            extra.push_str(" order={order}");
        }
        writeln!(self.jsx, "<{kind} name={name:?} s={{p[{id}][i]}}{extra}>").unwrap();
        for j in 0..children {
            self.node(
                nodes.iter().map(|n| &n["children"][j]).collect(),
                hot.iter().map(|n| &n["children"][j]).collect(),
                tips,
                false,
            );
        }
        writeln!(self.jsx, "</{kind}>").unwrap();
    }
}
pub fn compile() {
    let modes: Value =
        serde_json::from_str(&fs::read_to_string("dist/tabs.json").unwrap()).unwrap();
    let fields: Value =
        serde_json::from_str(&fs::read_to_string("dist/fields.json").unwrap()).unwrap();
    let mut imports=String::from("import React from '@rbxts/react';\nimport { Context } from '../shared';\nimport {Selection,Region,Target,Indicator} from '../Selection';\nimport {FieldScope,Editor,FieldLabel} from '../Editor';\n");
    let mut common = None;
    let mut names = Vec::new();
    for (mode, examples) in modes.as_object().unwrap() {
        let mut sheet = Sheet::default();
        let mut list = Vec::new();
        let mut ordered = examples.as_object().unwrap().iter().collect::<Vec<_>>();
        ordered.sort_by_key(|(id, _)| id.rsplit('-').next().unwrap().parse::<usize>().unwrap());
        for (id, group) in ordered {
            let views = group["views"].as_array().unwrap();
            let label = format!("Tabs{}", id.strip_prefix("p-tabs-").unwrap());
            sheet.tab = 0;
            writeln!(sheet.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <Selection initial={{{}}} vertical={{{}}} followsFocus={{{}}} count={{{}}} render={{i=>",group["initial"],group["vertical"],group["followsFocus"],views.len()).unwrap();
            sheet.node(
                views.iter().collect(),
                vec![],
                group["tips"].as_array().unwrap(),
                true,
            );
            assert_eq!(sheet.tab, views.len());
            sheet.jsx.push_str("}/>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(
            sheet.jsx,
            "export const tabExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",
            list.join(",")
        )
        .unwrap();
        let mut fields_list = vec![];
        let mut entries = fields[mode].as_object().unwrap().iter().collect::<Vec<_>>();
        entries.sort_by_key(|(id, _)| {
            let (family, num) = id.rsplit_once('-').unwrap();
            (family, num.parse::<usize>().unwrap())
        });
        for (id, group) in entries {
            let (family, num) = id.rsplit_once('-').unwrap();
            let label = format!(
                "{}{num}",
                if family == "p-input" {
                    "Input"
                } else {
                    "Textarea"
                }
            );
            writeln!(sheet.jsx,"export function {label}({{order,width}}:{{order?:number,width?:UDim}}){{const p=tables[React.useContext(Context).mode]();return <FieldScope width={{width}} order={{order}} height={{p[{}][0].size.Y.Offset}} render={{i=>",sheet.slots.len()).unwrap();
            sheet.node(
                group["views"].as_array().unwrap().iter().collect(),
                vec![],
                &[],
                false,
            );
            sheet.jsx.push_str("}/>;}\n");
            fields_list.push(format!("[{id:?},{label}]"));
        }
        writeln!(sheet.jsx,"export const fieldExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",fields_list.join(",")).unwrap();
        assert_eq!(common.get_or_insert(sheet.jsx.clone()), &sheet.jsx);
        writeln!(imports, "import {{ {mode} }} from './selection{mode}';").unwrap();
        names.push(mode.as_str());
        let mut src=format!("import type {{ Rule }} from '../Selection';\nlet cache: Rule[][]|undefined;\nexport function {mode}():Rule[][]{{if(cache)return cache;const m:number[][][]=[{}];const r: Rule[]=[\n{}];\ncache=[\n",sheet.masks.join(","),sheet.rules);
        for row in &sheet.slots {
            let entries = row.iter().map(|i| format!("r[{i}]")).collect::<Vec<_>>();
            writeln!(src, "[{}],", entries.join(",")).unwrap();
        }
        src.push_str("];return cache;}\n");
        fs::write(format!("src/components/generated/selection{mode}.ts"), src).unwrap();
    }
    writeln!(
        imports,
        "const tables: Record<string,()=>ReturnType<typeof darkwide>>={{ {} }};",
        names.join(",")
    )
    .unwrap();
    fs::write(
        "src/components/generated/selections.tsx",
        imports + &common.unwrap(),
    )
    .unwrap();
}
