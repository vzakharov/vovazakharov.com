// A half-size view for water. Keep radiance in RGB and reverse depth in
// alpha. Average four positions for the light, keep the nearest for depth
// so a narrow trunk against the sky stays a possible hit.

@group(0) @binding(0) var sceneLight: texture_multisampled_2d<f32>;
@group(0) @binding(1) var sceneDepth: texture_depth_multisampled_2d;

@fragment
fn reflectionFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let last = vec2i(textureDimensions(sceneLight)) - 1;
  let corner = 2 * vec2i(at.xy);
  var colour = vec3f(0.0);
  var depth = 0.0;
  for (var i = 0; i < 4; i++) {
    let point = min(corner + vec2i(i & 1, i >> 1), last);
    colour += textureLoad(sceneLight, point, i).rgb;
    depth = max(depth, textureLoad(sceneDepth, point, i));
  }
  return vec4f(0.25 * colour, depth);
}
