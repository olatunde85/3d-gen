# Animations

There are 283 clips. The character loads playing **Idle**. The animation bar at the top of the viewport has quick buttons (Bind pose, Idle, Walk, Run), previous / next, and **All animations**, a drawer with search and categories that keeps the character in view.

| Category | Clips |
| --- | --- |
| Idle & stance | Idle, Crouch idle, Stand at ease, Stand tall (loops) |
| Poses | Contrapposto, Hand on hip, Look over the shoulder: held stances for a lookbook, with a breath, a slow shift of weight and the face's own blinks and glances; the feet stay planted; Hands on hips, Arms folded, Hands in pockets: recorded held poses (loops) |
| Locomotion | Walk, Slouch walk, Model walk (catwalk), Proud walk, Cool walk, Hip-sway walk, Sultry walk, Strut, Relaxed walk, Brisk walk, Swagger, Cross-step walk, Hip-wiggle walk, Run, Run leaning left/right, Walk backwards, Strafe left/right (loops; in place, or with root motion) |
| Turns | Left/right 45°, 90° and 180°, full 360°; Spin right, Spin left (loops) |
| Actions | Jump, Fall, Hit reaction; Jump start, Jump (in air) (loop), Jump land and Running jump for engine character controllers; Forward roll, Side dodge left/right; Running slide, Stumble and recover |
| Combat | Fighting stance (loop), Punch, Low punch, Punch combo (jab, cross, hook), Front kick, Roundhouse kick, Block (unarmed); Sword idle (guard) (loop), Sword slash, Sword block, Sword combo (three cuts), Sword thrust; Shot in the head, Shot in the chest, Shot in the back, Shot in the stomach, Shot in the leg, Shot in the arm |
| Reactions | Hit from front / back / left / right, Knockdown, Death (fall forward / backward), Get up (from back / front) |
| Interaction | Pick up (ground), Put down / drop (ground), Use / press, Open door, Push, Handshake (two people); Carry idle, Carry walk, Head-load idle, Head-load walk (loops) |
| Everyday | Talk with gestures, Phone call, Texting, Take a picture, Lean on wall, Look around, Sweep (loops) |
| Emotes | Wave, Cheer, Laugh, Laugh hard, Talk, Cry, Clap, Dance (groove), Dance (party bounce) (loops); Point, Thumbs up, Bow |
| Sitting & lying | Sit down, Sit idle, Stand up (on a chair); Lie down, Sleep (on the back) |
| Swimming | Tread water, Swim forward (front crawl), Swim breaststroke, Swim backstroke (loops); Dive into water, Climb out of water |
| Climbing | Climb ladder up / down, Ledge hang (loops); Vault over obstacle, Climb up ledge |
| Sports | Shoot (football), Pass (straight), Side pass left / forward / right (inside foot), Receive ball (inside foot), Chest control, Header, Jumping header, Standing tackle, Slide tackle, Defensive wall (stance, loop) and (jump); Goalkeeper ready (loop), Goalkeeper catch, Goalkeeper punch, Goalkeeper dive left/right, Goalkeeper low dive left/right; Pick up ball, Bounce ball (loop), Side throw (right / left hand), Two-hand throw forward, Throw-in (overhead), Low throw (right / left hand); Siu celebration |
| Fitness | Squat, Lunges (alternating), High knees, Push-ups, Plank, Sit-ups, Coach: clap and point; Dumbbell curls, Kettlebell swing, Barbell back squat, Deadlift (all loops) |
| Shooter | Pistol idle (low ready), aim (two hands or one hand), fire, walk, run, sprint and strafe left/right. Rifle idle (low ready), aim idle, fire single, fire full-auto, reload, aiming walk / walk back / strafe left / strafe right, run, sprint, crouch aim and crouch walk. Take cover, Cover idle (loop), Cover fire (pop up). Rifle hit from front / back, Rifle death (fall forward / backward). Throw grenade |
| Aerial | Skydive, Activate parachute (deploy), Use parachute (glide), Land parachute |
| Vehicles | Riding, driving and piloting for fourteen vehicles, with boarding/alighting, stunt rolls, crash escapes, jet runway manoeuvres, parachute bail-outs and the tank gunner. Each vehicle has its own group (for example **Vehicles · Jet aircraft**) |

