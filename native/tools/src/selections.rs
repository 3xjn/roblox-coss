mod actions;
mod autocomplete;
mod binary;
mod calendars;
mod cards;
mod commands;
mod flights;
pub(super) mod schedules;
mod selects;
mod sliders;
mod strength;
mod toasts;
mod toolbar;
use super::{alpha, color, curve};
use serde_json::Value;
use std::{collections::HashMap, fmt::Write, fs};

// Each source node has a stable slot. Array entries select the compiled native
// props for a given value. Identical entries share one instance within a theme.
#[derive(Default)]
struct Sheet {
    select_arrows: Value,
    page_select: Option<Value>,
    ids: HashMap<String, usize>,
    masks: Vec<String>,
    rules: String,
    slots: Vec<Vec<usize>>,
    jsx: String,
    tab: usize,
}

fn example_name(id: &str) -> String {
    id.strip_prefix("p-")
        .unwrap()
        .split('-')
        .map(|s| s[..1].to_ascii_uppercase() + &s[1..])
        .collect()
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

// rbxtsc emits raw Luau long strings when both quote types occur. Keep
// embedded double quotes as hex escapes so JSON backslashes are decoded.
fn text_literal(v: &Value) -> String {
    v.to_string().replace("\\\"", "\\x22")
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
        sides if n.get("action").is_some() || n["choice"] == true || n["partial"] == true => {
            sides.iter().position(|s| *s).unwrap()
        }
        _ => panic!("Unsupported edges {}", s["sides"]),
    };
    let border = &s["edge"][edge];
    let size = super::text_size(s);
    let weight = super::text_weight(s);
    let x = &n["x"];
    let w = &n["w"];
    let px = |v: &Value| v.as_f64().unwrap_or(0.).round();
    // Half pixels must round in the same direction on both sides of zero.
    // Otherwise a one-pixel separator translation becomes two pixels.
    let left = if n["joinLine"] == true {
        (x[1].as_f64().unwrap() + 0.5).floor()
    } else {
        px(&x[1])
    };
    let width = w[1]
        .as_f64()
        .unwrap_or_else(|| s["width"].as_f64().unwrap())
        .round();
    // Encode the browser's response to extra lines as native parent-relative
    // offsets. Only the outer field needs to track TextBounds at runtime.
    let parent = px(&n["flow"]["parentHeight"]);
    let move_y = u8::from(n["flow"]["move"] == true);
    let grow = u8::from(n["flow"]["stretch"] == true);
    let y = px(&n["y"]) - f64::from(move_y) * parent;
    let height = px(&s["height"]) - f64::from(grow) * parent;
    let mut out=format!("{{pos:new UDim2({},{},{move_y},{y}),size:new UDim2({},{width},{grow},{height}),z:{},radius:{},base:{},hot:{},",
      x[0].as_f64().unwrap_or(0.),left,w[0].as_f64().unwrap_or(0.),s["z"],s["radius"],paint(s),paint(hot));
    if grow == 1 {
        write!(out, "minHeight:{},", px(&s["height"])).unwrap();
    }
    let family = if s["monospace"] == true {
        "RobotoMono"
    } else {
        "BuilderSans"
    };
    write!(out,"border:{},edge:{edge},line:{},fade:{},font:new Font('rbxasset://fonts/families/{family}.json',Enum.FontWeight.{weight}),px:{size},text:{},",
      s["sides"][edge],color(border),1.-(1.-alpha(border))*s["opacity"].as_f64().unwrap(),text_literal(&n["text"])).unwrap();
    if super::text_shift(s) == 0 {
        out.push_str("textShift:0,");
    }
    if s["bg"] != hot["bg"] || s["text"] != hot["text"] || s["opacity"] != hot["opacity"] {
        out.push_str("hoverPaint:true,");
    }
    if let Some(hint) = n.get("hint") {
        write!(out, "hint:{hint},").unwrap();
    }
    if let Some(y) = n.get("motion") {
        write!(out, "motionY:{y},").unwrap();
    }
    if let Some(table) = n.get("table") {
        write!(out, "tableMin:{},", table["minimum"]).unwrap();
    }
    // Mixed CSS radii occur on ordinary layout boxes as well as controls.
    // Preserve the four values even if the border is uniform or absent.
    let mut per_corner = s["corners"]
        .as_array()
        .is_some_and(|r| r.len() == 4 && r.iter().any(|v| v != &r[0]));
    if let Some(bg) = n.get("tableHover") {
        write!(out, "rowHover:{{color:{},fade:{}}},", color(bg), alpha(bg)).unwrap();
        if let Some(selected) = n.get("selected") {
            write!(out, "rowSelected:{},", color(selected)).unwrap();
        }
        per_corner |= n["partial"] == true;
    }
    if n["cell"] == true && s["textAlign"] == "right" {
        write!(out, "tableRight:{},", s["pr"]).unwrap();
    }
    if let Some(m) = n.get("scroll") {
        write!(out,"scroll:{{width:{},height:{},margin:{},thickness:{},fade:{},color:{},transparency:{},radius:{},background:{},duration:{},delay:{},show:{},curve:{}}},",m["width"],m["height"],m["margin"],m["thickness"],m["fade"],color(&m["color"]),alpha(&m["color"]),m["radius"],color(&m["background"]),m["duration"],m["delay"],m["show"],curve(m["curve"].as_str().unwrap())).unwrap();
    }
    if let Some(m) = n.get("metrics") {
        write!(out, "metrics:{m},").unwrap();
    }
    if n.get("route").is_some()
        || n.get("action").is_some()
        || n["choice"] == true
        || n["link"].is_number()
        || n["partial"] == true
    {
        if n["disabled"] == true {
            out.push_str("disabled:true,");
        }
        let sides = s["sides"].as_array().unwrap();
        if sides.iter().any(|v| v != &sides[0]) {
            assert!(sides.iter().all(|v| v == &0 || v == &sides[edge]));
            write!(out, "sides:{},", s["sides"]).unwrap();
            per_corner = true;
        }
        if s["backgroundClip"] == "padding-box" {
            write!(out, "insets:{},", s["sides"]).unwrap();
        }
    }
    // Clamp pill radii to the actual box before deriving the straight edge.
    for (key, style) in [("rim", s), ("pressedRim", &n["down"]["style"])] {
        // A DOM text run shares its parent's computed style but has no box shadow of its own.
        if let Some(r) = style.get("rim").filter(|_| n["tag"] != "#text") {
            let height = n["bounds"][3].as_f64().unwrap();
            let width = n["bounds"][2].as_f64().unwrap();
            let limit = (height.min(width) / 2.).max(0.);
            let side = |name: &str| r[name].as_f64().unwrap().min(limit);
            let fade = 1. - (1. - alpha(&r["color"])) * style["opacity"].as_f64().unwrap();
            write!(
                out,
                "{key}:{{left:{},right:{},top:{},inset:{},color:{},fade:{fade}}},",
                side("left"),
                side("right"),
                r["top"],
                r["inset"].as_f64().unwrap_or(0.),
                color(&r["color"]),
            )
            .unwrap();
        }
    }
    if per_corner || n.get("quantityStep").is_some() {
        write!(out, "corners:{},", s["corners"]).unwrap();
    }
    if let Some(c) = s.get("caret") {
        write!(
            out,
            "caret:{{height:{},color:{},fade:{}}},",
            c["height"],
            color(&c["color"]),
            alpha(&c["color"])
        )
        .unwrap();
    }
    if let Some(a) = n.get("sweep") {
        write!(
            out,
            "sweep:{{angle:{},start:{},end:{},period:{},delay:{},color:{},fade:{}}},",
            a["angle"],
            a["start"],
            a["end"],
            a["period"],
            a["delay"],
            color(&a["color"]),
            alpha(&a["color"])
        )
        .unwrap();
    }
    if let Some(width) = n.get("scrollbar") {
        write!(out, "scrollbar:{width},").unwrap();
    }
    if let Some(scale) = s.get("dragScale") {
        write!(out, "dragScale:{scale},").unwrap();
    }
    if (n.get("number").is_some() || n.get("quantityInput").is_some()) && s["textAlign"] == "left" {
        out.push_str("alignLeft:true,");
    }
    if let Some(rail) = s.get("rail") {
        write!(out, "railInsets:{},", rail["insets"]).unwrap();
    }
    if let Some(r) = s.get("keyRing") {
        write!(
            out,
            "keyRing:{{offset:{},width:{},color:{},fade:{}}},",
            r["offset"],
            r["width"],
            color(&r["color"]),
            alpha(&r["color"])
        )
        .unwrap();
    }
    if let Some(overlays) = s.get("overlays") {
        out.push_str("overlays:[");
        for v in std::iter::once(&s["before"]).chain(overlays.as_array().unwrap()) {
            write!(out, "{{color:{},fade:{}}},", color(v), alpha(v)).unwrap();
        }
        out.push_str("],");
    }
    if s["medium"] == true {
        out.push_str("medium:true,");
    }
    let inline = s["inlineText"] == true
        || (n["slot"] == "composer-item" && n["text"] != "")
        || (n["slot"] == "label"
            && n["editorIndex"].is_number()
            && n["text"] != ""
            && n["w"][0] == 1
            && matches!(
                s["justify"].as_str(),
                Some("normal" | "start" | "flex-start")
            )
            && matches!(s["textAlign"].as_str(), Some("start" | "left")))
        || (matches!(
            n["slot"].as_str(),
            Some("field-label" | "field-description" | "fieldset-legend")
        ) && matches!(s["textAlign"].as_str(), Some("start" | "left"))
            && n["text"] != "");
    if inline && s["x"].as_f64().unwrap_or(0.) > 0. {
        write!(out, "textInset:{},", s["x"]).unwrap();
    }
    if n["foldArrow"] == true {
        write!(out, "rotation:{},", s["rotation"]).unwrap();
    }
    if let Some(angle) = s.get("nativeRotation") {
        write!(out, "rotation:{angle},").unwrap();
    }
    if let Some(p) = n.get("actionPaint").or_else(|| {
        n.get("press")
            .filter(|_| n.get("fieldAction").is_some())
            .map(|_| n)
    }) {
        write!(
            out,
            "pressFade:{},",
            1. - p["press"]["style"]["opacity"].as_f64().unwrap()
        )
        .unwrap();
    }
    if let Some(rows) = s.get("wrappedRows") {
        write!(out, "wrappedRows:{rows},").unwrap();
    }
    if let Some(widths) = s.get("optionWidths") {
        write!(out, "optionWidths:{widths},").unwrap();
    }
    if let Some(min) = s.get("minContainer") {
        write!(out, "min:{min},").unwrap();
    }
    if let Some(press) = s.get("press") {
        write!(out, "press:{press},").unwrap();
    }
    if n["slot"] == "checkbox" && n["focusIndex"].is_number() && !n["children"][0].is_null() {
        write!(out, "mark:{},", n["children"][0]["slot"]).unwrap();
    }
    if let Some(idx) = n.get("focusIndex") {
        write!(out, "focusIndex:{idx},").unwrap();
    }
    if inline {
        write!(out, "leading:{},", s["line"]).unwrap();
    }
    if let Some(rows) = s.get("wraps") {
        write!(out, "wraps:{},", text_literal(rows)).unwrap();
    }
    if let Some(r) = s.get("ring") {
        write!(
            out,
            "ring:{{width:{},offset:{},color:{},fade:{}}},",
            r["width"].as_f64().unwrap() - s["ringOffset"].as_f64().unwrap_or(0.),
            s["ringOffset"].as_f64().unwrap_or(0.),
            color(&r["color"]),
            alpha(&r["color"])
        )
        .unwrap();
    }
    if let Some(trail) = n.get("trail") {
        write!(out, "trail:{trail},").unwrap();
    }
    if let Some(branch) = n.get("branch") {
        write!(out, "branch:{branch},").unwrap();
    }
    if let Some(min) = n.get("minWidth") {
        write!(out, "minWidth:{min},").unwrap();
    }
    if let Some(cap) = n.get("capWidth") {
        write!(out, "capWidth:{cap},").unwrap();
    }
    if let Some(e) = s.get("editor") {
        if s["textAlign"] == "right" {
            out.push_str("alignRight:true,");
        }
        write!(out,"editor:{{placeholder:{},value:{},masked:{},disabled:{},readOnly:{},multi:{},hint:{},fade:{},left:{},right:{},top:{},bottom:{},line:{}}},",text_literal(&e["placeholder"]),text_literal(&e["value"]),e["masked"]==true,e["disabled"],e["readOnly"],e["multi"],color(&e["hint"]),1.-(1.-alpha(&e["hint"]))*s["opacity"].as_f64().unwrap(),s["x"],s["pr"],s["y"],s["pb"],s["line"]).unwrap();
    }
    if let Some(id) = mask {
        if s.get("layers").is_some() {
            write!(
                out,
                "layers:m[{id}],groupFade:{},",
                1. - s["opacity"].as_f64().unwrap()
            )
            .unwrap();
        } else {
            write!(out, "mask:m[{id}],").unwrap();
        }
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
        let mask = nodes[0]
            .get("runs")
            .or_else(|| nodes[0]["style"].get("layers"))
            .map(|v| {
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
                // Independent assignments keep the Rule check on every object without
                // asking TypeScript to infer a union of every shape in the gallery.
                writeln!(self.rules, "r[{next}]={code};").unwrap();
                next
            });
            row.push(*id);
        }
        self.slots.push(row);
        self.slots.len() - 1
    }
    fn node(&mut self, nodes: Vec<&Value>, hover: Vec<&Value>, tips: &[Value], root: bool) {
        let n = nodes[0];
        if let Some(link) = n.get("inlineLink") {
            let slot = self.slot(&nodes, &[]);
            let href = link["href"].as_str().unwrap();
            let underline = link["underline"].as_bool().unwrap();
            writeln!(self.jsx, "<InlineLink s={{p[{slot}][i]}} href={href:?} underline={{{underline}}}/>").unwrap();
            return;
        }
        if let Some(height) = n.get("validityHeight") {
            let body = self.slot(&nodes, &[]);
            let children = n["children"].as_array().unwrap();
            let panel = children.last().unwrap();
            let panel_slot = self.slot(&[panel], &[]);
            let mut pre = panel["children"][0].clone();
            // Retain Chromium's exact property order, whitespace and nulls.
            // Replace only the two dynamic strings in the captured JSON.
            let raw = pre["text"].as_str().unwrap();
            let data: Value = serde_json::from_str(raw).unwrap();
            let mut template = raw.to_owned();
            if !data["value"].is_null() {
                template = template.replace(&format!("\"value\": {}", data["value"]), "\"value\": {value}");
            }
            if data["error"] != "" {
                template = template.replace(&data["error"].to_string(), "{message}");
            }
            pre["text"] = Value::String(template);
            let text = self.slot(&[&pre], &[]);
            write!(self.jsx, "<ValidityOutput s={{p[{body}][i]}} panel={{p[{panel_slot}][0]}} pre={{p[{text}][0]}} height={{{height}}}").unwrap();
            if children.len() == 2 {
                let error = self.slot(&[&children[0]], &[]);
                write!(self.jsx, " error={{p[{error}][0]}}").unwrap();
            }
            self.jsx.push_str("/>");
            return;
        }
        if let Some(column) = n.get("sortColumn") {
            let slot = self.slot(&nodes, &[]);
            write!(
                self.jsx,
                "<SortHeading column={{{column}}} s={{p[{slot}][0]}}>"
            )
            .unwrap();
            for (direction, icon) in n["arrows"].as_array().unwrap().iter().enumerate() {
                write!(
                    self.jsx,
                    "{{sort==={}&&",
                    column.as_u64().unwrap() * 2 + direction as u64
                )
                .unwrap();
                self.node(vec![icon], vec![], &[], false);
                self.jsx.push('}');
            }
            self.jsx.push_str("</SortHeading>");
            return;
        }
        if let Some(index) = n.get("tableCheck") {
            let slot = self.slot(&nodes, &[]);
            write!(
                self.jsx,
                "<TableCheck index={{{index}}} s={{p[{slot}][i]}} checked={{"
            )
            .unwrap();
            self.node(vec![&n["states"][0]], vec![], &[], false);
            self.jsx.push('}');
            if index == &0 {
                self.jsx.push_str(" mixed={");
                self.node(vec![&n["states"][1]], vec![], &[], false);
                self.jsx.push('}');
            }
            self.jsx.push_str("/>");
            return;
        }
        if let Some(k) = n["pickerIndex"].as_u64() {
            let s = self.slot(&nodes, &[]);
            write!(self.jsx,"<frame key='Picker{k}' BackgroundTransparency={{1}} Position={{p[{s}][i].pos}} Size={{p[{s}][i].size}}>{{picker{k}}}</frame>").unwrap();
            return;
        }
        if n["cardSelect"] == true {
            let s = self.slot(&nodes, &[]);
            write!(self.jsx,"<frame key='Picker' BackgroundTransparency={{1}} Position={{p[{s}][i].pos}} Size={{p[{s}][i].size}}>{{picker}}</frame>").unwrap();
            return;
        }
        if n.get("checkedView").is_some() {
            let mut off = nodes.iter().map(|n| (*n).clone()).collect::<Vec<_>>();
            let mut on = vec![];
            for node in &mut off {
                let mut checked = node.as_object_mut().unwrap().remove("checkedView").unwrap();
                for key in ["x", "y", "w", "fieldAction"] {
                    checked[key] = node[key].clone();
                }
                on.push(checked);
            }
            self.jsx.push_str("{registration.checked?");
            self.node(on.iter().collect(), vec![], &[], false);
            self.jsx.push(':');
            self.node(off.iter().collect(), vec![], &[], false);
            self.jsx.push('}');
            return;
        }
        if n.get("embedded").is_some() && n["fieldAction"] == "role" {
            let s = self.slot(&nodes, &[]);
            write!(self.jsx,"<frame key='Role' BackgroundTransparency={{1}} Position={{p[{s}][i].pos}} Size={{p[{s}][i].size}}>{{picker}}</frame>").unwrap();
            return;
        }
        if let Some(embedded) = n.get("embedded") {
            // Embedded picker children have one state regardless of editor focus.
            self.jsx.push_str("{((i:number)=>");
            self.select_body(embedded, "undefined", None);
            self.jsx.push_str(")(0)}");
            return;
        }
        if n["controlled"] == true {
            let select = self.page_select.take().expect("missing range select");
            let slot = self.slot(&nodes, &[]);
            // The outer page picks the trigger. Each option has its own
            // captured single-state subtree and uses slot zero.
            self.jsx.push_str("{((page:number)=>{const i=0;return ");
            self.select_body(&select, "undefined", Some(slot));
            self.jsx.push_str(";})(i)}");
            return;
        }
        if n.get("trail").is_some() {
            self.slot(&nodes, &[]);
            self.jsx.push_str("<>");
            for item in n["children"][0]["children"].as_array().unwrap() {
                self.node(vec![item], vec![], &[], false);
            }
            self.jsx.push_str("</>");
            return;
        }
        if let Some((kind, index)) = [
            ("QuantityGroup", "quantityGroup"),
            ("QuantityInput", "quantityInput"),
            ("QuantityButton", "quantityStep"),
            ("QuantityLabel", "quantityLabel"),
            ("QuantityLabel", "quantityScrub"),
        ]
        .iter()
        .find_map(|(kind, key)| n[*key].as_u64().map(|index| (*kind, index)))
        {
            let id = self.slot(&nodes, &[&n["hover"]]);
            let mut extra = String::new();
            if let Some(focus) = n.get("focused") {
                let slot = self.slot(&[focus], &[]);
                write!(extra, " focus={{p[{slot}][0]}}").unwrap();
            }
            if let Some(delta) = n.get("delta") {
                write!(extra, " delta={{{delta}}}").unwrap();
            }
            if n.get("quantityScrub").is_some() {
                extra.push_str(" scrub");
            }
            writeln!(
                self.jsx,
                "<{kind} index={{{index}}} s={{p[{id}][0]}}{extra}>"
            )
            .unwrap();
            for child in n["children"].as_array().unwrap() {
                self.node(vec![child], vec![], &[], false);
            }
            writeln!(self.jsx, "</{kind}>").unwrap();
            return;
        }
        if let Some(index) = n["otp"].as_u64() {
            let id = self.slot(&nodes, &[]);
            writeln!(self.jsx, "<OtpCell index={{{index}}} s={{p[{id}][i]}}/>").unwrap();
            return;
        }
        if let Some(action) = n["commandAction"].as_str() {
            let slot = self.slot(&nodes, &[&n["hover"]]);
            if action == "spin" {
                writeln!(
                    self.jsx,
                    "<Spinner s={{p[{slot}][i]}} period={{{}}}/>",
                    n["period"]
                )
                .unwrap();
            } else {
                writeln!(
                    self.jsx,
                    "<PalettePart key={action:?} s={{p[{slot}][i]}} action={action:?}>"
                )
                .unwrap();
                for (j, child) in n["children"].as_array().unwrap().iter().enumerate() {
                    self.node(vec![child], vec![&n["hover"]["children"][j]], &[], false);
                }
                self.jsx.push_str("</PalettePart>\n");
            }
            return;
        }
        if n["foldArrow"] == true {
            let id = self.slot(&nodes, &hover);
            writeln!(self.jsx, "<FoldArrow s={{p[{id}][i]}}/>").unwrap();
            return;
        }
        if n.get("actionPaint").is_some() || n.get("fieldAction").is_some() {
            let hot: Vec<_> = nodes
                .iter()
                .map(|n| &n.get("actionPaint").unwrap_or(n)["hover"])
                .collect();
            let id = self.slot(&nodes, &hot);
            let (kind, props) = match n["fieldAction"].as_str() {
                Some(action) => ("FieldAction", format!("action={action:?}")),
                None => (
                    "DisplayButton",
                    format!("trigger={{{}}}", n["slot"] == "collapsible-trigger"),
                ),
            };
            writeln!(self.jsx, "<{kind} {props} s={{p[{id}][i]}}>").unwrap();
            self.hint(n);
            for j in 0..n["children"].as_array().unwrap().len() {
                self.node(
                    nodes.iter().map(|n| &n["children"][j]).collect(),
                    hot.iter().map(|n| &n["children"][j]).collect(),
                    &[],
                    false,
                );
            }
            writeln!(self.jsx, "</{kind}>").unwrap();
            return;
        }
        if let Some(spec) = n.get("gauge") {
            let track = self.slot(&[n], &[]);
            let bar = self.slot(&[&n["children"][0]], &[]);
            writeln!(
                self.jsx,
                "<Gauge track={{p[{track}][0]}} bar={{p[{bar}][0]}} spec={{{spec}}}/>"
            )
            .unwrap();
            return;
        }
        if self.slider_node(n) {
            return;
        }
        if n["hiddenRadio"] == true {
            return;
        }
        if n["slot"] == "checkbox" && n["focusIndex"].is_number() {
            let slot = self.slot(&nodes, &[]);
            writeln!(self.jsx, "<Region name='checkbox' s={{p[{slot}][i]}}>").unwrap();
            for mark in ["Mixed", "Check"] {
                let indicator = nodes
                    .iter()
                    .map(|v| &v["children"][0])
                    .find(|v| v["slot"] == mark);
                if let Some(first) = indicator {
                    let items = nodes
                        .iter()
                        .map(|v| {
                            if v["children"][0]["slot"] == mark {
                                &v["children"][0]
                            } else {
                                first
                            }
                        })
                        .collect();
                    write!(self.jsx, "{{p[{slot}][i].mark==='{mark}'&&").unwrap();
                    self.node(items, vec![], &[], false);
                    self.jsx.push('}');
                }
            }
            self.jsx.push_str("</Region>\n");
            return;
        }
        let tag = &n["tag"];
        let children = n["children"].as_array().unwrap().len();
        for other in &nodes {
            if let Some(index) = n.get("route") {
                assert_eq!(index, &other["route"]);
                assert!(matches!(other["tag"].as_str(), Some("button" | "a")));
            } else {
                assert_eq!(tag, &other["tag"]);
            }
            assert_eq!(n["slot"], other["slot"]);
            assert_eq!(
                children,
                other["children"].as_array().unwrap().len(),
                "state changed structure at {}",
                n["slot"]
            );
        }
        if let Some(photo) = n.get("photo") {
            let slot = self.slot(&nodes, &[]);
            write!(
                self.jsx,
                "<AvatarPhoto s={{p[{slot}][i]}} pixels={}/>",
                photo["pixels"]
            )
            .unwrap();
            return;
        }
        if n.get("popupChoice").is_some() || n["popupClose"] == true || n["popupPassive"] == true {
            let hot: Vec<_> = nodes.iter().map(|v| &v["hover"]).collect();
            let slot = self.slot(&nodes, &hot);
            write!(self.jsx, "<DisplayButton s={{p[{slot}][i]}} ").unwrap();
            if n["popupClose"] == true {
                let disabled: Vec<_> = nodes.iter().map(|v| v["disabled"] == true).collect();
                write!(
                    self.jsx,
                    "disabled={{{disabled:?}[i]}} onActivate={{close}}"
                )
                .unwrap();
            } else if n.get("popupChoice").is_some() {
                let next: Vec<_> = nodes
                    .iter()
                    .map(|v| v["popupChoice"].as_u64().unwrap())
                    .collect();
                write!(self.jsx, "onActivate={{()=>choose({next:?}[i])}}").unwrap();
            }
            self.jsx.push('>');
            for j in 0..children {
                self.node(
                    nodes.iter().map(|v| &v["children"][j]).collect(),
                    vec![],
                    &[],
                    false,
                );
            }
            self.jsx.push_str("</DisplayButton>\n");
            return;
        }
        if n.get("submit").is_some() {
            let submit = &n["submit"];
            let hover: Vec<_> = nodes.iter().map(|v| &v["hover"]).collect();
            let idle = self.slot(&nodes, &hover);
            let busy = self.slot(&[&submit["busy"]], &[]);
            let icon = submit["busy"]["children"]
                .as_array()
                .unwrap()
                .iter()
                .find(|v| v["tag"] == "svg")
                .unwrap();
            let spin = self.slot(&[icon], &[]);
            if let Some(prefix) = n.get("quantityPrefix") {
                writeln!(self.jsx,"<QuantitySubmit idle={{p[{idle}][0]}} busy={{p[{busy}][0]}} spinner={{p[{spin}][0]}} delay={{{}}} period={{{}}} prefix={prefix}/>",submit["delay"],submit["period"]).unwrap();
                return;
            }
            if let Some(parts) = n.get("volume") {
                writeln!(self.jsx,"<RangeSubmit idle={{p[{idle}][0]}} busy={{p[{busy}][0]}} spinner={{p[{spin}][0]}} delay={{{}}} period={{{}}} parts={{{parts}}}/>",submit["delay"],submit["period"]).unwrap();
                return;
            }
            let messages = Value::Array(
                nodes
                    .iter()
                    .map(|v| v["submit"]["result"].clone())
                    .collect(),
            );
            writeln!(self.jsx,"<Submit idle={{p[{idle}][i]}} busy={{p[{busy}][0]}} spinner={{p[{spin}][0]}} delay={{{}}} period={{{}}} message={{{}[i]}}/>",submit["delay"],submit["period"],text_literal(&messages)).unwrap();
            return;
        }
        let button = n["role"] == "tab" || n["choice"] == true || n.get("route").is_some();
        let hot: Vec<_> = if n.get("step").is_some() {
            nodes.iter().map(|x| x.get("hover").unwrap_or(x)).collect()
        } else if button || n.get("joinButton").is_some() || n.get("joinItem").is_some() {
            nodes.iter().map(|n| &n["hover"]).collect()
        } else {
            hover
        };
        let id = self.slot(&nodes, &hot);
        let kind = if n.get("step").is_some() {
            "PageStep"
        } else if n.get("table").is_some() {
            "TableViewport"
        } else if n.get("tableRow").is_some() {
            "TableBand"
        } else if n.get("scroll").is_some() {
            "ScrollBox"
        } else if n.get("crumb").is_some() {
            "Crumb"
        } else if n["joinLine"] == true {
            "JoinedLine"
        } else if n.get("pressedIcon").is_some() {
            "JoinedToggle"
        } else if n.get("joinButton").is_some() {
            "JoinedButton"
        } else if n.get("joinItem").is_some() {
            "MenuRow"
        } else if n.get("joinNumber").is_some() {
            "JoinedNumber"
        } else if n["fold"] == true {
            "FoldBox"
        } else if button || n["link"].is_number() {
            "Target"
        } else if n["style"].get("overlays").is_some() {
            "GroupDivider"
        } else if n["style"].get("editor").is_some() {
            "Editor"
        } else if n["otpLabel"] == true {
            "OtpLabel"
        } else if n["fieldCopy"] == true {
            "FieldCopy"
        } else if n["counter"] == true {
            "FieldCounter"
        } else if n["editorIndex"].is_number() {
            "FieldLabel"
        } else if n["slot"] == "tab-indicator" || n["slot"] == "segmented-control-indicator" {
            "Indicator"
        } else {
            "Region"
        };
        let mut name = n["slot"].as_str().unwrap().to_owned();
        let mut extra = String::new();
        if let Some(step) = n.get("step") {
            write!(extra, " step={{{step}}}").unwrap();
        }
        if let Some(m) = n.get("table") {
            write!(extra, " count={{{}}}", m["count"]).unwrap();
        }
        if let Some(index) = n.get("tableRow") {
            write!(extra, " index={{{index}}}").unwrap();
        }
        if let Some(href) = n["href"].as_str() {
            write!(extra, " href={href:?}").unwrap();
        }
        if n.get("pressedIcon").is_some() {
            let icons = nodes.iter().map(|v| &v["pressedIcon"]).collect::<Vec<_>>();
            let icon = self.slot(&icons, &[]);
            write!(extra, " pressedIcon={{p[{icon}][i]}}").unwrap();
        }
        for key in ["joinItem", "joinButton", "joinNumber", "crumb"] {
            if let Some(index) = n[key].as_u64() {
                write!(extra, " index={{{index}}}").unwrap();
                if n["disabled"] == true {
                    extra.push_str(" disabled");
                }
            }
        }
        if let Some(index) = n["editorIndex"].as_u64() {
            write!(extra, " index={{{index}}}").unwrap();
        }
        if let Some(index) = n["link"].as_u64() {
            write!(extra, " index={{{index}}} linked").unwrap();
        }
        if button {
            let index = self.tab;
            self.tab += 1;
            name = format!(
                "{}{}",
                if n.get("route").is_some() {
                    "Link"
                } else if n["choice"] == true {
                    "Item"
                } else {
                    "Tab"
                },
                index + 1
            );
            write!(extra, " index={{{index}}}").unwrap();
            if tag == "label" {
                extra.push_str(" nestedFocus");
            }
            if let Some(tip) = tips.get(index) {
                let slot = self.slot(&[tip], &[]);
                write!(extra, " tip={{p[{slot}][0]}}").unwrap();
            }
        }
        if root {
            extra.push_str(" order={order}");
        }
        writeln!(self.jsx, "<{kind} name={name:?} s={{p[{id}][i]}}{extra}>").unwrap();
        if n["style"].get("layers").is_some() {
            assert!(nodes
                .iter()
                .all(|v| v["style"]["layers"] == n["style"]["layers"]));
            assert_eq!(children, 1);
            assert_eq!(n["children"][0]["tag"], "svg");
        } else if let Some(alt) = n.get("alternate") {
            // Keep the shared label and row mounted. Only indicator visibility
            // changes, including when a checkmark is absent in one state.
            let index = n["joinItem"].as_u64().unwrap();
            let mut label = None;
            for (changed, row) in [(false, n), (true, alt)] {
                assert_eq!(row["style"], n["style"]);
                assert_eq!(row["hover"]["style"], n["hover"]["style"]);
                let mut indicators = 0;
                for (j, child) in row["children"].as_array().unwrap().iter().enumerate() {
                    let hot = &row["hover"]["children"][j];
                    if child["text"] != "" {
                        if changed {
                            assert_eq!(label, Some((child, hot)));
                        } else {
                            assert!(label.is_none());
                            label = Some((child, hot));
                            self.node(vec![child], vec![hot], tips, false);
                        }
                    } else {
                        indicators += 1;
                        assert_eq!(indicators, 1);
                        writeln!(
                            self.jsx,
                            "<MenuIndicator index={{{index}}} changed={{{changed}}}>"
                        )
                        .unwrap();
                        self.node(vec![child], vec![hot], tips, false);
                        self.jsx.push_str("</MenuIndicator>");
                    }
                }
            }
            assert!(label.is_some());
        } else {
            for j in 0..children {
                self.node(
                    nodes.iter().map(|n| &n["children"][j]).collect(),
                    hot.iter().map(|n| &n["children"][j]).collect(),
                    tips,
                    false,
                );
            }
        }
        if n.get("joinButton").is_some() {
            self.hint(n);
        }
        if let Some(position) = n.get("flightIndex") {
            write!(self.jsx, "{{cells(records[{position}])}}").unwrap();
        }
        // React Lua treats one child and a children array as different subtrees.
        // Keep the editor in an array when its conditional addon disappears.
        if n["slot"] == "input-group"
            && children == 1
            && n["children"][0]["style"].get("editor").is_some()
        {
            self.jsx.push_str("<React.Fragment/>");
        }
        writeln!(self.jsx, "</{kind}>").unwrap();
    }
}
impl Sheet {
    fn routes(&mut self, groups: &Value) -> Vec<(String, String, String)> {
        let mut list = vec![];
        for (id, g) in groups.as_object().unwrap() {
            let label = example_name(id);
            let steps: Vec<Vec<usize>> = g["steps"]
                .as_array()
                .unwrap()
                .iter()
                .map(|row| {
                    row.as_array()
                        .unwrap()
                        .iter()
                        .map(|item| item["to"].as_u64().unwrap() as usize)
                        .collect()
                })
                .collect();
            let count = steps[0].len();
            let views = g["views"].as_array().unwrap();
            assert_eq!(views.len(), steps.len());
            assert!(steps
                .iter()
                .all(|s| s.len() == count && s.iter().all(|x| *x < views.len())));
            self.tab = 0;
            self.page_select = g.get("select").cloned();
            let start = self.jsx.len();
            writeln!(self.jsx,"<Selection initial={{{}}} vertical={{false}} count={{{count}}} followsFocus={{false}} transitions={{{}}} render={{(i,update)=>",g["initial"],serde_json::to_string(&steps).unwrap()).unwrap();
            self.node(views.iter().collect(), vec![], &[], true);
            assert!(self.page_select.is_none());
            assert_eq!(self.tab, count);
            self.jsx.push_str("}/>");
            list.push((id.clone(), label, self.jsx.split_off(start)));
        }
        list
    }
    // Independent menu subtrees use state zero. Delay element creation until
    // the corresponding result is visible, including its avatar pixels.
    fn suggestion_content(&mut self, node: &Value) -> String {
        let start = self.jsx.len();
        self.jsx.push_str("()=>{const i=0;return <>");
        for child in node["children"].as_array().unwrap() {
            let mut item = child.clone();
            fn align(n: &mut Value) {
                if n["text"] != "" && n["w"][0].as_f64().unwrap_or(0.) > 0. {
                    n["style"]["inlineText"] = Value::Bool(true);
                }
                for c in n["children"].as_array_mut().unwrap() { align(c); }
            }
            align(&mut item);
            self.node(vec![&item],vec![],&[],false);
        }
        self.jsx.push_str("</>;}");
        self.jsx.split_off(start)
    }
    fn joined(&mut self, groups: &Value) {
        let mut list = vec![];
        for (id, g) in groups.as_object().unwrap() {
            let label = example_name(id);
            let dialog = g["dialog"] == true;
            let mut views = g["views"].as_array().unwrap().clone();
            // Joined owns its own layout cell. Browser headroom for opening
            // popups belongs to the capture page, never to the cell's content.
            for view in &mut views {
                view["y"] = Value::from(0);
            }
            if g["fluid"] != true {
                views[0]["capWidth"] = g["cap"].clone();
            }
            let props = if dialog {
                "{order,onSelect}:{order?:number;onSelect:()=>void}"
            } else {
                "{order}:{order?:number}"
            };
            write!(self.jsx,"export function {label}({props}){{const p=tables[React.useContext(Context).mode]();").unwrap();
            if let Some(popover) = g.get("popover") {
                writeln!(
                    self.jsx,
                    "const [choice,choose]=React.useState({});",
                    popover["initial"]
                )
                .unwrap();
            }
            let mut index = "0";
            if let Some(pickers) = g["pickers"].as_array() {
                self.jsx.push_str("const i=0;");
                // Each combination owns two consecutive views (rest and focused).
                let mut stride = 2;
                let mut offsets = vec![];
                for (k, choices) in pickers.iter().enumerate() {
                    let variants = choices.as_array().unwrap();
                    write!(
                        self.jsx,
                        "const [choice{k},setChoice{k}]=React.useState({});const picker{k}=",
                        g["initial"][k]
                    )
                    .unwrap();
                    for (j, variant) in variants.iter().enumerate() {
                        if j > 0 {
                            self.jsx.push(':');
                        }
                        if j + 1 < variants.len() {
                            write!(self.jsx, "choice{k}==={j}?").unwrap();
                        }
                        self.select_body(variant, "undefined", None);
                    }
                    self.jsx.push(';');
                    offsets.push(format!("{stride}*choice{k}"));
                    stride *= variants.len();
                }
                assert_eq!(stride, views.len());
                writeln!(self.jsx, "const layout={};", offsets.join("+")).unwrap();
                index = "layout";
            }
            let root = self.slots.len();
            writeln!(
                self.jsx,
                "return <Joined order={{order}} root={{p[{root}][{index}]}}"
            )
            .unwrap();
            if let Some(numbers) = g.get("numbers") {
                writeln!(self.jsx, "numbers={{{numbers}}} timing={{{}}}", g["timing"]).unwrap();
            }
            if views.len() > 1 {
                self.jsx.push_str(" editors ");
            }
            write!(self.jsx, "render={{focus=>{{const i={index}+focus;return ").unwrap();
            self.node(views.iter().collect(), vec![], &[], false);
            self.jsx.push_str(";}}");
            if let Some(popover) = g.get("popover") {
                let panels = popover["views"].as_array().unwrap();
                let slot = self.slot(&panels.iter().collect::<Vec<_>>(), &[]);
                write!(
                    self.jsx,
                    " popover={{{{gap:{},margin:{},panel:p[{slot}][choice],",
                    popover["gap"], popover["margin"]
                )
                .unwrap();
                if let Some(align) = popover.get("align") {
                    write!(self.jsx, "align:{align},offset:{},", popover["offset"]).unwrap();
                }
                if popover["shared"] == true {
                    assert_eq!(panels.len(), 2);
                    self.jsx
                        .push_str("choose,render:()=>{const i=0;return choice===0?");
                    self.node(vec![&panels[0]["children"][0]], vec![], &[], false);
                    self.jsx.push(':');
                    self.node(vec![&panels[1]["children"][0]], vec![], &[], false);
                } else {
                    self.jsx.push_str("render:(close)=>{const i=choice;return ");
                    self.node(
                        panels.iter().map(|p| &p["children"][0]).collect(),
                        vec![],
                        &[],
                        false,
                    );
                }
                self.jsx.push_str(";}}}");
            }
            if let Some(menu) = g.get("menu") {
                let panel = &menu["panel"];
                let slot = self.slot(&[panel], &[]);
                let spec = if dialog {
                    format!("{{...{},onSelect}}", menu["spec"])
                } else {
                    menu["spec"].to_string()
                };
                writeln!(
                    self.jsx,
                    " spec={{{spec}}} panel={{p[{slot}][0]}} popup={{(i)=>"
                )
                .unwrap();
                assert_eq!(panel["children"].as_array().unwrap().len(), 1);
                self.node(vec![&panel["children"][0]], vec![], &[], false);
                self.jsx.push('}');
                let subs = menu["submenus"].as_array().unwrap();
                if !subs.is_empty() {
                    self.jsx.push_str(" submenus={[");
                    for sub in subs {
                        let panel = &sub["panel"];
                        let slot = self.slot(&[panel], &[]);
                        assert_eq!(panel["children"].as_array().unwrap().len(), 1);
                        writeln!(
                            self.jsx,
                            "{{spec:{},panel:p[{slot}][0],render:(i:number)=>",
                            sub["spec"]
                        )
                        .unwrap();
                        self.node(vec![&panel["children"][0]], vec![], &[], false);
                        self.jsx.push_str("},");
                    }
                    self.jsx.push_str("]}");
                }
            }
            self.jsx.push_str("/>;}\n");
            // The modal owns its menu trigger. Rendering it separately would
            // leave the gallery with a second trigger lacking a destination.
            if !dialog && id != "p-drawer-13" {
                list.push(format!("[{id:?},{label}]"));
            }
        }
        writeln!(self.jsx,"export const joinedExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    fn quantities(&mut self, groups: &Value) {
        let mut list = vec![];
        for (id, g) in groups.as_object().unwrap() {
            let label = example_name(id);
            let root = self.slots.len();
            let cap = g
                .get("cap")
                .map(|v| format!("cap={{{v}}}"))
                .unwrap_or_default();
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();const i=0;return <QuantityScope order={{order}} {cap} height={{p[{root}][0].size.Y.Offset}} specs={{{}}} timing={{{}}}>",g["specs"],g["timing"]).unwrap();
            self.node(vec![&g["view"]], vec![], &[], false);
            self.jsx.push_str("</QuantityScope>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const quantityExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    fn codes(&mut self, groups: &Value) -> Vec<String> {
        let mut list = vec![];
        for (id, g) in groups.as_object().unwrap() {
            let label = format!("OtpField{}", id.strip_prefix("p-otp-field-").unwrap());
            let spec = &g["spec"];
            let mut props = format!(
                "length={{{}}} mask={{{}}} reject={}",
                spec["length"], spec["mask"], spec["reject"]
            );
            for prop in ["expected", "pulse"] {
                if let Some(value) = spec.get(prop) {
                    write!(props, " {prop}={{{value}}}").unwrap();
                }
            }
            for key in ["focus", "invalid"] {
                if let Some(style) = g.get(key) {
                    let cell = serde_json::json!({"style":style,"text":""});
                    write!(props, " {key}={{p[{}][0]}}", self.slot(&[&cell], &[])).unwrap();
                }
            }
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <OtpScope {props} order={{order}} render={{state=>").unwrap();
            let states = g["states"].as_array().unwrap();
            for (state, layouts) in states.iter().enumerate() {
                if state > 0 {
                    self.jsx.push(':');
                }
                if state + 1 < states.len() {
                    write!(self.jsx, "state==={state}?").unwrap();
                }
                let root = self.slots.len();
                writeln!(
                    self.jsx,
                    "<Responsive order={{order}} rules={{p[{root}]}} render={{i=>"
                )
                .unwrap();
                let mut views = layouts.as_array().unwrap().clone();
                for view in &mut views {
                    for child in view["children"].as_array_mut().unwrap() {
                        if child["tag"] == "label" {
                            child["otpLabel"] = Value::Bool(true);
                        }
                    }
                }
                self.node(views.iter().collect(), vec![], &[], false);
                self.jsx.push_str("}/>");
            }
            self.jsx.push_str("}/>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        list
    }
    fn content(&mut self, groups: &Value) {
        let mut list = Vec::new();
        for (id, layouts) in groups.as_object().unwrap() {
            let name = id.strip_prefix("p-").unwrap();
            let label = name
                .split('-')
                .map(|s| s[..1].to_ascii_uppercase() + &s[1..])
                .collect::<String>();
            let panel = if layouts[0]["fold"] == true {
                let panels: Vec<_> = layouts
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|v| &v["foldPanel"])
                    .collect();
                format!("panels={{p[{}]}}", self.slot(&panels, &[]))
            } else {
                String::new()
            };
            let root = self.slots.len();
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <Responsive {panel} order={{order}} rules={{p[{root}]}} render={{i=>").unwrap();
            self.node(
                layouts.as_array().unwrap().iter().collect(),
                vec![],
                &[],
                false,
            );
            self.jsx.push_str("}/>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const contentExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    fn gauges(&mut self, groups: &Value) {
        let mut list = Vec::new();
        for (id, g) in groups.as_object().unwrap() {
            let label = if let Some(n) = id.strip_prefix("p-progress-") {
                format!("Progress{n}")
            } else {
                format!("Meter{}", id.strip_prefix("p-meter-").unwrap())
            };
            let root = self.slots.len();
            writeln!(self.jsx,"export function {label}({{order,width}}:{{order?:number,width?:UDim}}){{const p=tables[React.useContext(Context).mode]();const i=0;return <frame BackgroundTransparency={{1}} LayoutOrder={{order}} Size={{new UDim2(width??new UDim(1,0),p[{root}][0].size.Y)}}>").unwrap();
            self.node(vec![&g["view"]], vec![], &[], false);
            self.jsx.push_str("</frame>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const gaugeExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    fn disclosures(&mut self, groups: &Value) {
        let mut list = vec![];
        for (id, group) in groups.as_object().unwrap() {
            let label = format!("Accordion{}", id.strip_prefix("p-accordion-").unwrap());
            let states = group["states"].as_array().unwrap();
            let views = group["views"].as_array().unwrap();
            let transitions: Vec<_> = states.iter().map(|s| &s["next"]).collect();
            let wrapped = views[0]["slot"] != "accordion";
            let roots = views
                .iter()
                .map(|v| if wrapped { &v["children"][0] } else { v })
                .collect::<Vec<_>>();
            let count = roots[0]["children"].as_array().unwrap().len();
            let gap = &views[0]["style"]["rowGap"];
            let actions = states[0]["count"].as_u64().unwrap();
            let focus = self.slot(&[&group["focus"]], &[]);
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <Selection initial={{0}} vertical followsFocus={{false}} count={{{actions}}} transitions={{{}}} render={{i=><Flow order={{order}} gap={{{gap}}}>",serde_json::to_string(&transitions).unwrap()).unwrap();
            if wrapped {
                self.jsx.push_str("<Flow order={0} gap={0}>");
            }
            for j in 0..count {
                let items = roots.iter().map(|v| &v["children"][j]).collect::<Vec<_>>();
                let open = states.iter().map(|s| &s["open"][j]).collect::<Vec<_>>();
                let expanded = items[open.iter().position(|o| o.as_bool().unwrap()).unwrap()];
                let trigger = &expanded["children"][0]["children"][0];
                let title = &trigger["children"][0];
                let icon = &trigger["children"][1];
                let panel = &expanded["children"][1];
                let body = &panel["children"][0];
                assert_eq!(trigger["slot"], "accordion-trigger");
                assert_eq!(panel["slot"], "accordion-panel");
                assert_eq!(icon["slot"], "accordion-indicator");
                assert_eq!(title["tag"], "#text");
                assert!(body["children"].as_array().unwrap().is_empty());
                let angles = items
                    .iter()
                    .map(|item| {
                        &item["children"][0]["children"][0]["children"][1]["style"]["rotation"]
                    })
                    .collect::<Vec<_>>();
                let mut slot = |v: &Value| self.slot(&[v], &[]);
                let a = slot(expanded);
                let b = slot(trigger);
                let c = slot(panel);
                let d = slot(body);
                let t = slot(title);
                let g = slot(icon);
                writeln!(self.jsx,"<Disclosure key='Item{}' order={{{j}}} open={{{}[i]}} item={{p[{a}][0]}} trigger={{p[{b}][0]}} panel={{p[{c}][0]}} content={{p[{d}][0]}} line={{{}}} padding={{{}}}>
 <Target name='Trigger' focusRule={{p[{focus}][0]}} index={{{j}}} s={{p[{b}][0]}}><Region name='Title' s={{p[{t}][0]}}/><Chevron icon={{p[{g}][0]}} angle={{{}[i]}}/></Target></Disclosure>",j+1,serde_json::to_string(&open).unwrap(),body["style"]["line"],body["style"]["pb"],serde_json::to_string(&angles).unwrap()).unwrap();
            }
            if wrapped {
                let footer = &views[0]["children"][1];
                let button = &footer["children"][0];
                assert_eq!(button["slot"], "button");
                let btn = self.slot(&[button], &[&button["hover"]]);
                let status = self.slot(
                    &views
                        .iter()
                        .map(|v| &v["children"][1]["children"][1])
                        .collect::<Vec<_>>(),
                    &[],
                );
                writeln!(self.jsx,"</Flow><Flow order={{1}} gap={{{}}}><Target name='Action' order={{0}} index={{{count}}} s={{p[{btn}][0]}}/><Region name='Status' order={{1}} s={{p[{status}][i]}}/></Flow>",footer["style"]["rowGap"]).unwrap();
            }
            self.jsx.push_str("</Flow>}/>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const accordionExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
}
impl Sheet {
    fn check_groups(&mut self, groups: &Value) {
        let mut list = vec![];
        for (id, group) in groups.as_object().unwrap() {
            let label = example_name(id);
            let count = group["info"].as_array().unwrap().len();
            let mut machine = String::new();
            for state in group["states"].as_array().unwrap() {
                let row = state["next"].as_array().unwrap();
                assert_eq!(row.len(), count);
                for v in std::iter::once(&state["view"]).chain(row) {
                    let cell = v.as_u64().unwrap();
                    assert!(cell <= 65535);
                    write!(machine, "{cell:04x}").unwrap();
                }
            }
            self.tab = 0;
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <Selection initial={{0}} vertical={{false}} followsFocus={{false}} count={{{count}}} machine={machine:?} render={{i=>").unwrap();
            self.node(
                group["views"].as_array().unwrap().iter().collect(),
                vec![],
                &[],
                true,
            );
            assert_eq!(self.tab, count);
            self.jsx.push_str("}/>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const checkExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    fn groups(&mut self, groups: &Value, radio: bool) {
        let mut list = vec![];
        for (id, group) in groups.as_object().unwrap() {
            let label = example_name(id);
            let states = group["states"].as_array().unwrap();
            let transitions: Vec<_> = states.iter().map(|s| &s["next"]).collect();
            let count = group["navigation"].as_array().unwrap().len();
            // The shared surface binds text, size and position. Require identical
            // paint and typography across every payload before reusing it.
            let tips = group["tips"].as_array().unwrap();
            let paint = |tip: &Value| {
                let mut style = tip["style"].clone();
                let properties = style.as_object_mut().unwrap();
                for key in ["width", "height", "right", "bottom", "durations"] {
                    properties.remove(key);
                }
                style
            };
            let shared = if tips.len() > 1
                && tips.iter().all(|tip| {
                    tip["hint"]["timeout"].as_f64().unwrap_or_default() > 0.
                        && tip["hint"] == tips[0]["hint"]
                        && paint(tip) == paint(&tips[0])
                }) {
                " sharedHint"
            } else {
                ""
            };
            self.tab = 0;
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <Selection{shared} initial={{0}} vertical={{{}}} followsFocus={{{radio}}} count={{{count}}} navigation={{{}}} transitions={{{}}} render={{i=>",group["vertical"],group["navigation"],serde_json::to_string(&transitions).unwrap()).unwrap();
            self.node(
                group["views"].as_array().unwrap().iter().collect(),
                vec![],
                group["tips"].as_array().unwrap(),
                true,
            );
            assert_eq!(self.tab, count);
            self.jsx.push_str("}/>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        let family = if radio { "radio" } else { "group" };
        writeln!(self.jsx,"export const {family}Examples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
}
pub fn compile(particles: &Value) {
    let toolbar: Value = serde_json::from_str(&fs::read_to_string("dist/toolbar.json").unwrap()).unwrap();
    let files: Value = serde_json::from_str(&fs::read_to_string("dist/file-input.json").unwrap()).unwrap();
    let combos: Value =
        serde_json::from_str(&fs::read_to_string("dist/combobox.json").unwrap()).unwrap();
    let completions: Value =
        serde_json::from_str(&fs::read_to_string("dist/autocomplete.json").unwrap()).unwrap();
    let selects: Value =
        serde_json::from_str(&fs::read_to_string("dist/selects.json").unwrap()).unwrap();
    let commands: Value =
        serde_json::from_str(&fs::read_to_string("dist/commands.json").unwrap()).unwrap();
    let content: Value =
        serde_json::from_str(&fs::read_to_string("dist/content.json").unwrap()).unwrap();
    let gauges: Value =
        serde_json::from_str(&fs::read_to_string("dist/gauges.json").unwrap()).unwrap();
    let sliders: Value =
        serde_json::from_str(&fs::read_to_string("dist/sliders.json").unwrap()).unwrap();
    let checks: Value =
        serde_json::from_str(&fs::read_to_string("dist/check-groups.json").unwrap()).unwrap();
    let radios: Value =
        serde_json::from_str(&fs::read_to_string("dist/radios.json").unwrap()).unwrap();
    let groups: Value =
        serde_json::from_str(&fs::read_to_string("dist/toggle-groups.json").unwrap()).unwrap();
    let binaries: Value =
        serde_json::from_str(&fs::read_to_string("dist/binary.json").unwrap()).unwrap();
    let disclosures: Value =
        serde_json::from_str(&fs::read_to_string("dist/disclosures.json").unwrap()).unwrap();
    let modes: Value =
        serde_json::from_str(&fs::read_to_string("dist/tabs.json").unwrap()).unwrap();
    let joined: Value =
        serde_json::from_str(&fs::read_to_string("dist/joined.json").unwrap()).unwrap();
    let routes: Value =
        serde_json::from_str(&fs::read_to_string("dist/routes.json").unwrap()).unwrap();
    let actions: Value =
        serde_json::from_str(&fs::read_to_string("dist/actions.json").unwrap()).unwrap();
    let flights: Value =
        serde_json::from_str(&fs::read_to_string("dist/flights.json").unwrap()).unwrap();
    let mut joined_common = None;
    let mut layouts = [None, None];
    let mut joined_imports=String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {Region,Selection,Target,Indicator,Hint} from '../Selection';\nimport {Editor,FieldLabel} from '../Editor';\nimport {NativeSelect} from '../NativeSelect';\nimport {TableViewport,TableBand,TableCheck,FlightGrid,SortHeading,PageStep} from '../TableParts';\nimport {AvatarPhoto} from '../AvatarPhoto';\nimport {DisplayButton} from '../Responsive';\nimport {Crumb,Joined,JoinedButton,JoinedToggle,JoinedLine,MenuRow,MenuIndicator,JoinedNumber} from '../Joined';\n");
    let quantities: Value =
        serde_json::from_str(&fs::read_to_string("dist/numbers.json").unwrap()).unwrap();
    let codes: Value = serde_json::from_str(&fs::read_to_string("dist/otp.json").unwrap()).unwrap();
    let cards: Value =
        serde_json::from_str(&fs::read_to_string("dist/cards.json").unwrap()).unwrap();
    let fields: Value =
        serde_json::from_str(&fs::read_to_string("dist/fields.json").unwrap()).unwrap();
    let mut imports=String::from("import React from '@rbxts/react';\nimport { Context } from '../shared';\nimport {TableViewport,TableBand,TableCheck} from '../TableParts';\nimport {ScrollBox} from '../ScrollBox';\nimport {Responsive,DisplayButton,FoldBox,FoldArrow} from '../Responsive';\nimport {Gauge} from '../Gauge';\nimport {RangeScope,RangeButton,RangeTrack,RangeReadout,RangeNumber,RangeBar,RangeSubmit} from '../Range';\nimport {Selection,Region,Target,Indicator,GroupDivider,Submit} from '../Selection';\nimport {Disclosure,Flow,Chevron} from '../Disclosure';\nimport {Binary,Hit,Track,Thumb} from '../Binary';\n");
    let calendars: Value =
        serde_json::from_str(&fs::read_to_string("dist/calendars.json").unwrap()).unwrap();
    let toasts: Value =
        serde_json::from_str(&fs::read_to_string("dist/toasts.json").unwrap()).unwrap();
    let mut toast_plans = serde_json::Map::new();
    let mut toast_common = None;
    let mut toast_imports=String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {ToastDemo,ToastPlan,useMessage} from '../ToastDemo';\n");
    let mut calendar_plans = serde_json::Map::new();
    let mut calendar_common = None;
    let mut calendar_imports=String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {DateGrid,CalendarPlan} from '../DateGrid';\nimport {Region} from '../Selection';\nimport {Editor,FieldLabel} from '../Editor';\n");
    let mut avatar_common = None;
    let mut avatar_imports=String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {Region,Hint} from '../Selection';\nimport {AvatarPhoto} from '../AvatarPhoto';\nimport {ActionExample,ActionButton} from '../ActionExample';\n");
    let mut action_common = None;
    let mut action_imports=String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {ActionExample,ActionButton,MotionIcon} from '../ActionExample';\nimport {SkeletonStrip,Reveal} from '../Skeleton';\nimport {AvatarPhoto} from '../AvatarPhoto';\nimport {Region,Spinner,Hint,HintGroup} from '../Selection';\n");
    imports.push_str("import {Hint,HintGroup} from '../Selection';\n");
    let mut field_common = None;
    let mut field_imports=String::from("import React from '@rbxts/react';\nimport {Context} from '../shared';\nimport {Region,Spinner,Hint} from '../Selection';\nimport {Responsive} from '../Responsive';\nimport {QuantityScope,QuantityGroup,QuantityLabel,QuantityInput,QuantityButton,QuantitySubmit} from '../Quantity';\nimport {OtpScope,OtpLabel,OtpCell} from '../Otp';\nimport {FieldScope,useRegistration,Editor,FieldLabel,FieldAction,FieldCopy,FieldCounter,ValidityOutput,PopoverScope} from '../Editor';\nimport {StrengthBar} from '../Gauge';\n");
    field_imports.push_str("import {InlineLink} from '../Joined';\n");
    field_imports.push_str("import {NativeSelect} from '../NativeSelect';\n");
    field_imports.push_str("import {CompiledToolbar,ToolbarAction} from '../CompiledToolbar';\nimport {FileInput} from '../FileInput';\nimport {AvatarPhoto} from '../AvatarPhoto';\n");
    let mut picker_imports = String::from("import React from '@rbxts/react';\nimport { Context } from '../shared';\nimport {Region} from '../Selection';\n");
    picker_imports.push_str(
        "import {Palette,PalettePart} from '../Palette';\nimport {Spinner} from '../Selection';\n",
    );
    picker_imports.push_str("import {NativeSelect} from '../NativeSelect';\n");
    picker_imports.push_str(
        "import {AvatarPhoto} from '../AvatarPhoto';\nimport {Completion} from '../Completion';\nimport {MultiChoice} from '../MultiChoice';\n",
    );
    let mut common = None;
    let mut picker_common = None;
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
        {
            let mut sheet = Sheet::default();
            sheet.select_arrows = selects[mode]["p-select-13"].clone();
            sheet.cards(&cards[mode]);
            sheet.toolbar(&toolbar[mode]["p-toolbar-1"]);
            let file = &files[mode]["p-input-5"]["base"];
            let base = sheet.slot(&[file], &[]);
            let button = sheet.slot(&[&file["children"][0]], &[]);
            let value = sheet.slot(&[&file["children"][1]], &[]);
            writeln!(sheet.jsx,"export function Input5({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return <FileInput order={{order}} base={{p[{base}][0]}} button={{p[{button}][0]}} value={{p[{value}][0]}}/>;}}").unwrap();
            let mut fields_list = vec![];
            let mut entries = fields[mode].as_object().unwrap().iter().collect::<Vec<_>>();
            for (id, example) in particles[mode].as_object().unwrap() {
                if let Some(children) = example["viewport"]["children"][0]["children"].as_array() {
                    for embedded in children.iter().filter_map(|c| c.get("composerPlan")) {
                        entries.push((id, embedded));
                    }
                }
            }
            entries.sort_by_key(|(id, _)| {
                let (family, num) = id.rsplit_once('-').unwrap();
                (family, num.parse::<usize>().unwrap())
            });
            for (id, group) in entries {
                let (family, num) = id.rsplit_once('-').unwrap();
                let embedded = fields[mode].get(id).is_none();
                let label = if embedded {
                    let component = id.split('-').map(|s| s[..1].to_uppercase() + &s[1..]).collect::<String>();
                    format!("{component}Editor")
                } else {format!(
                    "{}{num}",
                    match family {
                        "p-composer" => "Composer",
                        "p-input" => "Input",
                        "p-textarea" => "Textarea",
                        "p-input-group" => "InputGroup",
                        "p-group" => "Group",
                        "p-field" => "Field",
                        "p-form" => "Form",
                        "p-fieldset" => "Fieldset",
                        _ => panic!("unknown family {family}"),
                    }
                )};
                let mut props = format!("plan={}", group["plan"]);
                if let Some(strength) = group.get("strength") {
                    props.push_str(&sheet.strength_props(strength));
                }
                if let Some(width) = group.get("maxWidth") {
                    let mut intrinsic = group["views"][0].clone();
                    intrinsic["w"] = serde_json::json!([0, width]);
                    let cap = sheet.slot(&[&intrinsic], &[]);
                    write!(props, " maxWidth={{p[{cap}][0].size.X.Offset}}").unwrap();
                }
                for prop in ["limit", "remaining", "delay"] {
                    if let Some(v) = group.get(prop) {
                        write!(props, " {prop}={{{v}}}").unwrap();
                    }
                }
                if group["plan"] == "composer" {
                    let expanded = sheet.slot(&[&group["views"][4]], &[]);
                    write!(props, " expandedHeight={{p[{expanded}][0].size.Y.Offset}}").unwrap();
                    if let Some(menus) = group["menus"].as_array() {
                        props.push_str(" menus={[");
                        for (menu_index, menu) in menus.iter().enumerate() {
                            // Keep compiled search results out of the render path.
                            if let Some(lookup) = menu.get("lookup") {
                                let name = format!("{label}Lookup{menu_index}");
                                let mut unique = std::collections::BTreeMap::new();
                                let mut matches = Vec::new();
                                let mut keys = std::collections::BTreeMap::new();
                                for (query, rows) in lookup.as_object().unwrap() {
                                    let index = unique.entry(rows.to_string()).or_insert_with(|| {
                                        matches.push(rows);
                                        matches.len() - 1
                                    });
                                    keys.insert(query, *index);
                                }
                                writeln!(sheet.jsx, "let {name}Cache:{{keys:Record<string,number>,matches:number[][]}}|undefined;function {name}(){{return {name}Cache??({name}Cache={{keys:{},matches:{}}});}}",
                                    serde_json::to_string(&keys).unwrap(),
                                    serde_json::to_string(&matches).unwrap()
                                ).unwrap();
                            }
                            let footer = menu.get("footer").map(|node|sheet.suggestion_content(node));
                            let bodies = menu["rows"].as_array().unwrap().iter().map(|row|
                                row.get("body").map(|node|sheet.suggestion_content(node))
                            ).collect::<Vec<_>>();
                            let mut rule =
                                |node: &Value| format!("p[{}][0]", sheet.slot(&[node], &[]));
                            let mut panel = menu["surface"].clone();
                            panel["scrollbar"] = menu["scrollbar"].clone();
                            let surface = rule(&panel);
                            let idle = rule(&menu["idle"]);
                            let hot = rule(&menu["hot"]);
                            write!(props, "{{surface:{surface},idle:{idle},hot:{hot},height:{idle}.size.Y.Offset,max:{surface}.size.Y.Offset,scrollbar:{surface}.scrollbar!,").unwrap();
                            if let Some(content) = footer {
                                let mut strip = menu["footer"].clone();
                                strip["partial"] = Value::Bool(true);
                                let footer = rule(&strip);
                                write!(props, "footer:{footer},footerContent:{content},spacing:{},sections:[", menu["spacing"]).unwrap();
                                for section in menu["sections"].as_array().unwrap(){
                                    let mut heading=section.clone();
                                    heading["style"]["inlineText"]=Value::Bool(true);
                                    write!(props,"{},",rule(&heading)).unwrap();
                                }
                                props.push_str("],");
                            }
                            for key in ["trigger", "prefix", "gap", "inset"] {
                                write!(props, "{key}:{},", menu[key]).unwrap();
                            }
                            if menu.get("lookup").is_some() {
                                write!(props, "lookup:{label}Lookup{menu_index}(),").unwrap();
                            }
                            if let Some(loading) = menu.get("loading") {
                                let panel = rule(&loading["panel"]);
                                let label = rule(&loading["label"]);
                                let spinner = rule(&loading["spinner"]);
                                write!(props, "loading:{{panel:{panel},label:{label},spinner:{spinner},delay:{},period:{}}},", loading["delay"], loading["period"]).unwrap();
                            }
                            // Roblox string.lower is ASCII-only. Compile the accent folds
                            // actually used by this menu from the browser search labels.
                            let mut folds = std::collections::BTreeMap::new();
                            for row in menu["rows"].as_array().unwrap() {
                                let label = row["label"].as_str().unwrap();
                                let search = row["search"].as_str().unwrap();
                                assert_eq!(label.chars().count(), search.chars().count());
                                for (ch, plain) in label.chars().zip(search.chars()) {
                                    if !ch.is_ascii() && ch != plain {
                                        folds.insert(ch.to_uppercase().to_string(), plain);
                                        folds.insert(ch.to_lowercase().to_string(), plain);
                                    }
                                }
                            }
                            write!(
                                props,
                                "folds:{},rows:[",
                                serde_json::to_string(&folds.into_iter().collect::<Vec<_>>())
                                    .unwrap()
                            )
                            .unwrap();
                            for (row,body) in menu["rows"].as_array().unwrap().iter().zip(bodies) {
                                let layers = row["layers"]
                                    .as_array()
                                    .unwrap()
                                    .iter()
                                    .map(&mut rule)
                                    .collect::<Vec<_>>()
                                    .join(",");
                                let mut extra = String::new();
                                if let Some(chip) = row.get("chip") {
                                    let surface = rule(&chip["surface"]);
                                    let icon = chip.get("icon").map(&mut rule).unwrap_or_else(|| "undefined".to_owned());
                                    let label = rule(&chip["label"]);
                                    write!(extra, "chip:{{surface:{surface},icon:{icon},label:{label}}},").unwrap();
                                }
                                if let Some(body) = body {
                                    let base = rule(&row["body"]);
                                    write!(extra, "content:{body},height:{base}.size.Y.Offset,group:{},tag:{},",row["group"],row["kind"]=="tag").unwrap();
                                }
                                for key in ["insert", "description"] {
                                    if let Some(value) = row.get(key) {
                                        write!(extra, "{key}:{},", text_literal(value)).unwrap();
                                    }
                                }
                                write!(
                                    props,
                                    "{{{extra}label:{},search:{},layers:[{layers}]}},",
                                    text_literal(&row["label"]),
                                    text_literal(&row["search"])
                                )
                                .unwrap();
                            }
                            props.push_str("]},");
                        }
                        props.push_str("]}");
                    }
                    for attr in ["prefix", "attachment"] {
                        if let Some(value) = group.get(attr) {
                            write!(props, " {attr}={}", text_literal(value)).unwrap();
                        }
                    }
                }
                let height_key = if group["views"][0]["flow"]["stretch"] == true {
                    "minHeight!"
                } else {
                    "size.Y.Offset"
                };
                if let Some(form) = group.get("form") {
                    let states = group["count"].as_u64().unwrap() as usize + 1;
                    let heights = group["views"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .step_by(states)
                        .map(|view| {
                            let slot = sheet.slot(&[view], &[]);
                            format!("p[{slot}][0].{height_key}")
                        })
                        .collect::<Vec<_>>()
                        .join(",");
                    write!(
                        props,
                        " form={{{{delay:{},parts:{},heights:[{heights}]}}}}",
                        form["delay"],
                        text_literal(&form["parts"])
                    )
                    .unwrap();
                }
                if let Some(messages) = group.get("messages").filter(|_| group["plan"] == "validity") {
                    let heights = group["views"].as_array().unwrap().iter().step_by(2).map(|view| {
                        let slot = sheet.slot(&[view], &[]);
                        format!("p[{slot}][0].size.Y.Offset")
                    }).collect::<Vec<_>>().join(",");
                    write!(props, " validity={{{{messages:{messages},heights:[{heights}]}}}}").unwrap();
                }
                if group["plan"] == "email" {
                    let error = sheet.slot(&[&group["views"][2]], &[]);
                    write!(props, " invalidHeight={{p[{error}][0].size.Y.Offset}}").unwrap();
                }
                write!(sheet.jsx,"export function {label}({{order,width}}:{{order?:number,width?:UDim}}){{const p=tables[React.useContext(Context).mode]();").unwrap();
                if group["plan"] == "registration" {
                    fn picker(n: &Value) -> Option<&Value> {
                        n.get("embedded").or_else(|| n["children"].as_array()?.iter().find_map(picker))
                    }
                    let mut select = picker(&group["views"][0]).unwrap().clone();
                    select["rolePicker"] = Value::Bool(true);
                    write!(sheet.jsx, "const registration=useRegistration({},{});const i=0;const picker=", text_literal(&group["roles"]), text_literal(&group["newsletters"])).unwrap();
                    sheet.select_body(&select, "undefined", None);
                    sheet.jsx.push(';');
                    props.push_str(" registration={registration}");
                }
                writeln!(sheet.jsx,"return <FieldScope {props} width={{width}} order={{order}} height={{p[{}][0].{height_key}}} render={{(i,variant)=>",sheet.slots.len()).unwrap();
                let views = group["views"].as_array().unwrap();
                let states = group["count"].as_u64().unwrap() as usize + 1;
                assert_eq!(views.len() % states, 0);
                for (v, chunk) in views.chunks(states).enumerate() {
                    if v > 0 {
                        sheet.jsx.push(':');
                    }
                    if (v + 1) * states < views.len() {
                        write!(sheet.jsx, "variant==={v}?").unwrap();
                    }
                    sheet.node(chunk.iter().collect(), vec![], &[], false);
                }
                sheet.jsx.push_str("}/>;}\n");
                if !embedded { fields_list.push(format!("[{id:?},{label}]")); }
            }
            for (id, example) in particles[mode].as_object().unwrap() {
                if let Some(surface) = example.get("popover") {
                    let number = id.strip_prefix("p-popover-").unwrap();
                    let trigger = &example["trigger"];
                    let hot = serde_json::json!({"style":trigger["hot"]});
                    let button = sheet.slot(&[trigger], &[&hot]);
                    let popup = sheet.slot(&[surface], &[]);
                    let mut views = vec![&surface["children"][0]];
                    if let Some(focused) = example.get("focusedPanel") {
                        views.push(&focused["children"][0]);
                    }
                    writeln!(sheet.jsx,"export function PPopover{number}(){{const p=tables[React.useContext(Context).mode]();return <PopoverScope button={{p[{button}][0]}} surface={{p[{popup}][0]}} gap={{{}}} margin={{{}}} autoFocus={{{}}} render={{i=>",surface["gap"],surface["margin"],views.len()>1).unwrap();
                    sheet.node(views, vec![], &[], false);
                    sheet.jsx.push_str("}/>;}\n");
                    continue;
                }
                let branches = example["branches"]
                    .as_array()
                    .map(Vec::as_slice)
                    .unwrap_or_else(|| std::slice::from_ref(example));
                for (index, branch) in branches.iter().enumerate() {
                    let Some((panel, form)) = super::particles::form_panel(id, index, branch)
                    else {
                        continue;
                    };
                    let views = form["views"].as_array().unwrap();
                    // A growing root stores its intrinsic height independently of
                    // the relative UDim offset, which can be zero.
                    let height_key = if views[0]["flow"]["stretch"] == true {
                        "minHeight!"
                    } else {
                        "size.Y.Offset"
                    };
                    writeln!(sheet.jsx,"export function {panel}({{order}}:{{order:number}}){{const p=tables[React.useContext(Context).mode]();return <FieldScope plan=\"plain\" initialFocus={{{}}} order={{order}} height={{p[{}][0].{height_key}}} render={{i=>",form["initialFocus"].as_i64().unwrap(),sheet.slots.len()).unwrap();
                    sheet.node(views.iter().collect(), vec![], &[], false);
                    sheet.jsx.push_str("}/>;}\n");
                }
            }
            sheet.quantities(&quantities[mode]);
            let otp_list = sheet.codes(&codes[mode]);
            writeln!(sheet.jsx,"export const otpExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",otp_list.join(",")).unwrap();
            writeln!(sheet.jsx,"export const fieldExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",fields_list.join(",")).unwrap();
            emit_sheet("field", mode, sheet, &mut field_common, &mut field_imports);
        }
        sheet.disclosures(&disclosures[mode]);
        sheet.binaries(&binaries[mode]);
        sheet.groups(&groups[mode], false);
        sheet.groups(&radios[mode], true);
        sheet.check_groups(&checks[mode]);
        sheet.sliders(&sliders[mode]);
        sheet.gauges(&gauges[mode]);
        sheet.content(&content[mode]);
        let mut toast = Sheet::default();
        toast_plans.insert(mode.clone(), toast.toasts(&toasts[mode]));
        emit_sheet("toast", mode, toast, &mut toast_common, &mut toast_imports);
        let mut calendar = Sheet::default();
        calendar_plans.insert(mode.clone(), calendar.calendars(&calendars[mode]));
        emit_sheet(
            "calendar",
            mode,
            calendar,
            &mut calendar_common,
            &mut calendar_imports,
        );
        let mut avatars = Sheet::default();
        avatars.actions(&actions[mode], true);
        emit_sheet(
            "avatar",
            mode,
            avatars,
            &mut avatar_common,
            &mut avatar_imports,
        );
        let mut buttons = Sheet::default();
        buttons.actions(&actions[mode], false);
        emit_sheet(
            "action",
            mode,
            buttons,
            &mut action_common,
            &mut action_imports,
        );
        emit_sheet("selection", mode, sheet, &mut common, &mut imports);
        let mut sheet = Sheet::default();
        sheet.commands(&commands[mode]);
        sheet.select_arrows = selects[mode]["p-select-13"].clone();
        sheet.selects(&selects[mode]);
        sheet.autocomplete(&completions[mode], "Autocomplete");
        sheet.autocomplete(&combos[mode], "Combobox");
        emit_sheet(
            "picker",
            mode,
            sheet,
            &mut picker_common,
            &mut picker_imports,
        );
        let mut sheet = Sheet::default();
        sheet.select_arrows = selects[mode]["p-select-13"].clone();
        sheet.joined(&joined[mode]);
        // Responsive utilities can remove a child entirely. Share JSX
        // between themes, but preserve the distinct breakpoint trees.
        let mut tree = sheet.routes(&routes[mode]);
        tree.extend(sheet.flights(&flights[mode]));
        let current = &mut layouts[usize::from(mode.ends_with("compact"))];
        assert_eq!(current.get_or_insert_with(|| tree.clone()), &tree);
        emit_sheet(
            "cluster",
            mode,
            sheet,
            &mut joined_common,
            &mut joined_imports,
        );
        names.push(mode.as_str());
    }
    let [Some(wide), Some(compact)] = layouts else {
        panic!("Missing layout mode")
    };
    assert_eq!(wide.len(), compact.len());
    let mut list = vec![];
    let mut flight_list = vec![];
    let body = joined_common.as_mut().unwrap();
    for ((id, name, desktop), (key, _, phone)) in wide.into_iter().zip(compact) {
        assert_eq!(id, key);
        writeln!(body,"export function {name}({{order}}:{{order?:number}}){{const mode=React.useContext(Context).mode;const p=tables[mode]();return mode==='lightcompact'||mode==='darkcompact'?({phone}):({desktop});}}").unwrap();
        let target = if id.starts_with("p-table-") {
            &mut flight_list
        } else {
            &mut list
        };
        target.push(format!("[{id:?},{name}]"));
    }
    writeln!(
        body,
        "export const flightExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",
        flight_list.join(",")
    )
    .unwrap();
    writeln!(
        body,
        "export const routeExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",
        list.join(",")
    )
    .unwrap();
    writeln!(
        calendar_imports,
        "const plans:Record<string,Record<string,CalendarPlan>>={};",
        Value::Object(calendar_plans)
    )
    .unwrap();
    writeln!(
        toast_imports,
        "const plans:Record<string,Record<string,ToastPlan>>={};",
        Value::Object(toast_plans)
    )
    .unwrap();
    for (file, mut header, body) in [
        ("toasts", toast_imports, toast_common),
        ("calendars", calendar_imports, calendar_common),
        ("joined", joined_imports, joined_common),
        ("selections", imports, common),
        ("avatars", avatar_imports, avatar_common),
        ("actions", action_imports, action_common),
        ("fields", field_imports, field_common),
        ("pickers", picker_imports, picker_common),
    ] {
        writeln!(
            header,
            "const tables: Record<string,()=>ReturnType<typeof darkwide>>={{ {} }};",
            names.join(",")
        )
        .unwrap();
        fs::write(
            format!("src/components/generated/{file}.tsx"),
            header + &body.unwrap(),
        )
        .unwrap();
    }
}

// Separate families keep generated modules below Luau's local register limit.
fn emit_sheet(
    prefix: &str,
    mode: &str,
    sheet: Sheet,
    common: &mut Option<String>,
    imports: &mut String,
) {
    assert_eq!(common.get_or_insert(sheet.jsx.clone()), &sheet.jsx);
    writeln!(imports, "import {{ {mode} }} from './{prefix}{mode}';").unwrap();
    let mut src=format!("import type {{ Rule }} from '../Selection';\nlet cache: Rule[][]|undefined;\nexport function {mode}():Rule[][]{{if(cache)return cache;const m:number[][][]=[{}];const r=new Array<Rule>({});\n{}\ncache=[\n",sheet.masks.join(","),sheet.ids.len(),sheet.rules);
    for row in &sheet.slots {
        let entries = row.iter().map(|i| format!("r[{i}]")).collect::<Vec<_>>();
        writeln!(src, "[{}],", entries.join(",")).unwrap();
    }
    src.push_str("];return cache;}\n");
    fs::write(format!("src/components/generated/{prefix}{mode}.ts"), src).unwrap();
}
