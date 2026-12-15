use super::*;

impl Sheet {
    pub(super) fn cards(&mut self, groups: &Value) {
        let mut list = vec![];
        let mut entries = groups.as_object().unwrap().iter().collect::<Vec<_>>();
        entries.sort_by_key(|(id, _)| id.rsplit_once('-').unwrap().1.parse::<usize>().unwrap());
        for (id, g) in entries {
            let name = example_name(id);
            let layouts = g["layouts"].as_array().unwrap();
            let count = layouts[0].as_array().unwrap().len();
            let rules = self.slot(&layouts.iter().map(|v| &v[0]).collect::<Vec<_>>(), &[]);
            writeln!(self.jsx,"export function {name}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();").unwrap();
            if let Some(select) = g.get("select") {
                self.jsx.push_str("const i=0;const picker=");
                self.select_body(select, "undefined", None);
                self.jsx.push_str(";\n");
            }
            // Keep a single React tree across layout and focus changes so that
            // editing, selection and the popup don't reset on resize.
            let (plan, variant) = if g["login"] == true {
                assert_eq!(count, 6);
                ("login", "+variant*3")
            } else {
                ("plain", "")
            };
            write!(self.jsx,"return <Responsive order={{order}} rules={{p[{rules}]}} render={{layout=><FieldScope plan='{plan}' height={{p[{rules}][layout].size.Y.Offset}} render={{(focus,variant)=>{{const i=layout*{count}+focus{variant};return ").unwrap();
            let mut nodes = vec![];
            for layout in layouts {
                let states = layout.as_array().unwrap();
                assert_eq!(states.len(), count);
                nodes.extend(states);
            }
            self.node(nodes, vec![], &[], false);
            self.jsx.push_str(";}}/>}/>;}\n");
            list.push(format!("[{id:?},{name}]"));
        }
        writeln!(self.jsx,"export const cardExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
}
