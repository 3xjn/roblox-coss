use super::*;

impl Sheet {
    pub(super) fn select_children(&mut self, node: &Value, skip_value: bool) {
        self.jsx.push_str("()=> <>");
        self.hint(node);
        for child in node["children"].as_array().unwrap() {
            if skip_value && child["slot"] == "select-value" {
                continue;
            }
            self.node(vec![child], vec![], &[], false);
        }
        self.jsx.push_str("</>");
    }
    pub(super) fn selects(&mut self, groups: &Value) {
        let mut entries = groups.as_object().unwrap().iter().collect::<Vec<_>>();
        entries.sort_by_key(|(id, _)| id.rsplit_once('-').unwrap().1.parse::<usize>().unwrap());
        let mut list = vec![];
        for (id, g) in entries {
            let name = example_name(id);
            write!(self.jsx,"export function {name}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();const i=0;return ").unwrap();
            self.select_body(g, "order", None);
            self.jsx.push_str(";}\n");
            list.push(format!("[{id:?},{name}]"));
        }
        writeln!(self.jsx,"export const selectExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
    pub(super) fn select_body(&mut self, g: &Value, order: &str, controlled: Option<usize>) {
        let base = &g["base"];
        let zones = g["zones"].is_array();
        let many = g["summaries"].is_array();
        let initial = &g["initial"];
        let s = controlled.unwrap_or_else(|| self.slot(&[base], &[]));
        let index = if controlled.is_some() { "page" } else { "0" };
        writeln!(self.jsx,"<NativeSelect order={{{order}}} initial={{{initial}}} trigger={{p[{s}][{index}]}} disabled={{{}}}",base["disabled"]).unwrap();
        if let Some(label) = g.get("label").filter(|v| v.is_object()) {
            let l = self.slot(&[label], &[]);
            write!(self.jsx, " fieldLabel={{p[{l}][0]}} ").unwrap();
        }
        if g["rolePicker"] == true {
            self.jsx.push_str(" value={registration.role} onValueChange={registration.choose} opener={registration.picker} ");
        }
        if controlled.is_some() {
            self.jsx.push_str(" value={page} onValueChange={update} ");
        }
        if let Some(k) = g["pickerIndex"].as_u64() {
            write!(
                self.jsx,
                " value={{choice{k}}} onValueChange={{setChoice{k}}} "
            )
            .unwrap();
        }
        if let Some(description) = g["decor"]
            .as_array()
            .unwrap()
            .iter()
            .find(|n| n["slot"] == "field-description")
        {
            let slot = self.slot(&[description], &[]);
            write!(self.jsx, " description={{p[{slot}][0]}} ").unwrap();
        }
        self.jsx.push_str("caption={");
        self.select_children(base, zones || many);
        self.jsx.push_str("} decor={<>");
        for n in g["decor"].as_array().unwrap() {
            self.node(vec![n], vec![], &[], false);
        }
        self.jsx.push_str("</>}\n");
        if !g["panel"].is_null() {
            let panel = self.slot(&[&g["panel"]], &[]);
            write!(
                self.jsx,
                "panel={{p[{panel}][0]}} align={{{}}} mark={{",
                g["align"]
            )
            .unwrap();
            self.node(vec![&g["mark"]], vec![], &[], false);
            self.jsx.push_str("} details={<>");
            if let Some(decorations) = g["decorations"].as_array() {
                for n in decorations {
                    self.node(vec![n], vec![], &[], false);
                }
            }
            self.jsx.push_str("</>}\n");
            if zones || many {
                let value = base["children"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .find(|n| n["slot"] == "select-value")
                    .unwrap();
                let mut text = value.clone();
                if zones {
                    let leaf = &value["children"][0];
                    text["style"]["size"] = leaf["style"]["size"].clone();
                    text["style"]["weight"] = leaf["style"]["weight"].clone();
                }
                let v = self.slot(&[&text], &[]);
                write!(self.jsx, "dynamic={{p[{v}][0]}} ").unwrap();
                if zones {
                    let row_text = self.slot(&[&g["rows"][0]["children"][0]], &[]);
                    write!(
                        self.jsx,
                        "options={{{}}} optionText={{p[{row_text}][0]}} ",
                        text_literal(&g["zones"])
                    )
                    .unwrap();
                } else {
                    write!(self.jsx, "summaries={{{}}} ", text_literal(&g["summaries"])).unwrap();
                }
            }
            for direction in ["up", "down"] {
                let arrow = &self.select_arrows[direction].clone();
                let slot = self.slot(&[arrow], &[]);
                write!(self.jsx, "{direction}={{{{box:p[{slot}][0],icon:").unwrap();
                self.select_children(arrow, false);
                self.jsx.push_str("}} ");
            }
            self.jsx.push_str("rows={[");
            for (k, row) in g["rows"].as_array().unwrap().iter().enumerate() {
                let r = self.slot(&[row], &[&g["hot"]]);
                write!(
                    self.jsx,
                    "{{s:p[{r}][0],disabled:{},label:{},body:",
                    row["disabled"],
                    text_literal(&row["label"])
                )
                .unwrap();
                self.select_children(row, false);
                if !g["values"][k].is_null() {
                    self.jsx.push_str(",selected:");
                    self.select_children(&g["values"][k], false);
                }
                self.jsx.push_str("},");
            }
            self.jsx.push_str("]}\n");
        }
        if !g["submit"].is_null() {
            let submit = self.slot(&[&g["submit"]], &[&g["submitHot"]]);
            let invalid_submit = self.slot(&[&g["invalidSubmit"]], &[&g["submitHot"]]);
            let invalid = self.slot(&[&g["invalid"]], &[]);
            let busy = self.slot(&[&g["busy"]], &[]);
            let spin = self.slot(&[&g["busy"]["children"][1]], &[]);
            write!(self.jsx,"form={{{{submit:p[{submit}][0],invalidSubmit:p[{invalid_submit}][0],invalid:p[{invalid}][0],busy:p[{busy}][0],spinner:p[{spin}][0],delay:{},period:{},messages:{},error:",g["delay"],g["period"],text_literal(&g["messages"])).unwrap();
            self.node(vec![&g["error"]], vec![], &[], false);
            self.jsx.push_str("}}");
        }

        self.jsx.push_str("/>");
    }
}
