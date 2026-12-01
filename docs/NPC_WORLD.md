# NIA embodied world v2

The primary website loads NPC.fbx automatically (46 clips observed in the supplied recording). 
The world is a small bounded procedural plaza with five landmarks. NIA has simulated age,
energy, curiosity, visits, current goal and activity. A utility planner chooses exploration,
observation or rest using internal drives; physical requests are validated against available
animation clips before scheduling. World actions work independently of the Qwen language layer.
No claims of consciousness, open-ended general intelligence or real-world agency are made.

Manual animation preview pauses world simulation. Auto restores it. Vida autónoma toggles
self-selected tasks. The camera follows motion by default; orbit and frame are available.
Walk/run move the parent transform on the floor, using a horizontal-root-motion-stripped
copy of the clip. Original clips remain available in the library. The map uses unobstructed
straight-line navigation, not a general navmesh. Jump duration is tied to the FBX clip.
World memory records completed activities, not merely requested ones.

The floating dialogue uses fixed width, pagination and exponentially smoothed head projection.
The full transcript remains visible in a separate messaging-style column. The library is collapsible.

Tests: node tests/npc-world-smoke.js checks the deterministic simulation and request parsing
with neural-enabled/disabled context flags; these are not actual Qwen inference tests.
Browser/WebGL, actual Qwen quality and gait/foot contact require visual/runtime verification.

## Resident agency (web)
The world chooses from supported actions using energy, curiosity, novelty, preferences updated from outcomes, repetition penalties and cognitive drives. Current commitments compete with social or physical requests; messages can be ignored rather than canceling work. The HUD reports the decision without generating a fake conversational reply. Qwen remains a language layer, not the owner of physical behavior. The world continues while the chat is busy. Only completed experiences adjust preferences. Preferences are session-local; `/reset` starts a new life. This is bounded utility AI, not consciousness, self-authored arbitrary goals or persistent background life. The web test suite includes both neural-routing flags but does not run actual Qwen inference.

## Autotelic planning
NIA generates goal candidates from needs, reachable landmarks, observed places, action costs and recent goal results. A selected goal can contain several executable steps and is retained until completed, interrupted or unavailable. `/life` displays the active goal, motivation, steps and recent outcomes. The HUD displays current step and completed goal count (bounded history). `NpcIntEmbodiedWorld.snapshot()` exposes plan, site/action memory and goal history. Comparison evidence is limited to measured visits, observation counts and travel costs; it does not represent visual perception or an understanding of objects. Goals are composed within the available action vocabulary; new skills are not invented. Learning and age remain session-local. Qwen remains optional for language, not required by the planner. No life is simulated while the browser is closed; the physical simulation currently requires a loaded avatar and active Auto mode. The world test suite covers both neural routing flags, not actual inference.

## Locomotion and continuity
Walk/run use the original authored in-place clips; the world controls translation, shortest-angle heading, acceleration and arrival braking. The avatar blends idle/pivot/gait using AnimationMixer crossFadeTo and scales playback with measured movement speed. Gait phase is retained across walk/run transitions. No foot IK or measured stride-length calibration is claimed. The nominal speeds are 0.82 and 1.65 m/s; tune with /gait walk <m/s> and /gait run <m/s>. /gait facing 180 reverses the model's visual forward axis if required. These settings are local. Life checkpoints persist age, position, preferences, observations, action statistics, recent goals and the active plan to localStorage every three seconds and on page hide. A partially executed step resumes from the saved position rather than being counted as completed. There is no simulation during page closure; /reset replaces the life checkpoint. Other devices and private browsing do not share this checkpoint. Actual FBX foot contact and WebGL blending still need visual verification.

## Habitat v3
The world now has 11 landmarks on an 18x18 floor, seven functional simulated stations, and four static rectangular obstacles. A visibility-graph shortest path uses clearance-expanded corners and the same obstacle geometry as the scene. Station use changes bounded needs, knowledge/inventory counters and object memory; the station icons and idle interaction pose are proxies, not hand IK or physical manipulation. Direct messages are visibly acknowledged, can pause locomotion briefly, and a declined interaction returns an explicit reply. Qwen is still optional. The inspector exposes needs, plan, stations, minimap and journal. Local life checkpoints include the new needs and object experience. Browser and model verification remain necessary.

## Personal life v4
The roofless private room has a bed and desk, plus a lamp and atlas visible after the associated projects are finished. Three authored multi-stage projects persist progress, wait conditions, material requirements and permanent achievements. The planner uses cumulative repetition penalties and shifts to unmet needs, new discoveries and quiet time after all three are complete rather than endlessly restarting those projects. This is not unbounded self-generated purpose. Episodic conversation records store actual received text and printed replies (160 turns, browser-local), and the chat queue serializes both symbolic and neural requests. Interrupted pending messages are marked failed on reload rather than pretending they were answered. Qwen receives relevant memory and current project state. Mobile has compact controls and a separate inspector. No physical hand/foot IK, real sleep pose, or visual verification is claimed; furniture and project outcomes are simplified procedural meshes. The simulator tests run without actual Qwen inference.

### Evidence-driven research
The first observed effect of a station creates an open question. A subsequent measurement under a sufficiently different starting state can resolve it; alternatively the planner can propose one focused investigation. Findings quote the two measured samples and explicitly avoid treating them as universal rules. These discoveries persist. A six-minute simulated day cycle drives the displayed day/time, light intensity, and some home preference. Neither research nor project progress uses fabricated external knowledge; they are observations of the programmed simulation.

## Living habitat v5
Object reference resolution answers follow-up questions with actual request status, including interruption and completed use. The NLP adapter now returns its previous send promise and displays responses before resolving. The simulator has two independently navigating procedural residents, encounter-based trust, adjustable traits, range/FOV/obstacle-based perception (not image recognition), use-dependent station wear and persistent maintenance/report missions generated from current events or measured findings. Completed reports are retained as identifiers; old completed missions may be pruned. Qwen browser mode can periodically select an existing candidate by index; local code rejects stale, invalid or excessively low-utility candidates and urgent needs take priority. It does not generate arbitrary executable code. The optional IK test button enables guarded CCD on detected arm/leg chains, a held-cup visualization, and stationary foot-penetration correction; this is not gait foot locking, full contact dynamics, or validated manipulation of the specific FBX. No visual runtime or real Qwen inference was performed for these changes.

## Life-sim farm
The habitat now measures 28 by 28 simulated meters, with 22 navigation anchors and 17 stations. Three plots share seeds, harvested vegetables and meals; water is depleted during growth and watering is necessary. Harvest returns seeds and produce; cooking consumes two vegetables to make four meals, and eating consumes one meal or vegetable. NIA, Luma and Teo have hunger and fatigue; residents independently select farming, cooking, food, rest and water. All resource state and needs persist in local checkpoints. The farm tab shows current crop growth and inventory. Sitting uses the exact floor-sitting clip when present; chair alignment and sleeping/eating/planting/cooking animation choreography remain unverified or absent. The new props are procedural, not physically manipulable. Simulations and mocked adapters were tested, not the live WebGL renderer.