use serde_json::Value;
use std::{fmt::Write, fs};
mod particles;
mod selections;

fn color(v: &Value) -> String {
    assert_eq!(v.as_array().unwrap().len(), 4);
    format!("Color3.fromRGB({},{},{})", v[0], v[1], v[2])
}
fn alpha(v: &Value) -> f64 {
    1. - v[3].as_f64().unwrap() / 255.
}
fn layout(code: &mut String, s: &Value) {
    let dim = |key: &str| {
        let v = &s[key];
        if v.is_null() {
            "undefined".to_string()
        } else {
            format!("new UDim({},{})", v[0], v[1])
        }
    };
    let row = s["row"] == true;
    let (horizontal, vertical) = if row {
        (&s["justify"], &s["align"])
    } else {
        (&s["align"], &s["justify"])
    };
    let x = match horizontal.as_str() {
        Some("center") => "Center",
        Some("flex-end" | "flow-end" | "end" | "right") => "Right",
        _ => "Left",
    };
    let y = match vertical.as_str() {
        Some("center") => "Center",
        Some("flex-end" | "flow-end" | "end") => "Bottom",
        _ => "Top",
    };
    let direction = if row { "Horizontal" } else { "Vertical" };
    let fill = if s["justify"] == "space-between" {
        "SpaceBetween"
    } else {
        "None"
    };
    let gap = if row { &s["gap"] } else { &s["rowGap"] };
    let text = match s["textAlign"].as_str() {
        Some("center") => "Center",
        Some("right") => "Right",
        Some("left") => "Left",
        _ => "undefined",
    };
    let text = if text == "undefined" {
        text.into()
    } else {
        format!("Enum.TextXAlignment.{text}")
    };
    writeln!(
        code,
        "w:{},h:{},grow:{},flex:{},textAlign:{text},",
        dim("w"),
        dim("h"),
        s["grow"],
        s["flex"]
    )
    .unwrap();
    let b = s["border"].as_f64().unwrap();
    write!(code, "padding: {{").unwrap();
    for (side, key) in [
        ("Left", "x"),
        ("Right", "pr"),
        ("Top", "y"),
        ("Bottom", "pb"),
    ] {
        write!(
            code,
            "Padding{side}: new UDim(0,{}),",
            s[key].as_f64().unwrap() + b
        )
        .unwrap();
    }
    writeln!(code,"}},layout: {{ FillDirection:Enum.FillDirection.{direction}, HorizontalAlignment:Enum.HorizontalAlignment.{x}, VerticalAlignment:Enum.VerticalAlignment.{y}, {direction}Flex:Enum.UIFlexAlignment.{fill}, Padding:new UDim(0,{gap}), SortOrder:Enum.SortOrder.LayoutOrder }},").unwrap();
}
fn curve(v: &str) -> String {
    if let Some(c) = v.strip_prefix("cubic-bezier(") {
        let values = c
            .split_once(')')
            .unwrap()
            .0
            .split(',')
            .map(|x| x.trim().parse::<f64>().unwrap())
            .collect::<Vec<_>>();
        assert_eq!(values.len(), 4);
        return format!("{values:?}");
    }
    match v.split(',').next().unwrap() {
        "ease" => "[0.25,0.1,0.25,1]",
        "linear" => "[0,0,1,1]",
        "ease-in-out" => "[0.42,0,0.58,1]",
        "ease-in" => "[0.42,0,1,1]",
        "ease-out" => "[0,0,0.58,1]",
        _ => panic!("Unsupported timing function: {v}"),
    }
    .into()
}
fn main() {
    let themes: Value =
        serde_json::from_str(&fs::read_to_string("dist/styles.json").unwrap()).unwrap();
    let examples: Value =
        serde_json::from_str(&fs::read_to_string("dist/particles.json").unwrap()).unwrap();
    let mut template = None;
    fs::create_dir_all("src/components/generated").unwrap();
    let schedules: Value =
        serde_json::from_str(&fs::read_to_string("dist/schedules.json").unwrap()).unwrap();
    fs::write(
        "src/components/generated/schedule.ts",
        schedules["module"].as_str().unwrap(),
    )
    .unwrap();
    selections::schedules::compile(&schedules);
    selections::compile(&examples);
    let mut imports = String::new();
    let mut names = Vec::new();
    for (name, slots) in themes.as_object().unwrap() {
        names.push(name.as_str());
        writeln!(imports, "import {{ {name} }} from './generated/{name}';").unwrap();
        let mut code = String::new();
        // Keep identical base/hover states on the same native descriptor.
        let mut ids = Vec::new();
        let mut unique = std::collections::HashMap::new();
        for s in slots["utilities"].as_array().unwrap() {
            let mut descriptor = String::new();
            style(&mut descriptor, s, name, "utilities");
            layout(&mut descriptor, s);
            let id = unique.len();
            let entry = unique.entry(descriptor.clone()).or_insert_with(|| {
                writeln!(code, "const u{id} = {descriptor}}};").unwrap();
                format!("u{id}")
            });
            ids.push(entry.clone());
        }
        writeln!(
            code,
            "export const {name} = {{\nmode:'{name}',utilities: [{}],",
            ids.join(",")
        )
        .unwrap();
        for (slot, s) in slots.as_object().unwrap() {
            if slot == "utilities" {
                continue;
            }
            write!(code, "{slot}: ").unwrap();
            style(&mut code, s, name, slot);
            writeln!(code, "}},").unwrap();
        }
        let jsx = particles::compile(&examples[name], &mut code);
        assert_eq!(
            template.get_or_insert(jsx.clone()),
            &jsx,
            "Responsive trees require separate templates"
        );
        writeln!(code, "}};").unwrap();
        fs::write(format!("src/components/generated/{name}.ts"), code).unwrap();
    }
    writeln!(imports, "export const themes = {{ {} }};", names.join(",")).unwrap();
    fs::write("src/components/styles.ts", imports).unwrap();
    fs::write("src/components/generated/examples.tsx", template.unwrap()).unwrap();
}

