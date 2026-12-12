shader_type canvas_item;
// Hit flash + ink dissolve for sprites. flash 0..1 whitens (or tints with flash_color); dissolve 0..1 eats the sprite away
// along a noise map and leaves a cinnabar edge, like ink soaking out of paper.
uniform float flash : hint_range(0.0, 1.0) = 0.0;
uniform vec4 flash_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float dissolve : hint_range(0.0, 1.0) = 0.0;
uniform sampler2D noise;
uniform vec4 edge_color : source_color = vec4(0.75, 0.22, 0.17, 1.0);

void fragment() {
	vec4 c = texture(TEXTURE, UV);
	float n = texture(noise, UV).r;
	float cut = dissolve * 1.12 - 0.06;
	float vis = step(cut, n);
	float edge = (1.0 - smoothstep(cut, cut + 0.07, n)) * vis;
	c.rgb = mix(c.rgb, flash_color.rgb, flash);
	c.rgb = mix(c.rgb, edge_color.rgb, edge * step(0.001, dissolve));
	COLOR = vec4(c.rgb, c.a * vis);
}
