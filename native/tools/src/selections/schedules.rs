use super::*;

fn children(n: &Value) -> &[Value] {
    n["children"].as_array().unwrap()
}

impl Sheet {
    fn schedule_rule(&mut self, n: &Value) -> String {
        let mut node = n.clone();
        node["partial"] = true.into();
        if node["slot"] == "switch" {
            node["style"]["radius"] = (node["style"]["height"].as_f64().unwrap() / 2.).into();
        }
        if node["slot"] == "separator" {
            node["style"]["bg"] = node["style"]["before"].clone();
        }
        if node["tag"] == "#text"
            || node["tag"] == "p"
            || (node["tag"] == "span" && node["text"] != "")
        {
            node["style"]["inlineText"] = true.into();
        }
        format!("p[{}][0]", self.slot(&[&node], &[]))
    }

    // Emit the actual range subtree, retaining group separators, labels and
    // icons. Only the two value slots and their actions vary per repetition.
    fn range_node(&mut self, n: &Value, field: Option<&str>, count: &mut usize) {
        if n["tag"] == "input" {
            return;
        }
        let name = n["slot"].as_str().unwrap();
        let mut value = field;
        let action = match name {
            "combobox-trigger" => {
                let key = ["start", "finish"][*count];
                *count += 1;
                value = Some(key);
                Some(key)
            }
            "tooltip-trigger" => Some("remove"),
            _ => None,
        };
        let mut rule = self.schedule_rule(n);
        if let Some(key) = value {
            if n["text"] != "" {
                rule = format!("{{...{rule},text:range.{key}}}");
            }
        }
        writeln!(self.jsx, "<Region name={name:?} s={{{rule}}}>").unwrap();
        for c in children(n) {
            self.range_node(c, value, count);
        }
        if let Some(action) = action {
            writeln!(
                self.jsx,
                "<ScheduleHit name={action:?} run={{node=>activate({action:?},node)}}/>"
            )
            .unwrap();
        }
        self.jsx.push_str("</Region>\n");
    }

    fn week(&mut self, id: &str, view: &Value) {
        let popup = view["popups"].as_object().unwrap();
        let mut rules = Vec::new();
        for (key, node) in popup {
            // CSS opacity composites the entire button over the popup once.
            // Native text and strokes otherwise blend over an already faded fill.
            let mut rule = node.clone();
            if key == "applyDisabled" {
                let s = &mut rule["style"];
                let opacity = s["opacity"].as_f64().unwrap();
                let bg = &popup["copy"]["style"]["bg"];
                let flatten = |color: &mut Value| {
                    assert_eq!(color[3], 255);
                    for i in 0..3 {
                        let a = color[i].as_f64().unwrap();
                        let b = bg[i].as_f64().unwrap();
                        color[i] = ((a - b) * opacity + b).round().into();
                    }
                };
                flatten(&mut s["bg"]);
                flatten(&mut s["text"]);
                for edge in s["edge"].as_array_mut().unwrap() {
                    flatten(edge);
                }
                s["opacity"] = 1.into();
            }
            rules.push(format!("{key}:{}", self.schedule_rule(&rule)));
            if let Some(gap) = node.get("gap") {
                rules.push(format!("{key}Gap:{gap}"));
            }
        }
        let popup = rules.join(",");
        let days = children(view);
        let label = example_name(id);
        let mut rows = Vec::new();
        for d in days {
            let [head, body] = children(d) else {
                panic!("schedule row")
            };
            let text = children(head).iter().find(|c| c["tag"] == "#text").unwrap();
            rows.push(format!(
                "[{},{},{},{}]",
                self.schedule_rule(d),
                self.schedule_rule(head),
                self.schedule_rule(text),
                self.schedule_rule(body)
            ));
        }
        let mut tracks = Vec::new();
        let mut buttons = Vec::new();
        for index in [0, 5] {
            let track = &children(&children(&days[index])[0])[0];
            assert_eq!(track["slot"], "switch");
            tracks.push(format!(
                "[{},{}]",
                self.schedule_rule(track),
                self.schedule_rule(&children(track)[0])
            ));
            let actions = &children(&children(&days[index])[1])[1];
            let mut rules = vec![self.schedule_rule(actions)];
            for b in children(actions) {
                let mut icon = children(b)[0].clone();
                icon["style"]["opacity"] = (icon["style"]["opacity"].as_f64().unwrap()
                    * b["style"]["opacity"].as_f64().unwrap())
                .into();
                rules.push(self.schedule_rule(b));
                rules.push(self.schedule_rule(&icon));
            }
            buttons.push(format!("[{}]", rules.join(",")));
        }
        let list = &children(&children(&days[1])[1])[0];
        let empty = &children(&children(&days[5])[1])[0];
        let unavailable = self.schedule_rule(&children(empty)[0]);
        let column = self.schedule_rule(list);
        let blank = self.schedule_rule(empty);
        let second = self.schedule_rule(&children(list)[1]);
        writeln!(self.jsx,"export function {label}(props:WeekProps){{const p=useTable();return <ScheduleWeek {{...props}} popup={{{{{popup}}}}} rows={{[{}]}} tracks={{[{}]}} buttons={{[{}]}} unavailable={{{unavailable}}} column={{{column}}} blank={{{blank}}} second={{{second}}} renderRange={{(range,activate)=>",rows.join(","),tracks.join(","),buttons.join(",")).unwrap();
        let mut count = 0;
        self.range_node(&children(list)[0], None, &mut count);
        assert_eq!(count, 2);
        self.jsx.push_str("}/>;}\n");
    }
}

pub(crate) fn compile(data: &Value) {
    let mut header=String::from("import React from '@rbxts/react';\nimport {BelowMd,Context} from '../shared';\nimport {Region} from '../Selection';\nimport {ScheduleWeek,ScheduleHit,WeekProps} from '../ScheduleWeek';\n");
    let mut common = None;
    let mut modes = Vec::new();
    let mut ids = Vec::new();
    for (mode, views) in data["views"].as_object().unwrap() {
        let mut sheet = Sheet::default();
        ids.clear();
        for (id, view) in views.as_object().unwrap() {
            sheet.week(id, view);
            ids.push(format!("[{id:?},{}]", example_name(id)));
        }
        emit_sheet("schedule", mode, sheet, &mut common, &mut header);
        modes.push(mode.as_str());
    }
    writeln!(
        header,
        "const tables:Record<string,()=>ReturnType<typeof darkwide>>={{{}}};",
        modes.join(",")
    )
    .unwrap();
    header.push_str("function useTable(){const mode=React.useContext(Context).mode;const medium=React.useContext(BelowMd);return tables[medium&&mode.sub(-4)==='wide'?mode.sub(1,-5)+'medium':mode]();}\n");
    header.push_str(&common.unwrap());
    writeln!(
        header,
        "export const scheduleExamples:[string,React.FunctionComponent<WeekProps>][]=[{}];",
        ids.join(",")
    )
    .unwrap();
    fs::write("src/components/generated/scheduleViews.tsx", header).unwrap();
}
