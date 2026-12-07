export const vertexShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uDepth, uPerspective, uBreath, uPitch, uYaw;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec2 map = texture2D(uMap, uv).rg;
  vec3 p = position;
  float foreground = smoothstep(.05, .95, map.g);
  float relief = (map.r - .56) * uDepth * foreground;
  float shoulders = (1.0 - smoothstep(.02, .31, uv.y)) * foreground;
  p.y += shoulders * uBreath;
  // Project the displaced vertices through the neutral camera so the
  // reference image keeps its original proportions at rest.
  p.xy *= 1.0 - relief * uPerspective;
  p.x += relief * uYaw;
  p.y -= relief * uPitch;
  p.z = relief;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

export const fragmentShader = /* glsl */ `
uniform sampler2D uImage, uMap;
uniform vec4 uLeftEye, uRightEye;
uniform vec2 uGaze;
uniform float uBlink, uView, uExtracted;
varying vec2 vUv;

vec3 eye(vec3 original, vec4 region) {
  vec2 local = (vUv - region.xy) / region.zw;
  float mask = 1.0 - smoothstep(.62, 1.0, length(local));
  vec2 sampleUV = vUv - uGaze * mask;
  vec3 moving = texture2D(uImage, sampleUV).rgb;
  // Pull an adjacent eyelid sample down over the opening at peak closure.
  vec3 lid = texture2D(uImage, vec2(vUv.x, region.y + region.w * (1.13 + .2 * local.y))).rgb;
  return mix(original, mix(moving, lid, uBlink), mask);
}

void main() {
  vec4 texel = texture2D(uImage, vUv);
  vec2 map = texture2D(uMap, vUv).rg;
  vec3 color = eye(eye(texel.rgb, uLeftEye), uRightEye);
  if (uView > .5) {
    gl_FragColor = vec4(vec3(map.r), 1.0);
  } else {
    gl_FragColor = vec4(color, mix(1.0, map.g, uExtracted));
  }
  #include <colorspace_fragment>
}
`
