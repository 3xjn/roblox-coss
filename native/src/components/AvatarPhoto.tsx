import React from "@rbxts/react";
import { Region, Rule } from "./Selection";

// Only compiled constants enter this cache. Share each immutable texture
// across instances and theme changes without allocating images during hover.
const textures = new Map<string, Content>();
function decode(pixels: string, size: Vector2) {
  const existing = textures.get(pixels);
  if (existing) return existing;
  const bytes = game
    .GetService("EncodingService")
    .Base64Decode(buffer.fromstring(pixels));
  const image = game
    .GetService("AssetService")
    .CreateEditableImage({ Size: size });
  if (!image) return;
  image.WritePixelsBuffer(Vector2.zero, size, bytes);
  const content = Content.fromObject(image);
  textures.set(pixels, content);
  return content;
}
export function AvatarPhoto({
  s,
  pixels,
  stack,
}: {
  s: Rule;
  pixels: string;
  stack?: number;
}) {
  const content = React.useMemo(() => {
    const [ok, result] = pcall(() =>
      decode(pixels, new Vector2(s.size.X.Offset, s.size.Y.Offset)),
    );
    return ok ? result : undefined;
  }, [pixels, s.size]);
  if (!content) return <Region s={s} name="avatar-fallback" stack={stack} />;
  return (
    <imagelabel
      key="avatar-image"
      Position={s.pos}
      Size={s.size}
      BackgroundTransparency={1}
      ZIndex={stack}
      ImageContent={content}
    >
      <uicorner key="Corner" CornerRadius={new UDim(0, s.radius)} />
    </imagelabel>
  );
}
