use serde_json::Value;
use std::{fmt::Write, fs};

fn color(v: &Value) -> String {
    assert_eq!(v.as_array().unwrap().len(), 4);
    format!("Color3.fromRGB({},{},{})", v[0], v[1], v[2])
}
fn alpha(v: &Value) -> f64 {
    1. - v[3].as_f64().unwrap() / 255.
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
    let mut code =
        String::from("// Generated from upstream Coss in Chromium.\nexport const themes = {\n");
    for (name, slots) in themes.as_object().unwrap() {
        writeln!(code, "{name}: {{").unwrap();
        for (slot, s) in slots.as_object().unwrap() {
            let bg = &s["bg"];
            let text = &s["text"];
            let stroke = &s["stroke"];
            let font = match s["weight"].as_u64().unwrap() {
                400 => "Regular",
                500 => "Medium",
                600 => "SemiBold",
                700 => "Bold",
                n => panic!("Unsupported weight {n}"),
            };
            let radius = s["radius"].as_f64().unwrap();
            let corner = if radius > 1_000_000. {
                "new UDim(0.5,0)".to_string()
            } else {
                format!("new UDim(0,{radius})")
            };
            writeln!(code,"{slot}: {{ surface: {{ BackgroundColor3:{}, BackgroundTransparency:{}, BorderSizePixel:0 }},",color(bg),alpha(bg)).unwrap();
            // BuilderSans hhea spans 1260 units per 1000 em. Studio's
            // measured span is TextSize + 1 (see GalleryFonts in the demo).
            let size = (s["size"].as_f64().unwrap() * 1.26 - 1.).round().max(1.);
            writeln!(code,"label: {{ TextColor3:{}, TextTransparency:{}, TextSize:{size}, FontFace:new Font('rbxasset://fonts/families/BuilderSans.json',Enum.FontWeight.{font}) }},",color(text),alpha(text)).unwrap();
            writeln!(code,"stroke: {{ Color:{}, Transparency:{}, Thickness:{} }}, corner:{corner}, duration:{}, curve:{},",color(stroke),alpha(stroke),s["border"],s["durations"][0],curve(s["curve"].as_str().unwrap())).unwrap();
            for field in [
                "height", "width", "size", "line", "x", "y", "pb", "gap", "offset", "left",
                "right", "bottom", "opacity", "scale", "minWidth",
            ] {
                assert!(s[field].is_number(), "{name}.{slot}.{field}");
                write!(code, "{field}:{},", s[field]).unwrap();
            }
            writeln!(code, "}},").unwrap();
        }
        writeln!(code, "}},").unwrap();
    }
    code.push_str("};\n");
    fs::create_dir_all("src/components").unwrap();
    fs::write("src/components/styles.ts", code).unwrap();
}
