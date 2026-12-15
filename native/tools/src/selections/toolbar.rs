use super::*;

impl Sheet {
    pub(super) fn toolbar(&mut self, group: &Value) {
        let layouts = group["fonts"].as_array().unwrap();
        let selects = group["selects"].as_array().unwrap();
        let alignments = group["views"].as_array().unwrap();
        let tips = group["tips"].as_array().unwrap();
        assert_eq!(layouts.len(), selects.len());
        let root = self.slot(&layouts.iter().collect::<Vec<_>>(), &[]);
        write!(self.jsx,"export function Toolbar1({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();const i=0;const [choice0,setChoice0]=React.useState<number>({});const [alignment,align]=React.useState<number>({});return <CompiledToolbar order={{order}} s={{p[{root}][choice0]}}>",group["font"],group["initial"]).unwrap();
        let mut tip = 0;
        for (k, node) in layouts[0]["children"]
            .as_array()
            .unwrap()
            .iter()
            .enumerate()
        {
            let variants = layouts
                .iter()
                .map(|v| &v["children"][k])
                .collect::<Vec<_>>();
            let slot = self.slot(&variants, &[]);
            write!(
                self.jsx,
                "<Region name={} s={{p[{slot}][choice0]}}>",
                node["slot"]
            )
            .unwrap();
            for (j, button) in node["children"].as_array().unwrap().iter().enumerate() {
                assert_eq!(button["tag"], "button");
                if button["role"] == "combobox" {
                    // The picker and adjacent groups move together when a
                    // longer font is selected. Its children use state zero.
                    self.jsx.push('{');
                    for (index, select) in selects.iter().enumerate() {
                        if index > 0 {
                            self.jsx.push(':');
                        }
                        if index + 1 < selects.len() {
                            write!(self.jsx, "choice0==={index}?").unwrap();
                        }
                        self.select_body(select, "undefined", None);
                    }
                    self.jsx.push('}');
                    tip += 1;
                    continue;
                }
                let toggle = node["slot"] == "toggle-group";
                let off = &alignments[0]["children"][k]["children"][j];
                let mut nodes = vec![off];
                let mut props = String::new();
                let index = if toggle {
                    let value = j + 1;
                    nodes.push(&alignments[value]["children"][k]["children"][j]);
                    write!(
                        props,
                        "onActivate={{()=>align(old=>old==={value}?0:{value})}}"
                    )
                    .unwrap();
                    format!("alignment==={value}?1:0")
                } else {
                    "0".to_string()
                };
                let hover = nodes.iter().map(|n| &n["hover"]).collect::<Vec<_>>();
                let s = self.slot(&nodes, &hover);
                write!(self.jsx, "<ToolbarAction s={{p[{s}][{index}]}} {props}>").unwrap();
                if button["slot"] == "tooltip-trigger" {
                    let hint = self.slot(&[&tips[tip]], &[]);
                    write!(self.jsx, "<Hint s={{p[{hint}][0]}}/>").unwrap();
                    tip += 1;
                }
                for (c, child) in off["children"].as_array().unwrap().iter().enumerate() {
                    assert_eq!(child["tag"], "svg");
                    let icons = nodes.iter().map(|n| &n["children"][c]).collect::<Vec<_>>();
                    let hot = hover.iter().map(|n| &n["children"][c]).collect::<Vec<_>>();
                    let icon = self.slot(&icons, &hot);
                    write!(self.jsx, "<Region name='Icon' s={{p[{icon}][{index}]}}/>").unwrap();
                }
                self.jsx.push_str("</ToolbarAction>");
            }
            self.jsx.push_str("</Region>");
        }
        assert_eq!(tip, tips.len());
        self.jsx.push_str("</CompiledToolbar>; }\n");
    }
}
