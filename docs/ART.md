# Furrency art

The original illustrations were created with the built-in image generation tool and encoded as WebP for the browser. The title lettering in `public/furrency.svg` is hand-built vector art. The game draws its kin, projectiles, targets and effects separately at runtime. The share card and icons use the local brand renderer described in the README.

## Cloud Ferry Passport

`src/art/passport.ts` draws six stamps and a portrait of the Chief. Each stamp starts out as a sketch. The first success adds colored ink. Finishing a collection adds a foil border, an engraved star and a crown. Each design has a different silhouette and hand-drawn lettering. The page draws the portrait and each stamp once, then repaints only changed artwork. Selecting an earned stamp plays a short impression unless reduced motion is on.

`src/art/passport-print.ts` opens on demand. It lays out the current look, six stamps and progress on a 2400×1600 travel print. The banner changes when all six are stamped and again at six golds. The print leaves out identifiers, links and recommendations. Set `PASS_SHOTS` and run `node qa/passport-art.mjs http://127.0.0.1:5193/` with Vite running for the proof sheets and four sample prints.

## Star Curling

`src/art/curling.ts` paints six ice rinks at the same 600-unit scale used for every bounce. The dotted preview follows the simulated path. The rink caches the ice and the finished constellation separately from the moving comet. Both Chiefs wear skating scarves so even two identical looks can be told apart. The rink and both portraits stop drawing between throws.

`src/art/curling-print.ts` places the winning constellation in a crystal shield between the two skaters. The 2400×1600 print includes only the medals earned. The result uses the actual pair, including the two Chiefs in an invitation. Printing from Rinks uses the current Chief, the local partner and the best verified clear. The game loads print art on demand.

## First prowl

`src/art/prowl-sky.ts` draws a crossing between two floating islands. The sun behind the trail changes with the defending king. An open Den shows the spotted hoard, a guarded one shows the king and any intercepting defender. A static map keeps the report still while the player reads. The live arena has its own canvas.

`src/art/raid-ending.ts` draws a different keepsake for a captured hoard, an empty Den, a retreat or a fallen king. The accompanying text comes from the confirmed result. Use `PROWL_SHOTS` with `qa/first-prowl.mjs` and `RAID_SHOTS` with `qa/raid-ending.mjs` against the local development server.

## Midnight Masquerade

`src/art/masquerade.ts` draws the village theatre in Canvas 2D. The six sets use separate palettes and props. The guest performer, a member of the cast, the runaway trunk and the final bow occupy a transparent foreground. The stage redraws the scenery only when switching shows or resizing. `poster` and `album` reuse the same drawing functions for the souvenir ticket and season album at 1800×1200. The playbill remembers costume choices. Printing a season uses the Chief’s current face and colors.

To review all six shows, set `MASQUE_SHOTS` to an output directory and run `node qa/masque-art.mjs http://127.0.0.1:5193/` with the development server running.

## Title illustration

`public/sun-pack.webp`

