use super::{text_literal, Sheet, Value};
use std::fmt::Write;
impl Sheet {
    pub(super) fn sliders(&mut self, groups: &Value) {
        let mut list = Vec::new();
        for (id, g) in groups.as_object().unwrap() {
            let label = format!("Slider{}", id.strip_prefix("p-slider-").unwrap());
            let view = &g["view"];
            let root = self.slots.len();
            writeln!(self.jsx,"export function {label}({{order,width}}:{{order?:number,width?:UDim}}){{const p=tables[React.useContext(Context).mode]();const i=0;return <RangeScope order={{order}} width={{width}} height={{p[{root}][0].size.Y.Offset}} specs={{{}}}>",g["specs"]).unwrap();
            self.node(vec![view], vec![], &[], false);
            self.jsx.push_str("</RangeScope>;}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const sliderExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    pub(super) fn slider_node(&mut self, n: &Value) -> bool {
        if let Some(axis) = n.get("trackIndex") {
            let track = &n["children"][0];
            assert_eq!(track["slot"], "slider-track");
            let mut rail = track.clone();
            for prop in ["bg", "radius"] {
                rail["style"][prop] = track["style"]["rail"][prop].clone();
            }
            rail["style"]["sides"] = serde_json::json!([0, 0, 0, 0]);
            let control = self.slot(&[n], &[]);
            let line = self.slot(&[&rail], &[]);
            let part = |slot: &str| {
                track["children"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .find(|c| c["slot"] == slot)
                    .unwrap()
            };
            let fill = self.slot(&[part("slider-indicator")], &[]);
            let thumb = self.slot(&[part("slider-thumb")], &[]);
            writeln!(self.jsx,"<RangeTrack axis={{{axis}}} control={{p[{control}][0]}} rail={{p[{line}][0]}} fill={{p[{fill}][0]}} thumb={{p[{thumb}][0]}}/>").unwrap();
        } else if let Some(interval) = n.get("interval") {
            let id = self.slot(&[n], &[&n["hover"]]);
            writeln!(
                self.jsx,
                "<RangeBar s={{p[{id}][0]}} limits={{{interval}}}/>"
            )
            .unwrap();
        } else if let Some(series) = n.get("readout") {
            let id = self.slot(&[n], &[]);
            writeln!(
                self.jsx,
                "<RangeReadout s={{p[{id}][0]}} series={{{}}}/>",
                text_literal(series)
            )
            .unwrap();
        } else if let Some(pair) = n.get("number") {
            let id = self.slot(&[n], &[]);
            writeln!(
                self.jsx,
                "<RangeNumber s={{p[{id}][0]}} axis={{{}}} index={{{}}}/>",
                pair[0], pair[1]
            )
            .unwrap();
        } else if let Some(action) = n.get("action") {
            let id = self.slot(&[n], &[&n["hover"]]);
            writeln!(
                self.jsx,
                "<RangeButton s={{p[{id}][0]}} action={{{action}}}>"
            )
            .unwrap();
            for (j, c) in n["children"].as_array().unwrap().iter().enumerate() {
                self.node(vec![c], vec![&n["hover"]["children"][j]], &[], false);
            }
            self.jsx.push_str("</RangeButton>\n");
        } else {
            return false;
        }
        true
    }
}
