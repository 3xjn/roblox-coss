use super::*;

impl Sheet {
    pub(super) fn calendars(&mut self, groups: &Value) -> Value {
        let mut plans = serde_json::Map::new();
        let mut list = vec![];
        let mut pickers = vec![];
        let mut sorted = groups.as_object().unwrap().iter().collect::<Vec<_>>();
        sorted.sort_by_key(|(id, _)| id.rsplit('-').next().unwrap().parse::<u32>().unwrap());
        for (id, group) in sorted {
            let label = example_name(id);
            let samples = group["samples"].as_array().unwrap();
            assert_eq!(samples.len(), 14);
            let days: Vec<_> = samples.iter().map(|s| &s["n"]).collect();
            let hot: Vec<_> = days.iter().map(|n| n.get("hot").unwrap_or(n)).collect();
            let cells = self.slot(&days, &hot);
            let heads: Vec<_> = group["heads"].as_array().unwrap().iter().collect();
            let weekdays = self.slot(&heads, &[]);
            let title = self.slot(&[&group["title"]], &[]);
            let mut nav = vec![];
            for arrow in group["arrows"].as_array().unwrap() {
                let button = self.slot(&[arrow], &[&arrow["hot"]]);
                let icon = self.slot(&[&arrow["children"][0]], &[]);
                nav.push(format!("{{button:p[{button}][0],icon:p[{icon}][0]}}"));
            }
            let week = group
                .get("number")
                .map(|n| format!("week={{p[{}][0]}}", self.slot(&[n], &[])))
                .unwrap_or_default();
            let reset = group
                .get("reset")
                .map(|n| format!("reset={{p[{}][0]}}", self.slot(&[n], &[&n["hot"]])))
                .unwrap_or_default();
            let presets = group["presets"]
                .as_array()
                .map(|entries| {
                    let buttons: Vec<_> = entries.iter().collect();
                    let hot: Vec<_> = buttons.iter().map(|n| &n["hot"]).collect();
                    format!("presets={{p[{}]}}", self.slot(&buttons, &hot))
                })
                .unwrap_or_default();
            let mut plan = serde_json::Map::new();
            for name in [
                "geometry",
                "panel",
                "medium",
                "mode",
                "initial",
                "excluded",
                "startOffset",
                "selectsToday",
            ] {
                if let Some(value) = group.get(name) {
                    plan.insert(name.into(), value.clone());
                }
            }
            plan.insert(
                "decorations".into(),
                Value::Array(samples.iter().map(|s| s["decoration"].clone()).collect()),
            );
            let mut editor = String::new();
            if let Some(field) = group.get("field") {
                plan.insert("field".into(), field["layout"].clone());
                let start = self.jsx.len();
                self.node(vec![&field["base"], &field["focus"]], vec![], &[], false);
                let tree = self.jsx.split_off(start);
                editor = format!("renderField={{(i)=>{tree}}}");
            }
            let mut picker_props = String::new();
            if let Some(pricing) = group.get("pricing") {
                plan.insert("pricing".into(), pricing["plan"].clone());
                picker_props.push_str("priceRules={{");
                for (name, line) in pricing["parts"].as_object().unwrap() {
                    let slot = self.slot(&[line], &[]);
                    write!(picker_props, "{name}:p[{slot}][0],").unwrap();
                }
                picker_props.push_str("}} ");
            }
            if let Some(appointments) = group.get("appointments") {
                plan.insert("appointments".into(), appointments["spec"].clone());
                let viewport = self.slot(&[&appointments["viewport"]], &[]);
                let heading = self.slot(&[&appointments["heading"]], &[]);
                let selected = self.slot(
                    &[&appointments["selected"]],
                    &[&appointments["selectedHot"]],
                );
                let slots: Vec<_> = appointments["slots"].as_array().unwrap().iter().collect();
                let buttons = slots
                    .iter()
                    .map(|slot| {
                        let hot = if slot["disabled"] == true {
                            *slot
                        } else {
                            &appointments["hot"]
                        };
                        let index = self.slot(&[slot], &[hot]);
                        format!("p[{index}][0]")
                    })
                    .collect::<Vec<_>>()
                    .join(",");
                write!(picker_props,"appointments={{{{viewport:p[{viewport}][0],heading:p[{heading}][0],selected:p[{selected}][0],slots:[{buttons}]}}}} ").unwrap();
            }
            if let Some(time) = group.get("time") {
                plan.insert("time".into(), time["spec"].clone());
                picker_props.push_str("timeRules={{");
                let parts = &time["parts"];
                for (key, node) in parts.as_object().unwrap() {
                    if key == "hot" {
                        continue;
                    }
                    let slot = if key == "row" {
                        self.slot(&[node], &[&parts["hot"]])
                    } else {
                        self.slot(&[node], &[])
                    };
                    write!(picker_props, "{key}:p[{slot}][0],").unwrap();
                }
                picker_props.push_str("}} ");
            }
            if let Some(caption) = group.get("caption") {
                plan.insert("caption".into(), caption["spec"].clone());
                picker_props.push_str("caption={{");
                if let Some(label) = caption.get("label") {
                    let slot = self.slot(&[label], &[]);
                    write!(picker_props, "label:p[{slot}][0],").unwrap();
                }
                for name in ["month", "year"] {
                    let Some(parts) = caption.get(name) else {
                        continue;
                    };
                    write!(picker_props, "{name}:{{").unwrap();
                    for (key, node) in parts.as_object().unwrap() {
                        if key == "hot" {
                            continue;
                        }
                        let slot = if key == "row" {
                            self.slot(&[node], &[&parts["hot"]])
                        } else {
                            self.slot(&[node], &[])
                        };
                        write!(picker_props, "{key}:p[{slot}][0],").unwrap();
                    }
                    picker_props.push_str("},");
                }
                picker_props.push_str("}} ");
            }
            if let Some(picker) = group.get("picker") {
                plan.insert("picker".into(), picker["layout"].clone());
                let trigger = self.slot(&[&picker["trigger"]], &[&picker["hot"]]);
                write!(picker_props, "picker={{{{trigger:p[{trigger}][0],").unwrap();
                for name in ["icon", "open", "placeholder", "value", "surface", "heading"] {
                    if picker.get(name).is_none() {
                        continue;
                    }
                    let slot = self.slot(&[&picker[name]], &[]);
                    write!(picker_props, "{name}:p[{slot}][0],").unwrap();
                }
                picker_props.push_str("}}");
            }
            plans.insert(id.clone(), Value::Object(plan));
            writeln!(self.jsx,"export function {label}({{order,onSelect}}:{{order?:number;onSelect?:(d:DateTime)=>void}}){{const mode=React.useContext(Context).mode;const p=tables[mode]();return <DateGrid onSelect={{onSelect}} order={{order}} plan={{plans[mode][{id:?}]}} days={{p[{cells}]}} weekdays={{p[{weekdays}]}} title={{p[{title}][0]}} arrows={{[{}]}} {week} {reset} {presets} {editor} {picker_props}/>;}}",nav.join(",")).unwrap();
            let target = if group.get("picker").is_some() {
                &mut pickers
            } else {
                &mut list
            };
            target.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const calendarExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
        writeln!(self.jsx,"export const datePickerExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",pickers.join(",")).unwrap();
        Value::Object(plans)
    }
}