Use case: illustration-story
Asset type: a finished panoramic full-bleed background key illustration for a premium whimsical arcade strategy game start screen. Wide 16:9 landscape frame, no text at all.
Primary request: An EXUBERANT masterpiece of high-energy graphic cel-shaded character illustration. A charismatic, huge MANED GOLDEN SUN LION KING leading his pack in a dynamic charge leaping from upper right toward lower left through the sky. A small tilted floating gleaming angular gold three-spike crown above his mane. Gorgeous big bold furry lion face, warm honey yellow and cream muzzle, cute black triangular nose, huge delighted open-mouthed cheeky grin with two pointed fangs and pink tongue, playful intimidating expressive brow, one eye golden and his other a bright cyan glowing cyber eye surrounded by a black tech marking with a thin blue light trail. Windswept streaks in a glorious red-orange and yellow mane flying out to the right. Black futuristic sports jacket with bold golden trims, glowing turquoise accents, sky blue scarf streaming. One giant foreshortened fluffy clawed golden paw reaching toward viewer at lower middle. Supporting him, TWO distinct much smaller sidekicks, a cocky white & violet cyber ninja wolf to his right and a cute mischievous ginger fox pilot wearing round goggles and a turquoise bandanna above-left behind his shoulder. All three are fluffy animal characters. Characters are colorful, sharp and chunky, extreme personality, crisp hand-inked black outlines, dynamic silhouettes, lovely shapes and fur tufts. Bright golden yellow rimlight, sharp controlled deep indigo shadow shapes. Rich clean anime comic poster finish with very subtle printed halftone details.
Composition is crucial. Full BLEED. Characters occupy RIGHT 58% ONLY, lion dominates, his face centered at 72% width and 42% height, crown fully inside at 15% height. Flying pack framed by a glowing warm pastel golden sun, peach and pink cloudbanks and a stunning purple twilight sky. On the far bottom below them are a few beautiful distant floating rocky fantasy islands with waterfalls, evergreens, crystals and tiny village silhouettes in deep dusk blue violet. A few bright pink faceted rhombus-shaped floating gems and round golden coins, speed lines, tiny sparkle stars. LEFT 42% intentionally calm spacious atmospheric deep midnight blue violet sky with faint stars, subtle cloud wisps and darker silhouetted mountains at the very bottom for overlaying menu later. Keep all faces, paws and bright areas on the right. No words, letters, logos, text, UI or watermarks, no framing, no border, no 3D render, no realism. This is original character game splash art, with bold readable forms.

## Floating islands

`public/sky-isles.webp` uses the title illustration as a reference.

Use case: illustration-story. A panoramic 16:9 original background plate for a side scrolling game set among floating islands at twilight. Use the same crisp anime cel-shaded comic style, palette, cloud painterliness, distant islands and fantasy world as the reference art. A landscape only, without any characters, coins, jewels, UI, words, titles or lettering. Big glowing golden sun with a few concentric rings of warm light and flickers centered 72% from left, 42% down the image in a magnificent vivid gradient evening sky, deep midnight violet at top, peachy gold at warm sunset horizon, dramatic backlit coral and dusty pink cloud trails, stars sprinkled above and a few shooting stars. Beautiful rocky fantasy islands hovering at different heights in the sky sea with tiny stylized villages and pointy shingled turrets, blue streams of sparkling waterfall off the edges. Dark lush evergreens, several clusters of large faceted luminous bright neon pink crystals, and amber cottage windows. Several layered mountains and distant islands at bottom. A rocky outcropping cliff on each of the bottom corners. A clear golden view through to the sun on the right, middle foreground open. No figures. Edge to edge detailed environment illustration, clean and beautiful, no border.

## Nook and Arcade illustrations

These three WebP files use the built-in image generation tool. The game renders the Chief, Kin, room lighting, particles and game pieces separately. The cover sheet uses a reference lineup drawn by the game's own renderer. The original prompts follow.

### Treehouse

`public/nook.webp`

```text
Use case: illustration-story
Asset: A gorgeous original background plate for a premium 2D comic-ink cozy furry fantasy game. Generate one landscape 3:2 full bleed hand painted game background, no characters, no words, no UI. An intimate treehouse clubhouse high above an ocean of pink and purple clouds. Camera about eye level looking straight toward a huge arched opening in the back wall of a warm cozy rounded timber loft. Upper CENTER bright luminous opal-turquoise to violet periwinkle afternoon sky, peach cumulus clouds and a few fantastical tiny distant floating rocky islands with waterfalls seen through the open round arch, occupying middle 55 percent width. On the far left border a rough shelf of colorful books and small trailing plant, on the far right edge shade and a curving natural wood pillar, gentle hanging ivy. A string of golden globe lights pleasantly draped across top corners. Below arch a low wooden sill or bench. Golden organic timber frame. The lower 50% of the picture is CLEAR, completely empty honey-colored warm floorboards extending to camera, slightly curved with perspective, with some afternoon sun patches and cast shadows of leaves only. Keep center clear so I can add a rug, characters and furniture to the floor later. Avoid any objects anywhere on the floor including rugs. This is an empty stage. Bright warm golden shaft of light from upper left, cheerful sense of depth, jewel-like colors, beautiful atmospheric perspective, cozy dappled shadows turning indigo along the edges. Lush anime cel shaded color art with lively strong dark plum hand ink contours and subtle comic halftones, rich vivid playful fantasy, polished professional 2D animation feature background. No text, people, animals, UI, frame, border, watermark, logos, 3D or realism.
```

