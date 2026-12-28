# GLOBAL C2 — Art guideline: keep the art from looking AI-made

This is the rule book for every picture in the game. It comes from research on what makes an
image read as "AI-generated" (sources at the end).

## 1. Hard rules for GLOBAL C2

- Every picture in the game is drawn in code on a canvas (`public/introfilm.js`, `public/introkill2.js`,
  `public/menuart1.js`, `public/menuart2.js`, `public/broadcast.js`, `public/cctv.js`, `public/mapview.js`).
  Do not put AI-generated or text-to-image raster images in `public/`.
- Words are set as HTML or code text. Never paint letters or fake signs into a picture.
- People are simple silhouettes or back-view figures. No faces, no close-up hands, no teeth.
- One scene = one idea, one light source, one focal point.
- No scene may repeat inside one intro playthrough or inside one menu rotation cycle.

Where the art lives: `public/introfilm.js` holds the nine shots of the cold-open film, and
`public/introkill2.js` holds the soldier-and-infected shot that closes it. `public/menuart1.js` and
`public/menuart2.js` hold the twelve scenes of the main-menu feed (six each). `public/menu.js` renders
the menu wall and its live threat board; `public/intro.js` runs the film timeline. The old scene
library (39 scenes, 46-shot montage) was retired in V3.0.0 and moved to `legacy/`.
Change a scene only in its own function, then re-check it against §3.

## 2. What makes an image look AI-made (the tells)

### Surface and material
- Waxy, plastic, poreless skin; a "glazed" clay look; airbrushed smooth gradients with no material feel.
- Shiny specular highlights everywhere; everything clean and new: no wear, dust, chips, scratches or repairs.
- Every part of the frame is polished to the same finish ("too finished").

### Light
- Strong but flat glow; things glow without a visible source; rim light on every edge.
- The light on the subject does not match the light in the background; light direction changes from object to object.
- "Golden hour everywhere": warm hazy backlight applied to every scene and pushed a little too warm.
- No true darkness: shadows are soft and lifted instead of hard, dark or coloured.

### Colour
- Oversaturated colour, teal-and-orange grading, rainbow gradients, one uniform warm tone.
- Colours that ignore the scene (for example a cold blue subject in a fire-lit street).

### Detail and texture
- Detail spread evenly across the whole frame, so there is no focal point and nowhere for the eye to rest.
- Tiny decorative detail that does not add up to an idea; noise used as detail.
- Micro detail that disagrees with macro detail: bricks, shingles, windows or railing lines that drift or turn into something else up close.
- Repeated patterns (windows, tiles, fences, jewellery) that change size or spacing across the image.

### Structure and logic
- Broken anatomy: extra or missing fingers and limbs, merged bodies, long necks, wrong proportions.
- Wrong perspective; straight lines that bend; objects that sit on nothing.
- Objects in illogical places (doors, windows, signs where no builder would put them).
- Shadows and reflections that fall the wrong way or do not match the light.

### Text and symbols
- Garbled "almost text": letters that look like a language until you try to read them; signs, plates, labels and screens with nonsense characters.

### Composition and style
- Centered, frontal, symmetrical "trophy" composition; subject dead centre; horizon in the middle.
- Everything filled edge to edge; no quiet space.
- Mixed styles in one frame (photo + painting + 3D) and patches with different sharpness.
- The averaged "AI look": generic, flattering, overly cinematic, no visible choices.

### Illustration-specific tells
- Glossy shading and strong gradients that turn a flat drawing into fake 3D.
- One uniform line weight everywhere; clip-art shapes.
- Random sparkles, particles, bokeh and glow used as decoration.
- Busy decorative backgrounds that fight the subject.

## 3. Our rules (how GLOBAL C2 scenes are built)