// BuilderSans spans 1260 units per 1000 em. Compare adjacent integer
// sizes with tools/font-grid.mjs. Adjust only where width and pixel error
// both improve in both themes against the pinned Cal Sans face.
fn text_size(s: &Value) -> f64 {
    let px = s["size"].as_f64().unwrap();
    let nominal = (px * 1.26 - 1.).round().max(1.);
    if s["monospace"] == true {
        return nominal;
    }
    match (px, s["weight"].as_u64().unwrap()) {
        (12. | 13., _) | (11. | 20., 600 | 700) | (15., 700) | (16., 600 | 700) => nominal + 1.,
        _ => nominal,
    }
}

// Integer line-box correction measured in both themes with font-grid.mjs
// and its independent --labels samples. Keep unmeasured sizes unchanged.
fn text_shift(s: &Value) -> i32 {
    if s["monospace"] == true {
        return -1;
    }
    match (s["size"].as_f64().unwrap(), s["weight"].as_u64().unwrap()) {
        // At 10px the standalone grid improves, but real avatar digits regress.
        (13. | 18., _) | (16., 600 | 700) | (20., 400 | 500) => 0,
        _ => -1,
    }
}

// Compare BuilderSans weights at the selected pixel size via font-grid.mjs.
// Cal Sans has different metrics at the same numeric weight. Only substitute
// sizes supported by the font probes and rendered components.
// Keep the monospace mapping independent.
fn text_weight(s: &Value) -> &'static str {
    let weight = s["weight"].as_u64().unwrap();
    if s["monospace"] != true {
        match (s["size"].as_f64().unwrap(), weight) {
            (15. | 16., 400) => return "Medium",
            // 16px headings use a larger native size than medium labels. The
            // bolder face overpaints both tab labels and fieldset legends.
            (14. | 15. | 16., 500) | (16., 600) => return "SemiBold",
            (14. | 15., 600) => return "Bold",
            _ => (),
        }
    }
    match weight {
        400 => "Regular",
        500 => "Medium",
        600 => "SemiBold",
        700 => "Bold",
        n => panic!("Unsupported weight {n}"),
    }
}

fn style(code: &mut String, s: &Value, name: &str, slot: &str) {
    let bg = &s["bg"];
    let text = &s["text"];
    let stroke = &s["stroke"];
    let font = text_weight(s);
    let radius = s["radius"].as_f64().unwrap();
    let corner = if radius > 1_000_000. {
        "new UDim(0.5,0)".to_string()
    } else {
        format!("new UDim(0,{radius})")
    };
    writeln!(
        code,
        "{{ surface: {{ BackgroundColor3:{}, BackgroundTransparency:{}, BorderSizePixel:0 }},",
        color(bg),
        alpha(bg)
    )
    .unwrap();
    let size = text_size(s);
    writeln!(code,"label: {{ TextColor3:{}, TextTransparency:{}, TextSize:{size}, FontFace:new Font('rbxasset://fonts/families/BuilderSans.json',Enum.FontWeight.{font}) }},",color(text),alpha(text)).unwrap();
    writeln!(code,"stroke: {{ Color:{}, Transparency:{}, Thickness:{} }}, corner:{corner}, duration:{}, curve:{},",color(stroke),alpha(stroke),s["border"],s["durations"][0],curve(s["curve"].as_str().unwrap())).unwrap();
    for field in [
        "height", "width", "size", "line", "x", "y", "pb", "gap", "offset", "left", "right",
        "bottom", "opacity", "scale", "minWidth",
    ] {
        assert!(s[field].is_number(), "{name}.{slot}.{field}");
        write!(code, "{field}:{},", s[field]).unwrap();
    }
}
