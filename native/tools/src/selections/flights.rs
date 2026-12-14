use super::*;

impl Sheet {
    pub(super) fn flights(&mut self, groups: &Value) -> Vec<(String, String, String)> {
        let mut list = vec![];
        for (id, g) in groups.as_object().unwrap() {
            let label = format!("Table{}", id.strip_prefix("p-table-").unwrap());
            let start = self.jsx.len();
            let view = &g["view"];
            let root = self.slot(&[view], &[]);
            let mut container = view["children"][0].clone();
            let count = container["table"]["count"].as_u64().unwrap();
            let records = g["records"].as_array().unwrap();
            // Preserve the row shape at each page position, including its border
            // and checkbox. The data cells are indexed by stable record identity.
            let body = container["children"][0]["children"]
                .as_array_mut()
                .unwrap()
                .iter_mut()
                .find(|c| c["flightBody"] == true)
                .unwrap();
            for (index, row) in body["children"]
                .as_array_mut()
                .unwrap()
                .iter_mut()
                .enumerate()
            {
                row["children"].as_array_mut().unwrap().truncate(1);
                row["flightIndex"] = index.into();
            }
            writeln!(self.jsx,"<FlightGrid order={{order}} s={{p[{root}][0]}} initial={{{}}} orders={{{}}} count={{{count}}} render={{(page,update,sort,records)=>{{const cells=(i:number)=><>",g["initial"],g["orders"]).unwrap();
            for j in 0..records[0]["children"].as_array().unwrap().len() {
                self.node(
                    records.iter().map(|r| &r["children"][j]).collect(),
                    vec![],
                    &[],
                    false,
                );
            }
            self.jsx.push_str("</>;const i=0;return <>");
            self.node(vec![&container], vec![], &[], false);
            self.page_select = Some(g["select"].clone());
            self.jsx.push_str("{((i:number)=>");
            self.node(
                g["footer"].as_array().unwrap().iter().collect(),
                vec![],
                &[],
                false,
            );
            assert!(self.page_select.is_none());
            self.jsx.push_str(")(page)}</>}}/>");
            list.push((id.clone(), label, self.jsx.split_off(start)));
        }
        list
    }
}
