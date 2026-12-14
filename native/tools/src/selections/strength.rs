use super::*;

impl Sheet {
    pub(super) fn strength_props(&mut self, strength: &Value) -> String {
        let states = strength["states"].as_array().unwrap();
        let tests = strength["tests"].as_array().unwrap();
        assert_eq!(states.len(), tests.len() + 1);
        let base = &states[0];
        let active = states.last().unwrap();
        let track = self.slot(&[&base["bar"]], &[]);
        let fills = self.slot(
            &states
                .iter()
                .map(|s| &s["bar"]["children"][0])
                .collect::<Vec<_>>(),
            &[],
        );
        let labels = self.slot(
            &states.iter().map(|s| &s["description"]).collect::<Vec<_>>(),
            &[],
        );
        let list = self.slot(&[&base["list"]], &[]);
        let start = self.jsx.len();
        write!(self.jsx, r#" tests={{{}}} feedback={{(bits,score)=>{{const i=0;return <><StrengthBar track={{p[{track}][0]}} fill={{p[{fills}][score]}}/><Region name="StrengthText" s={{p[{labels}][score]}}/><Region name="Requirements" s={{p[{list}][0]}}>"#,strength["tests"]).unwrap();
        // Each requirement has its own pair of glyphs, independent of total score.
        for j in 0..tests.len() {
            write!(self.jsx, "{{bit32.btest(bits,{})?", 1 << j).unwrap();
            self.node(vec![&active["list"]["children"][j]], vec![], &[], false);
            self.jsx.push(':');
            self.node(vec![&base["list"]["children"][j]], vec![], &[], false);
            self.jsx.push('}');
        }
        self.jsx.push_str("</Region></>}}");
        self.jsx.split_off(start)
    }
}
