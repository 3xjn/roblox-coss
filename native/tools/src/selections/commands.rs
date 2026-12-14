use super::*;

fn find<'a>(n: &'a Value, slot: &str) -> Option<&'a Value> {
    if n["slot"] == slot {
        return Some(n);
    }
    n["children"]
        .as_array()?
        .iter()
        .find_map(|child| find(child, slot))
}

impl Sheet {
    pub(super) fn commands(&mut self, commands: &Value) {
        let mut list = vec![];
        for (id, c) in commands.as_object().unwrap() {
            let name = format!("Command{}", id.strip_prefix("p-command-").unwrap());
            let v = &c["view"];
            let [head, panel, footer, ..] = v["children"].as_array().unwrap().as_slice() else {
                panic!("invalid command structure")
            };
            let mut panel = panel.clone();
            panel["partial"] = true.into();
            let mut footer = footer.clone();
            footer["partial"] = true.into();
            footer["y"] = 0.into();
            let groups = find(&panel, "command-list").unwrap();
            let sep = find(groups, "command-separator").unwrap();
            writeln!(self.jsx,"export function {name}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();const i=0;return <Palette order={{order}}").unwrap();
            let trigger = self.slot(&[&c["trigger"]], &[&c["hover"]]);
            writeln!(self.jsx, "trigger={{p[{trigger}][0]}} caption={{<>").unwrap();
            for child in c["trigger"]["children"].as_array().unwrap() {
                self.node(vec![child], vec![], &[], false);
            }
            self.jsx.push_str("</>}\n");
            for (key, n) in [
                ("popup", v),
                ("backdrop", &c["backdrop"]),
                ("fill", &c["fill"]),
                ("field", &c["field"]),
                ("panel", &panel),
                ("separator", sep),
                ("empty", &c["empty"]),
                ("footer", &footer),
            ] {
                let id = self.slot(&[n], &[]);
                writeln!(self.jsx, "{key}={{p[{id}][0]}}").unwrap();
            }
            for (key, n) in [("header", head), ("bottom", &footer)] {
                write!(self.jsx, "{key}={{").unwrap();
                self.node(vec![n], vec![], &[], false);
                self.jsx.push_str("}\n");
            }
            if let Some(reply) = c["reply"].as_array() {
                let field = self.slot(&[&c["aiField"]], &[]);
                let idle = self.slot(&[&c["idle"]], &[]);
                let busy = self.slot(&[&c["busy"]], &[]);
                writeln!(self.jsx,"assistant={{{{field:p[{field}][0],idle:p[{idle}][0],busy:p[{busy}][0],delay:{},",c["busy"]["delay"]).unwrap();
                for key in [
                    "aiHead",
                    "idle",
                    "busy",
                    "idleFooter",
                    "busyFooter",
                    "missing",
                    "missingFooter",
                    "replyFooter",
                ] {
                    write!(
                        self.jsx,
                        "render{}{}:()=>",
                        key[..1].to_ascii_uppercase(),
                        &key[1..]
                    )
                    .unwrap();
                    self.node(vec![&c[key]], vec![], &[], false);
                    self.jsx.push_str(",\n");
                }
                let root = self.slots.len();
                write!(self.jsx, "layouts:p[{root}],renderReply:(i)=>").unwrap();
                self.node(reply.iter().collect(), vec![], &[], false);
                self.jsx.push_str("}}\n");
            }
            self.jsx.push_str("groups={[");
            for group in groups["children"].as_array().unwrap() {
                if group["slot"] == "command-separator" {
                    continue;
                }
                assert_eq!(group["slot"], "command-group");
                let (heading, rows) = group["children"].as_array().unwrap().split_first().unwrap();
                let title = self.slot(&[heading], &[]);
                write!(self.jsx, "{{title:p[{title}][0],rows:[").unwrap();
                for row in rows {
                    let id = self.slot(&[row], &[&c["hot"]]);
                    write!(self.jsx, "{{rule:p[{id}][0],terms:{},body:<>", row["terms"]).unwrap();
                    for child in row["children"].as_array().unwrap() {
                        self.node(vec![child], vec![], &[], false);
                    }
                    self.jsx.push_str("</>},");
                }
                self.jsx.push_str("]},");
            }
            self.jsx.push_str("]}/>;}\n");
            list.push(format!("[{id:?},{name}]"));
        }
        writeln!(self.jsx,"export const commandExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
}
