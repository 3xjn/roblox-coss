use super::*;

impl Template<'_> {
    // The menu's flex wrappers have no independent paint. Preserve the measured
    // insets and row offsets inside the scroll content as the viewport changes.
    pub(super) fn drawer_menu(&mut self, panel: &Value, order: usize) {
        let id = self.emit_style(&panel["style"], order, true);
        let rows = panel["children"].as_array().unwrap();
        let selected = rows
            .iter()
            .position(|n| n["role"] == "radio" && n["initial"] == true)
            .map_or(-1, |i| i as i32);
        writeln!(
            self.jsx,
            "<DrawerMenu s={{p[{id}]}} initial={{{selected}}}>"
        )
        .unwrap();
        for (i, n) in rows.iter().enumerate() {
            let mut style = n["style"].clone();
            let number = |n: &Value, i: usize| n["bounds"][i].as_f64().unwrap();
            let x = number(n, 0) - number(panel, 0);
            let y = number(n, 1) - number(panel, 1);
            let size = number(panel, 2) - number(n, 2);
            style["inline"] = json!({"x":x,"y":y,"hx":size,"hy":0,"runs":[]});
            let base = self.emit_style(&style, i, true);
            let hover = n
                .get("hot")
                .map(|h| self.emit_style(h, i, true))
                .unwrap_or(base);
            let mut props = String::new();
            let sub = n["nextLevel"].is_number();
            if sub {
                write!(self.jsx, "<{} trigger={{open=>", self.child).unwrap();
                props.push_str(" activate={open}");
            } else if n["slot"] == "drawer-close" {
                props.push_str(" activate={dismiss}");
            }
            if n["disabled"] == true {
                props.push_str(" disabled");
            }
            if n["role"] == "radio" {
                props.push_str(" radio");
            }
            if let Some(alt) = n.get("alternate") {
                write!(props, " initial={{{}}} alternate={{<>", n["initial"]).unwrap();
                self.inline_children(alt, alt, &mut props);
                props.push_str("</>}");
            }
            let mut children = String::new();
            self.inline_children(n, n, &mut children);
            let name = n["children"]
                .as_array()
                .unwrap()
                .iter()
                .find(|n| n["text"] != "")
                .map(|n| &n["text"])
                .unwrap_or(&n["text"]);
            writeln!(self.jsx,"<DrawerRow key=\"{i}\" name={{{name}}} s={{p[{base}]}} hover={{p[{hover}]}} text={{{}}}{props}>{children}</DrawerRow>",n["text"]).unwrap();
            if sub {
                self.jsx.push_str("}/>");
            }
        }
        self.jsx.push_str("</DrawerMenu>");
    }
    pub(super) fn swipe_area(&mut self, tree: &Value, extras: &mut String) {
        let rail = &tree["children"][0];
        let caption = &rail["children"][0];
        let body = &tree["children"][1];
        let label = &body["children"][0];
        let mut caption_style = caption["style"].clone();
        let center = |i: usize| {
            caption["bounds"][i].as_f64().unwrap() + caption["bounds"][i + 2].as_f64().unwrap() / 2.
                - rail["bounds"][i].as_f64().unwrap()
        };
        caption_style["inline"] = json!({"x":center(0),"y":center(1),"hx":0,"hy":0,"runs":[]});
        let caption_id = self.emit_style(&caption_style, 0, false);
        let [host, rail, body, label_id] =
            [tree, rail, body, label].map(|n| self.emit_style(&n["style"], 0, false));
        write!(extras," trigger={{open=><SwipeArea open={{open}} host={{p[{host}]}} rail={{p[{rail}]}} caption={{p[{caption_id}]}} body={{p[{body}]}} label={{p[{label_id}]}} title={{{}}} instruction={{{}}}/>}}",caption["text"],label["text"]).unwrap();
    }
}
