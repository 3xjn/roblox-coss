use super::*;

impl Sheet {
    pub(super) fn hint(&mut self, n: &Value) {
        if let Some(tip) = n.get("tip") {
            let slot = self.slot(&[tip], &[]);
            write!(self.jsx, "<Hint s={{p[{slot}][0]}}/>").unwrap();
        }
    }

    // Compile each branch separately. A click may change the subtree itself,
    // while hover and press only change paint on an existing native control.
    fn action_node(&mut self, n: &Value, hot: Option<&Value>, root: bool) {
        let hover = n.get("hot").or(hot);
        let slot = self.slot(&[n], &hover.into_iter().collect::<Vec<_>>());
        let mut order = if root {
            " order={order}".to_string()
        } else {
            String::new()
        };
        if let Some(stack) = n.get("stack") {
            write!(order, " stack={{{stack}}}").unwrap();
        }
        let s = format!("s={{p[{slot}][0]}}");
        if n.get("sweep").is_some() {
            write!(self.jsx, "<SkeletonStrip {s}/>").unwrap();
            return;
        }
        if let Some(photo) = n.get("photo") {
            write!(
                self.jsx,
                "<AvatarPhoto {s}{order} pixels={}/>",
                photo["pixels"]
            )
            .unwrap();
            return;
        }
        if let Some(period) = n.get("period") {
            write!(self.jsx, "<Spinner {s} period={{{period}}}/>").unwrap();
            return;
        }
        if n.get("motion").is_some()
            || (n["tag"] == "svg" && n["style"]["durations"][0].as_f64().unwrap_or(0.) > 0.)
        {
            write!(
                self.jsx,
                "<MotionIcon {s} angle={{{}}}/>",
                n["style"]["rotation"]
            )
            .unwrap();
            return;
        }
        if let Some(fade) = n.get("composite") {
            assert!(root && n["x"][1] == 0 && n["y"] == 0);
            write!(self.jsx,"<canvasgroup LayoutOrder={{order}} Size={{p[{slot}][0].size}} BackgroundTransparency={{1}} GroupTransparency={{{fade}}}>").unwrap();
        }
        let tag = if let Some(i) = n.get("action") {
            let down = n.get("down").map(|d| self.slot(&[n], &[d])).unwrap_or(slot);
            write!(self.jsx,"<ActionButton {s}{order} name='Button{i}' down={{p[{down}][0]}} disabled={{{}}} activate={{activate}}>",n["disabled"]).unwrap();
            "ActionButton"
        } else {
            write!(self.jsx, "<Region {s}{order} name={}>", n["slot"]).unwrap();
            "Region"
        };
        self.hint(n);
        for (j, c) in n["children"].as_array().unwrap().iter().enumerate() {
            let h = hover
                .and_then(|p| p["children"].get(j))
                .filter(|h| h["slot"] == c["slot"]);
            self.action_node(c, h, false);
        }
        write!(self.jsx, "</{tag}>").unwrap();
        if n.get("composite").is_some() {
            self.jsx.push_str("</canvasgroup>");
        }
    }
    pub(super) fn actions(&mut self, groups: &Value, avatars: bool) {
        let mut list = vec![];
        let mut skeletons = vec![];
        let export = if avatars {
            "avatarExamples"
        } else {
            "actionExamples"
        };
        for (id, g) in groups.as_object().unwrap() {
            if id.starts_with("p-avatar-") != avatars {
                continue;
            }
            let name = example_name(id);
            let views = g["views"].as_array().unwrap();
            if g["kind"] == "skeleton" {
                let max = &g["maxWidth"];
                let height = &views[0]["bounds"][3];
                let slot = self.slot(&[&views[0]], &[]);
                writeln!(self.jsx,"export function {name}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();const activate=()=>{{}};return <frame BackgroundTransparency={{1}} LayoutOrder={{order}} Size={{new UDim2(1,0,0,p[{slot}][0].size.Y.Offset)}}><uisizeconstraint MaxSize={{new Vector2({max},math.huge)}}/>").unwrap();
                assert!(height.as_f64().unwrap() > 0.);
                for (i, row) in views[0]["children"].as_array().unwrap().iter().enumerate() {
                    if let Some(delay) = g["delays"].get(i) {
                        write!(
                            self.jsx,
                            "<Reveal delay={{{delay}}} render={{loaded=>loaded?"
                        )
                        .unwrap();
                        self.action_node(&views[1]["children"][i], None, false);
                        self.jsx.push(':');
                        self.action_node(row, None, false);
                        self.jsx.push_str("}/>");
                    } else {
                        self.action_node(row, None, false);
                    }
                }
                self.jsx.push_str("</frame>;}\n");
                skeletons.push(format!("[{id:?},{name}]"));
                continue;
            }
            let (open, close) = if id.starts_with("p-tooltip-") {
                ("<HintGroup>", "</HintGroup>")
            } else {
                ("", "")
            };
            writeln!(self.jsx,"export function {name}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return {open}<ActionExample kind={} ",g["kind"]).unwrap();
            if let Some(copy) = g.get("copy") {
                write!(self.jsx, " copy={} ", text_literal(copy)).unwrap();
            }
            if let Some(href) = g.get("href") {
                write!(self.jsx, "href={href} ").unwrap();
            }
            if let Some(delay) = g.get("delay") {
                write!(self.jsx, "delay={{{delay}}} ").unwrap();
            }
            self.jsx.push_str("render={(activate,on)=>");
            if views.len() == 2 {
                self.jsx.push_str("on?");
                self.action_node(&views[1], None, true);
                self.jsx.push(':');
            }
            self.action_node(&views[0], None, true);
            writeln!(self.jsx, "}}/>{close};}}").unwrap();
            list.push(format!("[{id:?},{name}]"));
        }
        if !skeletons.is_empty() {
            writeln!(self.jsx, "export const skeletonExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",skeletons.join(",")).unwrap();
        }
        writeln!(
            self.jsx,
            "export const {export}:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",
            list.join(",")
        )
        .unwrap();
    }
}
