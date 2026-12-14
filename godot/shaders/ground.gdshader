shader_type canvas_item;
// Paints a whole zone's ground from its tile grid. Each tile id picks one of the ink-wash ground textures; the four nearest
// tile centres are blended with a noisy weight, so paths, water and grass meet in soft brush-like edges instead of tile seams.
uniform sampler2D ids : filter_nearest;                 // W x H, red = ground texture index / 255
uniform sampler2DArray grounds : filter_linear_mipmap, repeat_enable;
uniform sampler2D noise : repeat_enable;
uniform vec2 grid = vec2(72.0, 50.0);
uniform float tile_px = 48.0;
uniform float tex_tiles = 8.0;                          // one ground texture spans this many tiles
uniform float water_id = -1.0;                          // this ground flows and is washed blue, with an ink line on the banks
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
	float ww = 0.0;  // how much of this pixel is water
	for (int i = 0; i < 4; i++) {
		vec2 off = vec2(float(i & 1), float(i >> 1));
		ivec2 cell = ivec2(clamp(base + off, vec2(0.0), grid - 1.0));
		float id = floor(texelFetch(ids, cell, 0).r * 255.0 + 0.5);
		float w = (off.x < 0.5 ? 1.0 - f.x : f.x) * (off.y < 0.5 ? 1.0 - f.y : f.y);
		if (abs(id - water_id) < 0.5) {
			vec2 flow = vec2(TIME * 0.018, sin(TIME * 0.6 + t.x * 0.4) * 0.004);
			vec3 wc = mix(texture(grounds, vec3(mirror(uv * 2.0 + flow), id)).rgb, texture(grounds, vec3(uvb - flow, id)).rgb, 0.45);
			c += w * wc * vec3(0.52, 0.66, 0.80);
			ww += w;
		} else {
			c += w * mix(texture(grounds, vec3(uv, id)).rgb, texture(grounds, vec3(uvb, id)).rgb, 0.45);
		}
	}
	c *= 1.0 - 0.55 * smoothstep(0.0, 1.0, ww * (1.0 - ww) * 4.0);  // dark ink where water meets land
	COLOR = vec4(c, 1.0);
}
