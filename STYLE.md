# Storm-Lit Maritime Realism — Style Bible

> Heavy granite masonry, oxidized copper, wet basalt, and hand-fitted tarnished brass standing alone inside a furious North Atlantic squall, cut through by a single molten tungsten Fresnel beam.
> References (visual grammar only): large-format nautical photography, 19th-century coastal lighthouse engineering plates, chiaroscuro maritime cinema.

## 1. Essence, and what it is not
- **Core Premise:** Extreme thermal and tonal contrast — vast, cold, wet, storm-dark exterior architecture and sea pitted against a tiny, fragile, incandescent brass-and-glass mechanism keeping watch indoors.
- **One-Glance Traits:**
  1. Slate-blue midnight rain atmosphere with lightning-split silhouettes.
  2. Molten amber-gold (`#FFD27A` / `#FF9B35`) volumetric Fresnel light shafts piercing diagonal rain.
  3. Wet high-contrast PBR materials: gleaming rain-slicked basalt, streaked limewash stone, verdigris copper, dark cast iron, tarnished brass.
  4. Grounded architectural and mechanical precision (rivets, corbels, gussets, clamps, prism rings, bevel gear teeth).
  5. Generous breathing room with restrained, crisp serif captions floating without heavy bars.
- **What it is NOT:**
  - Not cartoon/cel-shaded or low-poly stylized.
  - Not brightly lit, flat daytime coastal postcard imagery.
  - Not sci-fi glowing neon cyan/orange cyberpunk lighting.
  - Not clean CGI showroom perfection — every exterior surface carries rain sheen, salt crust, soot, rust streaks, or tide-line darkening.

## 2. Materials & rendering
- **Medium & Render Pipeline:** Remotion `@remotion/three` + `@react-three/fiber` + Three.js WebGL2, single persistent `<ThreeCanvas width={1280} height={720} shadows="percentage" dpr={1} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, outputColorSpace: THREE.SRGBColorSpace }}>`, metric scale (`1 unit = 1m`).
- **Scale & Form Construction:** Every hero and foreground asset uses 3-tier construction:
  - *Primary:* Profiled `LatheGeometry`, beveled `ExtrudeGeometry`, `CatmullRomCurve3` tubes, sculpted heightfield terrain.
  - *Secondary:* Structural sub-assemblies (corbels, mullions, stanchions, prism rings, gear teeth, governor balls, jetty pilings, hull framing).
  - *Tertiary:* Rivets, hex bolts, saddle clamps anchoring pipes/downspouts, weathervane, pressure gauge, rope coils, rain gutters, base contact AO strips.
- **Surface Finish & Textures:** Paired 512–1024px offscreen `<canvas>` maps (`map` + `roughnessMap` + `bumpMap`) generated deterministically once in `useMemo`:
  - Wet granite masonry: roughness `0.42–0.78`, vertical rain streaks, darkened lower courses near plinth & eaves.
  - Wet basalt rock: roughness `0.22–0.65`, sharp crystalline facet bump, tide-line darkening below `y = 1.6m`.
  - Oxidized copper verdigris: roughness `0.48–0.72`, muted patina seams over darker bronze undertones.
  - Tarnished brass: metalness `0.86–0.94`, roughness `0.24–0.48`, subtle brushed radial grain.
  - Cast iron: metalness `0.78`, roughness `0.44–0.68`, chipped slate-charcoal edges.
  - Fresnel glass: `MeshPhysicalMaterial` with `transmission: 0.88`, `ior: 1.52`, `roughness: 0.06`, `thickness: 0.35`, subtle green-gold rim tint.
- **Lighting & Shadows:** Procedural PMREM environment baked once inside `useMemo` at restrained intensity (`0.38–0.55`). Exterior key light: cold storm moonlight directional (`#94B6D2`, `intensity 1.1–1.6`, 2048px soft shadow map, `shadow-bias={-0.0004}`, `shadow-normalBias={0.025}`) paired with low hemisphere fill (`#4D6E8A` sky / `#151A1F` ground) so silhouettes read crisply. Interior key light: warm tungsten point/spot cluster (`#FFD27A` / `#FF9B35`) inside the Fresnel mantle casting dramatic gear shadows. Evolving lightning spikes (`#DCEBFF`) and pre-dawn horizon break (`#C49A6C`) shift mood across acts.
- **Effects in This Medium:** Custom GLSL Gerstner-wave storm ocean with Fresnel reflection, beam specular bounce, and wind-sheared foam; custom GLSL soft volumetric dual-cone Fresnel beam with rain-shaft attenuation; animated rain-streak lantern glazing shader; instanced diagonal rain streaks and physics-timed sea-spray bursts.

## 3. Colour logic
- **Color Relationships:** Exterior world stays tightly desaturated in cool slate, wet charcoal, and muted ocean teal (`saturation < 28%`). High saturation and peak luminance are reserved **exclusively** for incandescent tungsten light, the Fresnel beam, the keeper's storm lantern, ship running lights, and the brief pre-dawn horizon crack.
- **Palette:**

