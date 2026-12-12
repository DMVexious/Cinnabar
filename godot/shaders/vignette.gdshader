shader_type canvas_item;
// Screen-edge darkening / tint for danger, crits and defeat. Strength is animated from script.
uniform vec4 tint : source_color = vec4(0.1, 0.0, 0.0, 1.0);
uniform float strength : hint_range(0.0, 1.0) = 0.0;
uniform float inner = 0.28;

void fragment() {
	float d = distance(UV, vec2(0.5));
	float v = smoothstep(inner, 0.78, d);
	COLOR = vec4(tint.rgb, v * strength);
}
