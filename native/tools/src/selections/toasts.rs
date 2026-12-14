use super::*;
use serde_json::json;

impl Sheet {
    pub(super) fn toasts(&mut self, groups: &Value) -> Value {
        let mut plans = serde_json::Map::new();
        let mut list = vec![];
        let mut sorted = groups.as_object().unwrap().iter().collect::<Vec<_>>();
        sorted.sort_by_key(|(id, _)| id.rsplit('-').next().unwrap().parse::<u32>().unwrap());
        for (id, group) in sorted {
            let label = example_name(id);
            let mut plan = group.clone();
            let layers = group["layers"]
                .as_array()
                .unwrap()
                .iter()
                .collect::<Vec<_>>();
            plan["layers"] = json!(self.slot(&layers, &[]));
            for b in plan["buttons"].as_array_mut().unwrap() {
                b["button"] = json!(self.slot(&[&b["button"]], &[&b["button"]["hot"]]));
                if let Some(a) = b.get_mut("anchor") {
                    for key in [
                        "icon",
                        "tip",
                        "busy",
                        "busyIcon",
                        "busyLabel",
                        "manualSize",
                        "pressed",
                        "pressedIcon",
                        "pressedTip",
                    ] {
                        if let Some(n) = a.get(key) {
                            a[key] = json!(self.slot(&[n], &[&n["hot"]]));
                        }
                    }
                }
                if let Some(d) = b.get_mut("download") {
                    for key in [
                        "icon",
                        "label",
                        "busy",
                        "loading",
                        "percent",
                        "group",
                        "cancel",
                        "cancelIcon",
                        "tip",
                        "divider",
                    ] {
                        if let Some(n) = d.get(key) {
                            d[key] = json!(self.slot(&[n], &[&n["hot"]]));
                        }
                    }
                }
                for v in b["views"].as_array_mut().unwrap() {
                    for key in ["box", "title", "description", "action", "icon"] {
                        if let Some(n) = v.get(key) {
                            v[key] = json!(self.slot(&[n], &[&n["hot"]]));
                        }
                    }
                }
            }
            plans.insert(id.clone(), plan);
            writeln!(self.jsx,"export function {label}({{order,name}}:{{order?:number;name?:string}}){{const mode=React.useContext(Context).mode;return <ToastDemo name={{name}} order={{order}} plan={{plans[mode][{id:?}]}} rules={{tables[mode]()}}/>;}}").unwrap();
            if id.starts_with("p-toast-") {
                list.push(format!("[{id:?},{label}]"));
            }
        }
        writeln!(self.jsx,"export const toastExamples:[string,React.FunctionComponent<{{order?:number}}>][]=[{}];",list.join(",")).unwrap();
        self.jsx.push_str("export function useGalleryToast(){const mode=React.useContext(Context).mode;return useMessage(plans[mode]['p-toast-1'],tables[mode]());}\n");
        Value::Object(plans)
    }
}