| Role | Hex | Usage & Coverage |
| :--- | :--- | :--- |
| Primary Background / Sky | `#0B1520` | Storm sky dome zenith & exponential fog base |
| Storm Horizon / Cloud Mist | `#24394A` | Mid-distance fog bank (warms to `#6B7B82` → `#C49A6C` in resolution) |
| Shadow / Dark Anchor | `#161B20` | Wet basalt cliff, cast-iron mullions, deep shadow cavities |
| Midtone / Structure | `#8D8E88` | Weathered limewash granite tower shaft with wet streaks |
| Secondary Metal / Patina | `#4D736B` | Oxidized copper cupola dome, gutters, brass patina |
| Hero Mechanical Accent | `#B88A44` | Tarnished brass gears, lens frames, pressure gauge |
| Hero Human Silhouette | `#C48A2C` | Weathered oilskin slicker & sou'wester hat |
| Focal Accent / Light | `#FFD27A` / `#FF9B35` | Burner mantle, volumetric beam, storm lantern core |
| Sea Foam / Rain Spray | `#CFE4EC` | Wave crests, shoreline surf, falling rain streaks |
| Typography / Caption | `#F2EDE2` | Crisp floating serif/sans captions with soft dark drop shadow |

## 4. Type & subtitles
- **Self-Hosted Fonts:** High-contrast editorial serif (`Cinzel` or `Cormorant Garamond` / `Georgia` fallback) for film title, clean readable serif/humanist sans (`Inter` or `EB Garamond` / system serif fallback) loaded via `public/fonts/` + `staticFile()` + `FontFace` gated by `delayRender()`.
- **Medium-Native Treatment:** Floating lower-center cinema captions (`26–28px`, subtle `0.03em` tracking, layered soft dark text-shadow, **no** full-width opaque bars blocking the ocean). Minimalist title card floating over open storm sky with delicate hairline rule.

## 5. Motion quality
- **Cadence & Weight:** Smooth 24 fps physical inertia. Massive elements (tower, stone cliff, cast-iron pedestal) remain planted with rock-solid stillness. Mechanical clockwork turns with weighted rotational momentum (`lensAngle(t)`). Storms carry rhythmic heave and snap (Gerstner ocean swells, whipping rain, violent trawler pitch/roll).
- **Contrast Between Layers:** Rigid iron/stone stillness vs. steady hypnotic brass rotation vs. chaotic wind-driven ocean & rain vs. strained human effort with `0.10–0.18s` secondary follow-through during the manual crank climax.

## 6. Camera grammar
- **Lenses & Framing:** `24mm` dramatic low-angle wide establishing shots emphasizing height and storm vulnerability; `35–50mm` natural framing for cliff push-ins, lantern room interiors, and gallery silhouettes; `70–85mm` telephoto/macro compression for meshing bevel gears, pressure gauge, and distant pitching trawler.
- **Movement Vocabulary:** Slow hydraulic push-ins, dignified sweeping crane/arc moves, locked tripod tension frames before lightning/climax beats, and one soaring continuous pull-out signature shot following the restored beam across the sea.

## 7. Sound palette
- **Foley & Material Texture:** Authentic CC0 recordings (heavy North Atlantic surf, gale wind howl, torrential rain on glass, crackling thunder, brass clockwork ticks, iron latch/crank mechanics, deep harbor foghorn, dawn gulls) anchored with Python `dsp.py` sub-bass wave slams, metallic gear-jam scrape, ratchet resonance, and warm tungsten burner hum.
- **Space, Voice & Silence:** Distinct acoustic contrast between vast wet open-sea exterior (`room size 0.72`) and tight glass-and-iron lantern room interior (`room size 0.28`). Gravelly/warm mature narrator speaking sparsely with generous storm breathing room. One deliberate `0.5s` near-silence breath right after the peak lightning flash before the thunder and gear jam slam in.

## 8. Native moves
- **Volumetric Beam Reveal:** Sweeping additive light cone crossing directly across dark fog to momentarily expose a distant hazard (the trawler) before plunging it back into shadow.
- **Thermal Cut (Exterior Cold → Interior Gold):** Hard visual and acoustic cut from roaring blue-black gale into warm, muffled, ticking brass sanctuary inside the lantern room.
- **Rain-Glass Framing:** Shooting hero optics *through* curved animated rain-streaked glass so wet rivulets catch distorted amber reflections.
- **Physics-Locked Horizon:** Wave crests, foam rings, ship pitch/roll, and splash particles all obey one shared mathematical wave function so storm power reads as physically cohesive.
- **Dawn Fracture:** Transitioning fog color, sky gradient, and key-light elevation smoothly from midnight indigo to cold silver-gold on the final calm shot.

## 9. Pitfalls of this medium
- **Raw Cylinder Tower / Primitive Box Rocks** → Use multi-point `LatheGeometry` profiles with corbels, buttresses, deeply recessed doors/windows, iron railings, and sculpted multi-octave displaced basalt crags.
- **Plastic Solid Beam Cone** → Use soft radial + longitudinal Fresnel-attenuated GLSL additive shader with rain-shaft flicker and zero hard geometric edge.
- **Washed-Out Flat Ambient Night** → Keep ambient/hemisphere low, push cool moonlight vs. warm tungsten contrast, and darken contact bases/eaves in canvas textures.
- **Detached or Interpenetrating Mechanical Parts** → Build Fresnel rings, bevel gear, pinion, mercury bath, and pedestal on exact shared axial coordinates inside nested parent groups; clamp all pipes/downspouts with visible brackets.
- **Unreadable Subtitles Against Bright Beam / Foam** → Use layered dark text-shadow + gentle local radial backdrop vignette only behind active captions; restrain beam intensity near lower frame band.
- **Speckled Noise / Low-Bitrate Compression Mush** → Avoid per-frame film-grain noise shaders; rely on crisp directional shadows, smooth sky gradients, and clean baked contact darkening.
- **Camera Clipping Through Glazing or Rock** → Constrain interior shots inside octagonal lantern radius (`r <= 2.4m`) or hide rear mullions cleanly, and derive exterior camera Y strictly above `max(groundY(x, z), waveY(x, z, t)) + 1.2m`.