1. **Draw in code.** Flat shapes and clear silhouettes beat fake realism.
2. **One light source per scene**, chosen before drawing: a fire, a floodlight, a window, dusk sky, the moon, a flare. Light shows two things: where it lands, and what it leaves dark.
3. **Palette of 4–6 colours per scene** from the game palette: near-black `#07090b`, slate `#131a1f`, umber `#2a2420`, smoke `#2c383f`, amber `#d79a36`, ember `#c9582a`, blood `#8f2a24`, pale fog `#c9cfc4`. No neon, no rainbow gradients.
4. **People are built from counted parts**: head, torso, two arms, two legs. No faces. Infected hunch, reach and kneel; soldiers aim; officers hold shields; civilians carry bags.
5. **One focal point** (fire glow or main silhouette), placed off-centre. Keep the top-left and bottom bands calm and dark: the broadcast text sits there.
6. **No letters in canvas art.** Signs are shapes, lights and bars only. Text comes from HTML.
7. **Wear is drawn on purpose**: chips, smoke stains, scattered debris. A few, not everywhere. Embers only near a fire.
8. **No clichés**: no lens flare, no bokeh discs, no teal-orange split, no golden hour in every scene. Vary hour and weather: dusk, night, fog, smoke, cold floodlight, red flare.
9. **Break symmetry**: subject off-centre, uneven skyline, some windows dark, some lit.
10. **Check before a scene ships:**
    - One light source only: does every highlight and shadow agree with it?
    - Can I count every limb on every figure? Any face or hand detail that can go wrong?
    - Any text, sign or plate with fake letters? (Must be none.)
    - Where does the eye land first? Is the rest quieter than that spot?
    - Colours muted and inside the game palette?
    - Do repeated shapes (windows, wheels, rails) keep the same size and spacing?
    - Is anything glowing without a source?
    - Does it read as a flat graphic scene, not a photo or fake 3D?
    - Is there dark calm space for the headline UI?
    - Does its layout repeat another scene? (No two scenes may share a layout.)

## 4. If an image generator is ever used (not for this project)

Do not use one for GLOBAL C2 art. If a future task forces a raster illustration, follow this:
- Name a real medium and era; one named light source; matte surface, no gloss; 3–4 named colours.
- Off-centre, asymmetric composition; visible grain or paper texture; no words in the image (add text by hand).
- Never write "hyperrealistic, 8k, detailed, cinematic lighting, glowing".
- Inspect at 100%: hands and limbs, text, reflections, repeating patterns, symmetry, shadows. Redraw or remove anything that fails. Tell the user a generator was used.

## 5. Sources

- AI Forensics — *The Human Guide to Detecting AI Imagery* (glazed texture, flat strong light, text, proportions): https://aiforensics.org/uploads/Human_Guide_Detecting_AI_Imagery.pdf
- Northwestern Kellogg Insight — *5 Telltale Signs That a Photo Is AI-generated* (waxy skin, oversaturation, light mismatch, smudges, hyper-detail): https://insight.kellogg.northwestern.edu/article/ai-photos-identification
- The Guardian — *How to tell if an image is AI-generated* (hands, words, hair, symmetry, textures): https://www.theguardian.com/technology/2024/apr/08/how-to-tell-if-an-image-is-ai-generated
- Creative Bloq — *How to spot AI images* (anatomy, artifacts, illogical objects, shadows): https://www.creativebloq.com/ai/ai-art/how-to-spot-ai-images
- AFP Fact Check — *Tips for identifying AI-generated content* (reflections, eyes, asymmetry, mixed lighting): https://factcheck.afp.com/tips-for-identifying-ai-generated-content
- OpenArt — *6 Visual Clichés That Scream "Made by AI"* (plastic skin, golden hour everywhere): https://openart.ai/blog/visual-cliches-that-scream-made-by-ai
- Visiora — *Anti-AI-Look Prompting* (over-smoothing, plastic texture, over-sharpening, impossible lighting, bokeh, perfect composition): https://visiora.art/guides/ai-prompt-engineering/anti-ai-look-prompting
- Kishan Design — *Why AI Images Look Like AI* (even finish, no wear, centred subject): https://www.kishan.design/read/why-ai-images-look-like-ai
- Creativepool — *How to avoid making creative work that looks like AI* (too finished, decorative noise, restrictions): https://creativepool.com/bhiorns/articles/how-to-avoid-making-creative-work-that-looks-like-ai.35166
- novincode creator-skills — *not-ai.md* (tells and fixes table: plastic rendering, even detail, symmetry, glow without source): https://github.com/novincode/creator-skills/blob/main/skills/illustration/references/not-ai.md
- Netfuture — *Identifying AI art* (unsolicited noise, micro level not matching macro level): https://netfuture.ch/2023/01/identifying-ai-art
