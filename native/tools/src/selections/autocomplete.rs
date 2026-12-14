use super::*;

impl Sheet {
    pub(super) fn autocomplete(&mut self, groups: &Value, family: &str) {
        let prefix = format!("p-{}-", family.to_lowercase());
        let mut entries = groups.as_object().unwrap().iter().collect::<Vec<_>>();
        entries.sort_by_key(|(id, _)| id.rsplit_once('-').unwrap().1.parse::<usize>().unwrap());
        let mut list = vec![];
        for (id, g) in entries {
            let name = format!("{family}{}", id.strip_prefix(&prefix).unwrap());
            writeln!(self.jsx,"export function {name}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();const i=0;return <Completion order={{order}} spec={{{}}}",text_literal(&g["spec"])).unwrap();
            for key in [
                "normal",
                "caption",
                "chosen",
                "header",
                "search",
                "opened",
                "chevron",
                "field",
                "filled",
                "focus",
                "label",
                "panel",
                "status",
                "empty",
                "loading",
                "failure",
                "separator",
                "error",
                "invalid",
                "invalidSubmit",
                "submit",
                "busy",
            ] {
                if let Some(n) = g.get(key) {
                    let slot = if key == "normal" && g["hover"].is_object() {
                        self.slot(&[n], &[&g["hover"]])
                    } else {
                        self.slot(&[n], &[])
                    };
                    writeln!(self.jsx, "{key}={{p[{slot}][0]}}").unwrap();
                }
            }
            for key in ["empty", "failure"] {
                if let Some(leaf) = g[key]["children"].as_array().and_then(|x| x.first()) {
                    let slot = self.slot(&[leaf], &[]);
                    writeln!(self.jsx, "{key}Text={{p[{slot}][0]}}").unwrap();
                }
            }
            if g["busy"].is_object() {
                let slot = self.slot(&[&g["busy"]["children"][1]], &[]);
                writeln!(self.jsx, "spinner={{p[{slot}][0]}}").unwrap();
            }
            if let Some(n) = g.get("loading") {
                let mut view = n.clone();
                let spin = &mut view["children"][0]["children"][1];
                assert_eq!(spin["tag"], "svg");
                spin["commandAction"] = "spin".into();
                spin["period"] = g["spec"]["period"].clone();
                self.jsx.push_str("renderLoading={()=>");
                self.node(vec![&view], vec![], &[], false);
                self.jsx.push_str("}\n");
            }
            for key in ["addon", "toggle", "clear", "indicator"] {
                if let Some(n) = g.get(key) {
                    let slot = self.slot(&[n], &[]);
                    write!(self.jsx, "{key}={{{{s:p[{slot}][0],icon:").unwrap();
                    self.select_children(n, false);
                    self.jsx.push_str("}}\n");
                }
            }
            self.jsx.push_str("groups={[");
            for group in g["groups"].as_array().unwrap() {
                self.jsx.push('{');
                if let Some(heading) = group.get("heading") {
                    let slot = self.slot(&[heading], &[]);
                    write!(self.jsx, "heading:p[{slot}][0],").unwrap();
                }
                self.jsx.push_str("rows:[");
                for row in group["rows"].as_array().unwrap() {
                    let slot = self.slot(&[row], &[&g["hot"]]);
                    write!(self.jsx, "{{s:p[{slot}][0],").unwrap();
                    if let Some(choice) = row.get("choice") {
                        let leaf = row["children"].as_array().unwrap().last().unwrap();
                        let label = self.slot(&[leaf], &[]);
                        let text = text_literal(choice);
                        write!(
                            self.jsx,
                            "value:{text},terms:[{text}],lines:[p[{label}][0]],"
                        )
                        .unwrap();
                    }
                    if let Some(value) = row.get("value") {
                        write!(
                            self.jsx,
                            "value:{},terms:{},lines:[",
                            text_literal(value),
                            text_literal(&row["terms"])
                        )
                        .unwrap();
                        let inner = &row["children"][0];
                        for line in inner["children"].as_array().unwrap() {
                            let mut leaf = line.clone();
                            leaf["x"][1] = (inner["x"][1].as_f64().unwrap()
                                + line["x"][1].as_f64().unwrap())
                            .into();
                            leaf["y"] =
                                (inner["y"].as_f64().unwrap() + line["y"].as_f64().unwrap()).into();
                            let id = self.slot(&[&leaf], &[]);
                            write!(self.jsx, "p[{id}][0],").unwrap();
                        }
                        self.jsx.push_str("],");
                    }
                    self.jsx.push_str("},");
                }
                self.jsx.push_str("]},");
            }
            self.jsx.push_str("]}/>;}\n");
            list.push(format!("[{id:?},{name}]"));
        }
        writeln!(
            self.jsx,
            "export const {}Examples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",
            family.to_lowercase(),
            list.join(",")
        )
        .unwrap();
    }
}
