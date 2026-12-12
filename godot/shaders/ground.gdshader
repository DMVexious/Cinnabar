shader_type canvas_item;
// Paints a whole zone's ground from its tile grid. Each tile id picks one of the ink-wash ground textures; the four nearest
// tile centres are blended with a noisy weight, so paths, water and grass meet in soft brush-like edges instead of tile seams.
uniform sampler2D ids : filter_nearest;                 // W x H, red = ground texture index / 255
uniform sampler2DArray grounds : filter_linear_mipmap, repeat_enable;
uniform sampler2D noise : repeat_enable;
uniform vec2 grid = vec2(72.0, 50.0);
uniform float tile_px = 48.0;
uniform float tex_tiles = 8.0;                          // one ground texture spans this many tiles
varying vec2 world_pos;

// mirrored repeat: continuous across texture edges, so no seams every few tiles
vec2 mirror(vec2 u) {
	vec2 f = fract(u * 0.5) * 2.0;
	return 1.0 - abs(f - 1.0);
}

void vertex() {
	world_pos = VERTEX;
}

void fragment() {
	vec2 t = world_pos / tile_px;
	vec2 g = t - 0.5;
	vec2 base = floor(g);
	vec2 f = fract(g);
	float n = texture(noise, t * 0.06).r - 0.5;
	float n2 = texture(noise, t * 0.17 + 3.7).r - 0.5;
	f = clamp(f + n * 0.7 + n2 * 0.25, 0.0, 1.0);
	f = f * f * (3.0 - 2.0 * f);
	vec2 uv = world_pos / (tile_px * tex_tiles);
	vec2 uvb = mirror(vec2(uv.y, uv.x) * 0.61 + vec2(0.37, 0.11));  // a second, rotated and rescaled look hides the repeat
	uv = mirror(uv);
	vec3 c = vec3(0.0);
	for (int i = 0; i < 4; i++) {
		vec2 off = vec2(float(i & 1), float(i >> 1));
		ivec2 cell = ivec2(clamp(base + off, vec2(0.0), grid - 1.0));
		float id = floor(texelFetch(ids, cell, 0).r * 255.0 + 0.5);
		float w = (off.x < 0.5 ? 1.0 - f.x : f.x) * (off.y < 0.5 ? 1.0 - f.y : f.y);
		c += w * mix(texture(grounds, vec3(uv, id)).rgb, texture(grounds, vec3(uvb, id)).rgb, 0.45);
	}
	COLOR = vec4(c, 1.0);
}