### Keepsakes

`public/keepsakes.webp`

```text
Use case: illustration-story. A game asset sheet of exactly SIXTEEN cute collectible object sprites for a premium comic-ink animal game. Square image, transparent background. Four equally spaced columns, four equally spaced rows, 4 x 4 invisible square grid. Every object centered inside its square, each of similar visual size, no overlapping, a generous margin around every object. No cropped elements. Consistent straight-on front view with a little of the top visible. Stunning jewel-toned vibrant colors, cartoon cel shading, glossy highlights, dark purple ink outlines, rich details, warm golden light from upper right. No shadows outside an object, no ground, no text, no frames, no lines separating the cells. The following rows in reading order ONLY:
Row 1: a turquoise jug of white daisies and yellow flowers; a cluster of three red mushrooms with white spots growing on a mossy base; a golden glowing star-shaped lantern in a dark purple frame; a plush pink heart cushion with a cute embroidered pawprint.
Row 2: a lush leafy fern in a terracotta pot; three stacked ornate fantasy books with bookmarks; sky-blue porcelain teapot with gold stars and little matching teacup; a cluster of magenta and purple glowing crystal gems on a rocky base.
Row 3: a big coral ball of wool yarn with two wooden knitting needles; round glass fishbowl with one little orange goldfish; a strawberry cupcake with swirled white icing and cherry; a golden acoustic GUITAR with a short neck, leaning slightly to the right.
Row 4: colorful rainbow-shaped ornament between two fluffy white clouds; detailed glass snow globe containing a tiny winter pine tree; round orange smiling jack-o-lantern pumpkin; a golden puffy five-pointed shooting star pillow with a streaking turquoise and pink tail.
Each must be fully visible and standalone. NO other elements at all. Grid centers exactly 12.5%, 37.5%, 62.5%, 87.5% on both axes.
```

### Arcade posters

`public/arcade.webp`

```text
Use case: illustration-story. Supporting reference: my original game cast lineup, used ONLY to match physical traits. Generate a single new wide landscape 3:2 game art sheet of FOUR rich, exciting, edge-to-edge arcade key art covers, 2x2 grid. EXACTLY 4 equal sized separate full bleed rectangles touching each other directly with a straight cut at x=50% and y=50%, no borders, no framing, no margins, no gutters. No text of any kind, no lettering, no game UI or logos. Each quadrant is a full illustration focused on ONE of these characters. Use premium world-class expressive colorful Japanese 2D arcade cover illustration with dynamic comic-book black ink contours, spectacular atmospheric perspective, bold flat cel shading and highlights, ultra expressive cute fluffy anthropomorphic animals in action, subtle halftone textures and graphic action lines. Compose each cover with a very prominent character face near the upper middle of each individual frame, to allow text overlay in lower fifth later.
Top left: the cream and brown bandit-mask ferret from left of the reference, with one hot pink glowing cyber eye, in an aviator jacket and pilot goggles on his head, comically panicked, arms full of tumbling cardboard delivery boxes, parachuting over a fantasy mountain town under a radiant cyan blue sky with dynamic speed clouds.
Top right: the brown mohawk boar with tusks, orange cyber eye and pink snout from second in reference, friendly shy smile and flower behind ear, wearing an apron presenting a huge bouquet of daisies, yellow and pink flowers to us, petals flying, soft rich pink and lime sunny spring garden background.
Bottom left: the third one, the jet black and white badger with goggles on forehead and orange cyber eye, adorable grumpy expression on a lunch break with a comically oversized sub sandwich full of lettuce, cheese and tomato inches from his open mouth, warm tangerine background, glowing forge and brass gears behind.
Bottom right: the fourth one, the pink mole with long pointy pink snout, yellow construction helmet and glowing headlamp, excited look of crazy discovery holding a glowing huge fantastical pink gem in claws. Indigo underground crystal cave, magenta and teal crystals, shimmering sparks and action burst. Four unique illustrations in one grid, all with the same polished inked comic look. Absolutely NO text, NO seams or frame lines.
```