Clips that end where another begins chain without a pop: Idle → Sit down → Sit idle → Stand up → Idle; Lie down, Sleep and Knockdown → Get up (from back); Death (fall forward) → Get up (from front); Pick up → Carry idle; Ledge hang → Climb up ledge → Idle; Fighting stance → Punch combo, Front kick, Roundhouse kick or Block → Fighting stance; Sword idle → Sword combo or Sword thrust → Sword idle; Rifle idle → Take cover → Cover idle → Cover fire → Cover idle; Rifle death (fall forward / backward) → Get up (from front / back). Feet are grounded automatically (crouch, landing, steps), and switching clips in the viewer crossfades over 0.25 s.

## Your own animations

Animations from Mixamo, Blender, other tools and motion capture join these clips through [content packs](packs.md): drop the files into **Add animations…** in the animation browser (or run `npx ara3d pack <folder>`), and Ara retargets them onto its rig. Its animations are listed under the pack's name and export with the character.

## Motion capture

These clips are recorded performances from the [CMU motion capture database](http://mocap.cs.cmu.edu) and the [100STYLE dataset](https://zenodo.org/records/8127870) (Ian Mason, Sebastian Starke and Taku Komura, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), retargeted onto each character:

- Walk, Walk backwards (the same performance reversed), Slouch walk, Run and Strafe left/right. Strafes keep their recorded feet and pelvis with a more upright upper body. Carry walk, Head-load walk and armed locomotion use these recordings with arm IK layers; Model walk uses the recorded Walk with the legs closed.
- Proud walk (105_11), Cool walk (105_23), Hip-sway walk (105_30), Sultry walk (137_38) and Strut (142_18): styled walks, each a whole number of strides from a straight stretch of its take, travelling forward at the speed it was recorded.
- All seven turns use CMU 69_17's turn-in-place steps, played at twice the captured speed: 0.95 seconds for 45°/90° turns, 1.8 seconds for 180° and 3.6 seconds for a full turn. Right turns mirror the performance; 45° turns adapt the quarter-turn heading. The named angles are exact and finish standing in the new direction.
- Relaxed walk, Brisk walk, Swagger, Cross-step walk and Hip-wiggle walk (100STYLE's Neutral, Proud, Strutting, CrossOver and WiggleHips forward walks): a stride each from a straight pass, travelling forward at the recorded speed.
- Stand at ease, Stand tall, Hands on hips, Arms folded and Hands in pockets (100STYLE's Neutral, Proud, Akimbo, ArmsFolded and HandsInPockets takes): a few seconds of the actor standing in the pose, looped.
- Spin right and Spin left (100STYLE's SpinClock and SpinAntiClock): turning on the spot, looped over whole turns.
- Jump and Low punch, including their recovery. Jump, Running jump and Low punch finish in the upright Idle pose.
- Cry.
- Sit down and Sit idle (Stand up is Sit down in reverse).

The retargeting:

- **Alignment:** limbs are aligned to the recording's rest pose.
- **Calibration for the body:** arm hang, stance width, flat planted feet, and each actor's neutral head position.
- **Loops:** close seamlessly.
- **Floor contact:** the feet keep it, and the toes bend rather than dipping through the floor.

The takes and cuts are listed in `scripts/mocap-takes.ts`. `npm run build-mocap` bakes them into compact data (`src/core/anim/clips/mocap-data.ts`), so the app, the exporters and the tests have them without the source files.

## Interaction and carried props

Choose a prop under **Carry**. Props that clips hold have their own rigid joint, export in GLB/FBX/OBJ, and animate in GLB and FBX. Set **Weapon: None** for two-hand holds.

- **Pick up (ground)** (3.4 s): look down, reach forward, squat with the hands clear of the knees, close both hands on a low object, then lift with the legs. Grip at about 1.5 s; the clip ends in the first pose of **Carry idle**.
- **Put down / drop (ground)** (3.4 s): the reverse of pickup. Lower the object to the floor around 1.6 s, release it, then return upright. Chain Carry idle/walk → Put down → Idle.
- **Use / press** (1.65 s): reach with the right hand, press with the extended index finger around 0.88 s, then retract.
- **Open door** (2.8 s): reach for a handle on the right, turn the latch around 1.0 s, pull through a 32° arc, release and return. The hinge is to the character's right. Animate your door to match the handle path.
- **Push** (2.6 s): reach with both open palms, brace in a staggered stance and drive forward, then recover. The main effort is between 1.15 and 1.65 s.
- **Carry idle** (3.6 s loop) and **Carry walk**: a two-hand hold of a roughly 40 cm-wide object in front of the torso, wrists 46 cm apart with palms facing inward (scaled to the character's height). Carry walk is the recorded Walk about 15% slower, with its footfalls, hips and stride distance.

**Box / parcel** is 42 × 32 × 34 cm at reference height, with cardboard and tape colours and a shipping label. When equipped, ordinary Walk, Run, backwards/slouch/model walk, strafes, turns, Idle, Talk and Laugh hold it in both hands at their normal speed. Pickup starts with the box on the floor and ends at Carry idle's box position. In Studio, Put down / drop leaves the box on the ground as the actor walks away; return to it before picking it up again. Combat, jumps, gestures, sitting/lying and vehicle performances keep their own arm poses. With your own box, drive its centre from the two wrists; `Animator.frame` accepts `parcelGrounded` to play a clip with the parcel released.

**Head load (basin)** is an enamel basin of produce on a rolled cloth pad, fitted on the crown over the hair and rigid with the head. **Head-load idle** and **Head-load walk** keep the head level with the right hand on the rim; the walk is the recorded Walk at a steadier pace with the left arm swinging. Carrying on the head is common across Africa and elsewhere.

**Mobile phone** is a smartphone on its own joint. In **Phone call** it rests against the left ear and cheek with the palm on its back; in **Texting** it lies in the left palm while the right index finger taps the screen. It appears only in those two clips.

**Broom** appears only in **Sweep**: both fists hold the handle with the thumbs up it and the bristles on the floor.

**Dumbbells (pair)**, **Kettlebell** and **Barbell** are gym weights on their own joints, and **Gym weights (all)** brings all three. They appear only in the Fitness lifts that use them (see [Fitness](#fitness)), held in the fists.

**Bags:** a straw tote, structured handbag or leather briefcase is carried in the left hand, bound to the hand bone with the fingers closed round the handle in every clip. A canvas backpack and the parachute rig are worn. Each bag has its own colours.

Interaction hands use chest-space IK; the pickup reach uses floor-space targets that follow the body while it squats. Actions ease in from and back to the relaxed pose, except pickup, which ends holding the object, and put-down, which starts there. Timings are references for game events; the game supplies doors, buttons and other objects.

## Everyday and emotes

**Take a picture** uses the camera worn on its neck strap (accessory *Camera on a neck strap*, as on the Photographer): both hands take it from the chest and lift it to the right eye, the left eye closes, the shutter fires twice, and the camera goes back on the chest. The camera has its own joint, so it moves with the hands, and the strap stretches with it. Without the camera the hands mime it.

**Talk with gestures**, **Phone call**, **Texting**, **Look around** and **Sweep** are loops for background characters. In **Phone call** the character talks in two bursts, with the mouth moving and the free hand gesturing, and listens in between. **Lean on wall** folds the arms, rests one foot on the wall and expects a wall about 20 cm behind the heels.

**Clap**, **Dance (groove)** (a step-touch at 120 bpm) and **Dance (party bounce)** (alternating raised hands) loop. **Point** and **Thumbs up** raise the hand and hold; **Bow** goes down and back up. Wave keeps the head and eyes facing forward. Cheer raises the fists to head height once every 0.8 seconds, with a soft bounce in the knees. Laugh loops every 4.8 seconds in two bouts that fade into a breath, with matching facial timing; **Laugh hard** is motion-captured, a bigger laugh that leans back and doubles over.

**Write on the board** holds the right hand up at the board, gripping a marker, with the body leaning in a little; **Point at the board** raises the right arm and points with the index finger, then holds. On their own the hand rests in front of the character; [Ara Educate](educate.md) moves it with the writing as it appears (turning the chest and head to follow), aims the point at what's shown, and puts a marker or a stick of chalk in the hand.

## Two people

**Handshake** is played by both characters at once, standing face to face 75 cm apart, each a little to the other's right so the right hands meet; they reach in, shake three times and let go (2.6 seconds). In Studio, **Stage the cast → Handshake** places the two and ends both timelines with the handshake, starting together. Elsewhere, stand the second character 0.75 m in front of the first and 0.1 m to their right, turned to face them (at 1.8 m height; scale with the characters), and start both clips together. The hands meet for characters of similar height.

## Swimming

The water surface is the floor plane: swimmers float with the body below it and only the head and shoulders above. The builder shows see-through water while a swimming clip plays, and weapons are hidden.

- **Tread water** stays in place. **Swim forward (front crawl)**, **Swim breaststroke** and **Swim backstroke** carry their speed in `travel`: 1.1, 0.75 and 0.9 m/s (backstroke travels head first).
- **Dive into water** (2 s) crouches on the bank, springs out head first, glides underwater and surfaces, about 3.5 m forward.
- **Climb out of water** (2.4 s) starts treading water facing the bank: hands on the edge, press up, knee on and stand, about 0.9 m forward onto a bank at water level.

The dive and climb-out move around an even `travel`, so they line up with root motion and stay close to place without it.

## Climbing

Hands and feet are solved onto fixed holds, so nothing slides while the body moves. Each clip is built against a standard prop (metres at 1.8 m height, from the character's starting position, facing forward). The clips play the same with or without it: **Props** next to Root motion shows or hides it in the builder, and the export panel includes it as a separate static file (GLB, FBX or OBJ) sized to the character, with the same origin. Use it as is, or put your own ladder or wall at the same spot:

| Clip | Prop | Movement |
| --- | --- | --- |
| **Climb ladder up / down** | Rungs every 30 cm (the lowest 45 cm up) in a vertical plane 36 cm ahead, 44 cm wide | Up 0.5 m/s, down 0.43 m/s (loops) |
| **Vault over obstacle** | 90 cm high, 35 cm deep, near face 1.1 m ahead | 2.8 m forward in 1.2 s |
| **Ledge hang** | Wall face 26 cm ahead, top edge 2.15 m up | In place (loop) |
| **Climb up ledge** | The same wall | 2.15 m up and 0.62 m forward in 2.8 s, ending standing on top |

On the ladder each hand moves with the opposite foot. The vault plants the left hand on top and lifts both feet over it. The hang keeps the legs straight below the hips. The climb up starts from that hang, walks the feet up the wall, presses over the edge onto straight arms, steps the right foot up and stands. A hanging body rises only as far as it needs for its hands to reach the edge, so the hang fits every arm length. Movement is carried in `travel`: play the clips with root motion, or move the character yourself at that speed, and the hands and feet stay on the prop. Hand-carried bags are put away while climbing.

## Combat

**Fighting stance** is a boxing guard with the left foot forward. Punch combo (a jab, a cross driven off the back foot and a hook), Front kick, Roundhouse kick and Block start and end in it. The roundhouse pivots on the planted front foot. Sword combo (a diagonal cut, a backhand cut and an overhead chop) and Sword thrust (a lunge) start and end in Sword idle. Attacks and reactions are separate clips: time a hit or block on the other character to match.

**Cover** clips hold a rifle and are built against a cover wall 1.1 m high, 58 cm in front of the crouched character:

- **Take cover** (1.2 s) starts from Rifle idle, takes two steps (0.46 m, carried in `travel`, with the feet planted) and crouches with the muzzle up.
- **Cover idle** keeps the head below the top of the wall and glances along it.
- **Cover fire** (2.4 s) rises, brings the rifle down over the wall, fires three shots and ducks back into Cover idle.

The wall is a stage prop like the climbing props: **Props** shows or hides it, and the export includes it as a separate file placed for Cover idle (Take cover starts 0.46 m further back).

**Rifle hits and deaths** keep the rifle at low ready through the hit. In the deaths the support hand lets go and the rifle is laid flat beside the body, clear of the floor. The body ends where Death (fall forward / backward) ends, so Get up follows.

**Gunshot reactions** are unarmed and the bullet lands 0.05 s in:

| Clip | Length | Reaction |
|---|---|---|
| Shot in the head | 1.5 s | The head snaps back and the body drops, falling backward. |
| Shot in the chest | 2.6 s | A hand goes to the chest, a step back, then the fall backward. |
| Shot in the back | 1.9 s | The back arches, a stumble forward and a fall face down. |
| Shot in the stomach | 2.8 s | Doubled over with both hands on the wound, down to the knees, then forward. |
| Shot in the leg | 1.8 s | Down on the left knee, a hand on the thigh, the other forearm on the raised knee; stays down. |
| Shot in the arm | 1.4 s | The left hand clamps the right upper arm; stays standing. |

The deaths end where Death (fall backward) (head, chest) or Death (fall forward) (back, stomach) end, so Get up follows. The preview adds blood: a wound on the body, a spray along the bullet's path that lands as drops on the floor and, after the deaths, a pool spreading under the body. **Blood** in the animation bar turns it off. Blood is a preview effect and is not exported; each clip lists its wounds (time, bone and bullet direction) as `Clip.wounds` for engines that add their own.

## Sports

The football clips kick with the right foot while the left stays planted:

| Clip | Length | Move |
|---|---|---|
| Shoot (football) | 0.95 s | A long stride on to the left foot, the knee cocks back and the laces meet the ball at 0.3 s, following through high. |
| Pass (straight) | 0.7 s | A short backswing and a firm swing straight through the ball, which leaves at 0.22 s. |
| Side pass left / forward / right (inside foot) | 0.75 s | The thigh turns out so the toes point outward and the inside of the foot meets the ball at 0.24 s. To the left the leg swings across the body; forward it swings straight through; to the right the body opens on the planted left foot. |
| Receive ball (inside foot) | 0.7 s | The thigh turns out and the inside of the foot meets a pass at 0.2 s, then gives with it to kill its pace. |
| Chest control | 0.9 s | Lean back with the arms wide and clear, cushion the ball on the chest at 0.25 s and let it drop to the feet. |
| Header | 0.8 s | Lean back watching the ball, then snap the neck and upper body through it; forehead contact at 0.3 s. |
| Jumping header | 1.1 s | Crouch, spring up with the arms driving, arch at the top and snap forward through the ball at 0.48 s. |
| Defensive wall (stance / jump) | 1.4 s loop / 0.85 s | Feet together and one hand over the other in front of the body; the jump keeps the hands covering. |
| Standing tackle | 0.85 s | Down on to the bent left leg, poking the right toe out low to the ball at 0.28 s, then back up. |
| Slide tackle | 1.25 s | Down on to the left hip with the right leg sweeping straight and low, then back up; 2.6 m carried in `travel`. |
| Goalkeeper ready | 0.9 s loop | Knees bent, weight forward and hands ready, with a small bounce. |
| Goalkeeper catch | 0.9 s | Open hands meet the ball in front of the chest and gather it in, one either side of it. |
| Goalkeeper punch | 0.9 s | A spring upward, both fists together meeting a high ball at 0.26 s and driving it up and away. |
| Goalkeeper dive left/right | 1.7 s | A spring sideways with both hands reaching past the head, palms toward the ball; land on the side and get back up. 1.1 m carried in `travel`. |
| Goalkeeper low dive left/right | 1.7 s | The same dive flat along the ground for shots at the foot of the post. |
| Pick up ball | 1.5 s | Squat, take the ball from the floor with a hand either side of it and stand holding it at the chest. |
| Bounce ball | 0.7 s loop | The right hand pushes the ball down and meets it again as it comes back up. |
| Side throw (right / left hand) | 1.1 s | Step on to the front foot and sling the ball round from behind at shoulder height; it leaves the hand at 0.5 s. |
| Two-hand throw forward | 1.3 s | The ball goes back over the head with the back arched, then both arms whip it forward; it leaves the hands at 0.62 s. |
| Throw-in (overhead) | 1.5 s | Both hands take the ball back behind the head with the back arched and knees bent, then whip it over the head with a short step and the back toe dragging; it leaves the hands above the forehead at 0.8 s. |
| Low throw (right / left hand) | 1.4 s | A long step and a low underarm swing that bowls the ball along the ground; it leaves the hand at 0.72 s. |
| Siu celebration | 2.4 s | Ara's original keyframed Jump with a half turn in the air, landing feet wide with both arms flung down and out and a long, rounded shout. It ends facing the other way. |

**Left-footed**, next to Props in the builder, plays every sports clip mirrored, so kicks use the left foot and throws the other hand; the export uses it too, and `Animator.frame` and `bake` take `mirror: true` for the same.

A **football** stage prop comes with the kicks, the receive, the chest control, the headers, the tackles, the catch, the punch, the dives and the ball handling clips. It waits at the foot until the kick's contact and then flies; the keeper's ball arrives from in front, meets the hands and is held or pushed wide. **Props** shows or hides it in the builder; the export includes it as a separate file at its starting spot. `footballAt(clipId, time)` in `src/core/anim/stage.ts` gives its path, so a game can hand over to its own ball at the contact or release time (`KICK_CONTACT` and `THROW_RELEASE` in `src/core/anim/clips/sports.ts`).

## Fitness

Every Fitness clip loops on the spot. The lifts need a gym weight under **Carry**, which shows only in those lifts:

| Clip | Length | Move |
|---|---|---|
| Squat | 2.2 s | Sit back and down to just below parallel with the arms reaching forward, then drive up; the feet stay flat. |
| Lunges (alternating) | 3.2 s | Hands on the hips, step forward and sink until the back knee is about 10 cm off the floor, push back, then the other leg. |
| High knees | 0.7 s | Running on the spot, each knee driven up to hip height with the arms pumping. |
| Push-ups | 1.8 s | A straight body on the toes with the hands planted under the shoulders, lowered until the chest is just off the floor. |
| Plank | 4 s | On the forearms and toes, body straight, breathing. |
| Sit-ups | 2.4 s | On the back with the knees bent and the feet flat, arms crossed on the chest, curling up to the knees. |
| Coach: clap and point | 2.4 s | Four claps in front of the chest, then a point to the class with a nod, the other hand on the hip. |
| Dumbbell curls | 2.4 s | Elbows at the sides, both dumbbells curled up to the shoulders, palms up. Carry: Dumbbells. |
| Kettlebell swing | 1.6 s | Hike the bell back between the legs with a hip hinge, then snap the hips through to float it to chest height. Carry: Kettlebell. |
| Barbell back squat | 2.8 s | The bar across the upper back, hands wide on it, squatting to depth. Carry: Barbell. |
| Deadlift | 3.2 s | Hinge down to the bar on the floor, pull it up the legs to lockout and hold. Carry: Barbell. |

Push-ups, the plank and the lifts place the hands with IK: push-up hands stay planted on the floor, and each weight is laid through the fists, so the clips fit any body. `Clip.weights` names a lift's weight, and the builder's Carry menu plays a lift when you choose one. **Gym weights (all)** carries every weight, so one character can do all the lifts; the **Gym Instructor** and **Powerlifter** presets carry it.

## Weapons

Pick an assault rifle, pistol, sword, combat knife or grenade under *Props*. Weapons are held in the right hand on the `WeaponR` socket (see [Rigging](rigging.md#weapon-socket)), and the viewer switches to the matching idle.

- **Aiming:** firearms are fitted to the aiming pose. The barrel lines up with the chest's forward axis, and the rifle's handguard sits under the support hand. **Pistol aim (one hand)** uses a lower wrist, a relaxed shoulder and a relaxed free arm.
- **Locomotion:** pistol and rifle walk, run, sprint and strafes use recorded locomotion beneath their weapon holds. Sprint retimes the recorded run, including root velocity, to keep the stride distance. Crouch walk has its own low gait.
- **Hands stay on the weapon:** two-bone arm IK places the right hand first, then the left hand onto the rifle's handguard wherever the rifle is. The left hand slides along the handguard if a pose would over-stretch the arm, so the hands stay on the weapon on every body and skeleton.
- **Grips:** fingers curl toward the palm, detected from each hand's joints, so fists and grips close correctly on A- and T-pose binds.
- **Grenade:** `throw_grenade` (2.2 s) releases the grenade at 0.82 seconds; it follows an arc to the ground while the thrower recovers upright.
- **Your own props:** the shooter clips work without a weapon, with your own prop parented to `WeaponR`.

## Vehicles

Choose a riding or driving animation and its vehicle appears, fitted to the rider, in the builder and Studio. **Show vehicle** controls visibility. Fourteen models cover eighteen riding, driving and piloting actions:

| Vehicle | Clips | Moving parts |
| --- | --- | --- |
| Bicycle | `ride_bicycle` | Wheels, crank and pedals |
| Classic convertible | `drive_car`, `sit_passenger` | Wheels, hinged doors and steering wheel |
| Modern sports car | `drive_sports_car`, `sit_sports_car_passenger` | Wheels, hinged doors and steering wheel |
| SUV | `drive_suv`, `sit_suv_passenger` | Wheels, hinged doors and steering wheel |
| Pickup | `drive_pickup`, `sit_pickup_passenger` | Wheels, hinged doors and steering wheel |
| Military tank | `drive_tank`, `gun_tank` | Tracks, road wheels, levers, roof hatch and a shielded machine gun |
| Jet | `fly_jet`, `taxi_jet`, `takeoff_jet`, `land_jet`, `bailout_jet` | Hinged canopy, cockpit controls, retractable gear and exhaust glow |
| Motorcycle | `ride_motorcycle` | Wheels and handlebars |
| Horse | `ride_horse` | Diagonal trot, tail, reins and stirrups |
| Canoe | `paddle_canoe` | Single-bladed paddle |
| Kayak | `paddle_kayak` | Double-bladed paddle with side changes |
| Rowing boat | `row_boat` | Two oars in the rowlocks |
| Motorboat | `drive_boat` | Helm wheel, outboard propeller and side boarding gate |
| Helicopter | `fly_helicopter`, `bailout_helicopter` | Cyclic/collective, four doors, main/tail rotors and skids |

Body/coat, trim/mane and seats/tack colours, paint finish and classic/sport variants are saved in `vehicleStyle`. Choosing the sports car, SUV, pickup, tank, jet or helicopter with untouched colours applies its factory appearance; edited colours are kept.

Further models ride like an existing vehicle and use its animations, boarding and fitting:

| Model | Rides like | Animations |
| --- | --- | --- |
| Danfo minibus, van, city bus | SUV | `drive_suv` and the SUV actions |
| Box truck | Pickup truck | `drive_pickup` and the pickup actions |
| Keke tricycle, quad bike, scooter | Motorcycle | `ride_motorcycle` and the motorcycle actions |
| Go-kart, saloon, muscle car | Modern sports car | `drive_sports_car` and the sports car actions |

Pick one under **Travel with** in Quick build, or under **Model** in Detailed; it is saved as `vehicleStyle.body` and used whenever its base vehicle appears. The animation list names these models beside their base vehicle, and searching for one (for example "danfo") finds its actions. **Design** paints stripes, a race car with its number on each door (`vehicleStyle.livery` and `vehicleStyle.number`), police colours with roof beacons, a taxi with checks and a roof sign, or an ambulance with a red band, red crosses and beacons. Every design suits the sports car, SUV, pickup, saloon and muscle car; the go-kart takes the race number. Fitting measures the rider's hips, palms, knees, feet and headroom and builds the vehicle around them; limbs are never stretched. Car and boat fittings raise the rider onto the cabin or deck floor. The clips also work without a vehicle.

Exports include a **separate vehicle prop** when a ride is selected; turn it off in the export panel if you only need the rider. GLB and FBX contain the animated controls, wheels, doors and tack as rigid joints; OBJ is static. Static and rigged-only exports use the currently previewed vehicle action to choose and fit the prop. Place the rider and vehicle at the **same origin and transform** and play their matching clips together. To use your own game vehicle, uncheck Show vehicle and use the rider animations with your seat transform.

### Boarding and alighting

Search **Board** or **Alight**. Every vehicle has an entry/exit pair (1.6–2.2 seconds); the convertible, sports car, SUV and pickup have separate driver and passenger pairs. Entry starts upright beside the vehicle, moves over the saddle or gunwale, through a hinged car door or the motorboat's gate, and ends in the fitted riding pose. Exit reverses it and finishes upright.

- **Jet** (2.8 s): from the pilot's right, where the canopy opens.
- **Tank** (4.2 s): up the tread steps onto the hull and down through the roof hatch, which closes over the driver.

Use **Board SUV → Drive SUV → Alight from SUV**, for example. Give entries and exits their full clip length with movement off. Limbs keep their lengths on all three rigs and both bind poses. Human clips and matching prop animations export together; each fitted vehicle/occupant role is one prop file containing its riding and door animations.

### Armed riders

Equip a pistol, rifle, sword or knife and choose a riding or driving action. Mounted wielding keeps the seat, legs and left control hand; car windows lower and both horse reins stay in the left hand. Canoe, kayak and rowing strokes pause while armed. Boarding and alighting hide the weapon. The tank driver, swimmers and aerial actions keep weapons hidden. Builder and game exports use the default wield pose; Studio adds per-action aim and fire (see [Armed riding](studio.md#armed-riding)), and code can pass `weaponPose`, `weaponYaw` and `weaponPitch` to `Animator.frame`/`bake`.

### Aircraft

**Helicopter:** **Fly helicopter** seats the pilot at the controls; the cabin has four doors for a pilot and three passengers in Studio.

**Jet:** the jet clips carry their own motion in the builder and exports. **Taxi jet on runway** rolls along on its wheels; **Take off jet** (6 s) accelerates, rotates and climbs to a demonstration height while the gear folds; **Pilot jet** flies with gentle banking; **Land jet** (6 s) descends with the gear down, flares and rolls to a stop. In Studio the jet follows the film's route and Flight height instead.

**Bail-outs:** **Bail out of jet with parachute** and **Jump from helicopter with parachute** (2.6 s) take the occupant out through the open right-hand side, clear of the airframe, and turn them belly-down into the pose that **Skydive** continues. Equip the parachute rig. In the builder the aircraft holds a safe height while the occupant leaves it.

Game engines supply aircraft movement and altitude; the exports carry the pilot pose, controls, doors, rotors and gear.

### Tank

The driver sits enclosed under the closed roof hatch with hands on the levers, and the tracks run. **Fire tank machine gun** stands the driver in the open hatch with both hands on the spade grips of a roof-mounted machine gun. Only the head and shoulders show above the gun shield; the gun traverses slowly and fires in short bursts with a muzzle flash.

### Stunt rolls and crashes

Each mechanical vehicle has `tumble_MODEL` (3 s): a controlled 360° roll with the rider attached, returning to the upright riding pose. Keep movement off and leave extra clearance.

Road vehicles (convertible, sports car, SUV, pickup, motorcycle, bicycle) have two crash escapes. In both, the driver's door opens and the empty vehicle slides on, rolls over away from the driver and comes to rest upside down; its motion is exported on the prop joints.

- **Crash and roll out** (`crash_MODEL`, 3.6 s): the driver dives out to the left, shoulder-rolls and stands about 3 m away, facing the original heading.
- **Crash and fall down** (`crash_fall_MODEL`, 3.4 s): the driver is thrown out, lands hard and tumbles onto their back, ending in the starting pose of **Get up (from back)**.

## Parachuting

The **Aerial** category has `skydive`, `parachute_deploy`, `parachute_glide` and `parachute_land`. Equip `carry:parachute` for the pack, a harness fitted over the clothes with straps over both shoulders, a striped canopy and suspension lines. Deployment takes 2.4 seconds; landing takes three seconds and ends in the upright idle pose. Only the canopy and line joints scale; the skeleton keeps its dimensions. Game engines supply altitude and physics; Studio supplies an editable descent.

## Dodge and roll

**Forward roll** (`roll_forward`, 1.3 s) crouches, tucks and rolls over the back to standing. **Side dodge left/right** (`dodge_left`, `dodge_right`, 0.9 s) push off and land low on the near leg with the guard up. All three carry root motion in `travel`, so engines can play them in place or moving.

## How clips work

- **Keyframed clips** are defined once (`src/core/anim/clips/`, one file per set). Each bone is posed in its own frame (X = flex forward, Y = twist, Z = side), on an "animation rest" with relaxed arms and nearly straight elbows.
- **Hand targets** are given relative to the chest (most clips), to the floor (`HandTarget.space: 'floor'`, for hands on something fixed, like handlebars, a broom or a ladder rung) or to the pelvis (`HandTarget.space: 'hips'`, for a hand on the hip or in a pocket, which stays there as the hips tilt and sway). `HandTarget.tip` targets the index fingertip instead of the wrist, using the rig's own finger length. `Sample.feet` places the ankles on floor-space holds the same way, and `Sample.ikWeight` eases a hand onto or off its hold. `Root.yaw`, `pitch` and `roll` turn the whole body (a dive rolls it on to its side). `Sample.plant` keeps a foot where it stood in the clip's first frame on each body, so turning hips and twisting stances (punches, kicks, sword cuts) don't slide it.
- **One evaluator:** `src/core/anim/evaluate.ts` drives the viewer and both exporters, so one clip works on every skeleton type and on A- or T-pose binds, and the preview matches the export exactly.

GLB has one glTF animation per clip (30 fps, rotation channels plus root translation), and FBX has one AnimationStack (take) per clip. `scripts/blender_anim_check.py` imports the files into Blender and renders key frames of every action.

To add a clip, see [CONTRIBUTING.md](../CONTRIBUTING.md#adding-an-animation).
