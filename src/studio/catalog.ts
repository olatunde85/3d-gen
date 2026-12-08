/** Scene metadata is cheap to search. Geometry is created only for the active scene. */
export type SceneCategory = 'Studios' | 'Workplaces' | 'Homes' | 'Leisure' | 'City' | 'Outdoors' | 'Travel';
export type SceneFamily = 'studio' | 'office' | 'bedroom' | 'lounge' | 'kitchen' | 'beach' | 'pool' | 'garden' | 'street' | 'transit' | 'warehouse' | 'restaurant' | 'landscape' | 'yacht' | 'civic' | 'bathroom' | 'venue' | 'road';
export type Mood = 'day' | 'sunset' | 'night';
const entries = [
  ['portrait', 'The portrait', 'Studios', 'studio', 'day', 'Soft light, plaster columns and a quiet introduction.'],
  ['runway', 'After hours', 'Studios', 'studio', 'night', 'An illuminated runway for a memorable entrance.'],
  ['black-box', 'Black box', 'Studios', 'studio', 'night', 'A dark theatrical stage with warm practical lights.'],
  ['cyclorama', 'White cyclorama', 'Studios', 'studio', 'day', 'A clean white stage for products and performances.'],
  ['art-gallery', 'Art gallery', 'Studios', 'studio', 'day', 'Sculptures, framed works and exhibition lighting.'],
  ['photo-loft', 'Photo loft', 'Studios', 'studio', 'sunset', 'A loft studio with softboxes and a paper backdrop.'],
  ['office', 'Executive office', 'Workplaces', 'office', 'day', 'A walnut desk, city windows and a private meeting.'],
  ['open-office', 'Open-plan office', 'Workplaces', 'office', 'day', 'Workstations, screens and an everyday working scene.'],
  ['boardroom', 'Boardroom', 'Workplaces', 'office', 'night', 'A long conference table and an evening decision.'],
  ['newsroom', 'Newsroom', 'Workplaces', 'office', 'night', 'Broadcast screens, a presentation desk and cool studio light.'],
  ['recording-studio', 'Recording studio', 'Workplaces', 'office', 'night', 'Acoustic panels, speakers and a mixing desk.'],
  ['classroom', 'Classroom', 'Workplaces', 'office', 'day', 'A whiteboard, a teacher’s desk and rows of desks facing the front.'],
  ['laboratory', 'Laboratory', 'Workplaces', 'office', 'day', 'Clean workbenches, glass vessels and task lighting.'],
  ['coworking', 'Co-working lounge', 'Workplaces', 'office', 'sunset', 'Shared desks, plants and an informal conversation.'],
  ['bedroom', 'Morning bedroom', 'Homes', 'bedroom', 'day', 'Linen, bedside lamps and a sunlit window.'],
  ['bedroom-night', 'Bedroom at night', 'Homes', 'bedroom', 'night', 'A quiet room lit by warm bedside lamps.'],
  ['living-room', 'Living room', 'Homes', 'lounge', 'day', 'A sofa, woven rug and a familiar place to talk.'],
  ['kitchen', 'Kitchen', 'Homes', 'kitchen', 'day', 'A tiled backsplash, island and breakfast stools.'],
  ['dining-room', 'Dining room', 'Homes', 'restaurant', 'sunset', 'A set table and pendant lights for a family scene.'],
  ['apartment-loft', 'City loft', 'Homes', 'lounge', 'night', 'Brickwork, large windows and evening city light.'],
  ['home-library', 'Home library', 'Homes', 'lounge', 'sunset', 'Bookshelves, reading chairs and a shaded corner.'],
  ['veranda', 'Veranda', 'Homes', 'garden', 'day', 'Timber decking, wicker chairs and climbing greenery.'],
  ['beach', 'Palm beach', 'Leisure', 'beach', 'day', 'Open sand, a blue horizon and palms in the breeze.'],
  ['sunset-beach', 'Sunset beach', 'Leisure', 'beach', 'sunset', 'A beach at sunset: a driftwood bar with stools and string lights, a fire pit ringed with logs, a lifeguard tower, loungers under umbrellas, a volleyball net, and a boardwalk along the dunes with beach houses behind.'],
  ['resort-pool', 'Resort pool', 'Leisure', 'pool', 'day', 'Turquoise water, sun loungers and striped parasols.'],
  ['infinity-pool', 'Infinity pool', 'Leisure', 'pool', 'sunset', 'An elevated pool deck facing the horizon.'],
  ['hotel-lobby', 'Hotel lobby', 'Leisure', 'lounge', 'day', 'A reception desk, marble details and lounge seating.'],
  ['rooftop-bar', 'Rooftop bar', 'Leisure', 'restaurant', 'night', 'A lit bar, high stools and the city skyline.'],
  ['spa', 'Garden spa', 'Leisure', 'pool', 'day', 'A reflecting pool, timber screens and folded towels.'],
  ['wedding-garden', 'Wedding garden', 'Leisure', 'garden', 'day', 'A floral arch, chairs and a space for a promise.'],
  ['restaurant-terrace', 'Restaurant terrace', 'Leisure', 'restaurant', 'sunset', 'Terrace tables, olive trees and a view beyond.'],
  ['street-cafe', 'Street café', 'City', 'restaurant', 'day', 'A café on a city street: a striped awning over a terrace of bistro tables, the counter seen through the glass, a bakery and a bookshop next door, trees, lamps and parked cars.'],
  ['alley', 'Neon alley', 'City', 'street', 'night', 'Service doors, pipework and coloured practical lights.'],
  ['subway', 'Subway platform', 'City', 'transit', 'night', 'Tiled walls, benches and platform signs.'],
  ['parking-garage', 'Parking garage', 'City', 'warehouse', 'night', 'One level of a concrete car park at night: a drive aisle with arrows and a speed bump, rows of parked cars, columns with yellow-and-black guards, a green pedestrian walkway, the lift lobby and pay machine, a ramp to the next level and the city beyond the open side.'],
  ['diner', 'Roadside diner', 'City', 'restaurant', 'night', 'A roadside diner late at night: a checkerboard floor, tan leather booths under the windows, a sage-green counter with nine stools, the kitchen pass and menu boards, a jukebox, and the car park and the diner\'s sign outside.'],
  ['warehouse', 'Warehouse', 'City', 'warehouse', 'day', 'A steel-framed distribution warehouse: pallet racking, loading docks with a lorry at the open door, a forklift, a two-storey office with a mezzanine, and crate stacks round a clear floor.'],
  ['city-rooftop', 'City rooftop', 'City', 'street', 'sunset', 'The roof of an office tower high over the city at sunset: the stair and lift core, plant, a water tank, a staff terrace and a clear run with a duct to vault.'],
  ['airport-lounge', 'Airport lounge', 'City', 'transit', 'day', 'Departure boards, long windows and waiting seats.'],
  ['train-platform', 'Railway platform', 'City', 'transit', 'day', 'A station canopy, clock and tracks beyond.'],
  ['boutique', 'Fashion boutique', 'City', 'lounge', 'day', 'Clothing rails, display plinths and a shop counter.'],
  ['courtyard', 'Golden hour', 'Outdoors', 'garden', 'sunset', 'Warm stone, arcades and long afternoon shadows.'],
  ['urban-park', 'City park', 'Outdoors', 'garden', 'day', 'Park benches, leafy trees and a walking path.'],
  ['forest-trail', 'Forest trail', 'Outdoors', 'landscape', 'day', 'A path framed by trees and distant woodland.'],
  ['campsite', 'Lakeside campsite', 'Outdoors', 'landscape', 'sunset', 'A canvas tent, logs and a quiet campfire.'],
  ['desert-outpost', 'Desert compound', 'Outdoors', 'landscape', 'sunset', 'A walled adobe compound in the dunes: two open buildings with stairs to their roofs, a gated inner wall, sandbags and palms.'],
  ['mountain-lake', 'Mountain lake', 'Outdoors', 'landscape', 'day', 'A rocky shore, water and mountain silhouettes.'],
  ['sports-court', 'Basketball court', 'Outdoors', 'garden', 'day', 'A basketball court beside a clear walking path, with hoops and room to pass.'],
  ['harbour', 'Harbour', 'Outdoors', 'yacht', 'sunset', 'A working harbour on the sea: a quay with a crane and a moored trawler, a boarding pier for a motorboat, a fish market, harbour stores, the harbour master\'s office, a café on the promenade and a lighthouse out in the bay.'],
  ['hospital-room', 'Hospital room', 'Workplaces', 'civic', 'day', 'A ward bed, patient monitor, privacy curtain and visitor chairs.'],
  ['police-station', 'Police station', 'Workplaces', 'civic', 'day', 'A blue reception counter, duty desks, filing cabinets and a waiting bench.'],
  ['interrogation-room', 'Police interrogation room', 'Workplaces', 'civic', 'night', 'A metal interview table, opposing chairs, observation glass and a recording camera.'],
  ['highway', 'Highway', 'Outdoors', 'road', 'day', 'A divided motorway through open country: three-lane carriageways, a concrete median barrier, an overpass on piers, sign gantries, a noise wall and wind turbines on the hills.'],
  ['military-base', 'Military base', 'Outdoors', 'civic', 'day', 'A walled base with an arched hangar, barracks, an operations block, sandbags and watchtowers, and a long access road for vehicles and jets.'],
  ['prison-cell', 'Prison cell', 'City', 'civic', 'day', 'Steel bunk beds, a barred gate, a fixed desk and a stainless toilet.'],
  ['prison-yard', 'Prison yard', 'Outdoors', 'civic', 'day', 'A secure exercise yard with perimeter fences, guard towers, benches and pull-up bars.'],
  ['public-restroom', 'Public restroom', 'City', 'bathroom', 'day', 'Tiled washbasins, mirrors, urinals and partitioned toilet stalls.'],
  ['private-bathroom', 'Private bathroom / toilet', 'Homes', 'bathroom', 'day', 'A freestanding bath, glazed shower, vanity and a toilet in warm stone.'],
  ['neon-street', 'Neon-lit street', 'City', 'street', 'night', 'A long city street with glowing shop signs, coloured lighting and reflective asphalt.'],
  ['back-alley', 'Alley', 'City', 'street', 'day', 'A cobbled service alley between old brick buildings: back doors under lamps, roller shutters, dumpsters and bins, fire escapes, air-conditioning units, cables and washing lines overhead, a chain-link gate at one end and a lit street at the other.'],
  ['football-stadium', 'Football stadium', 'Leisure', 'venue', 'day', 'A full association-football pitch, goal nets, tiered stands and floodlights.'],
  ['fine-dining', 'Fancy-dining restaurant room', 'Leisure', 'venue', 'night', 'White table linen, candlelight, a wine display and a warm private dining room.'],
  ['night-club', 'Night club', 'Leisure', 'venue', 'night', 'A luminous dance floor, DJ booth, speaker stacks, booths and a neon bar.'],
  ['elevator', 'Elevator', 'City', 'civic', 'day', 'A brushed-metal lift cabin, door panels, floor indicator and handrails.'],
  ['church', 'Church', 'City', 'civic', 'day', 'An open central aisle, timber pews, stained-glass windows and an altar.'],
  ['train-carriage', 'Train carriage', 'Travel', 'transit', 'day', 'Inside a passenger train: facing seats around tables, luggage racks and countryside at the windows.'],
  ['city-bus', 'City bus', 'Travel', 'transit', 'day', 'Inside a city bus: paired seats, grab poles and straps, a standing area by the doors.'],
  ['private-jet', 'Private jet', 'Travel', 'transit', 'sunset', 'Inside a private jet: cream leather club seats, walnut tables and a divan above the clouds.'],
  ['airliner-cabin', 'Airliner cabin', 'Travel', 'transit', 'day', 'Inside a passenger plane: rows of three-and-three seats, overhead bins and a galley by the door.'],
  ['gym', 'Gym', 'Leisure', 'venue', 'day', 'A fitness club\'s training hall: rubber floors, a mirror wall with a dumbbell rack, power racks and a lifting platform, cable towers, treadmills, bikes and rowers by tall windows, kettlebells, a sled lane, a punch bag and an open floor with mats.'],
  ['bank', 'Bank', 'City', 'venue', 'day', 'A columned city bank on a plaza: a grand banking hall with teller windows, a round-door vault, a security room, a boardroom, a roof helipad and a yard with armoured vans.'],
  ['freight-depot', 'Freight depot', 'City', 'warehouse', 'day', 'A walled cargo yard: shipping containers, crate stacks, a gated inner fence, warehouses and a gantry crane beyond.'],
  ['market-street', 'Market street', 'City', 'street', 'day', 'A walled market square: striped produce stalls, two open market buildings with roof stairs, and shophouses with balconies all round.'],
  ['city-block', 'City block', 'City', 'street', 'day', 'A walled city lot: two brick buildings with stairs to an upper floor, loading bays and dumpsters, towers and a street of parked cars beyond.'],
  ['mansion', 'Mansion', 'Homes', 'venue', 'day', 'A walled estate: a grand hall with a wide double stair, indoor and outdoor pools, balconies, a roof terrace, lawns and gates.'],
] as const;
/** Studio's own sets. */
export type BuiltInSetId = typeof entries[number][0];
/** A set: one of Studio's own, or one imported from a set file, named <author>/<set> like a pack's items (see set-files.ts). */
export type SetId = BuiltInSetId | `${string}/${string}`;
/** Direction notes describe actual floor plans, not collision or interaction simulation. */
const staging:Partial<Record<BuiltInSetId,string>>={
 'hospital-room':'Open foreground at x=-2..2,z=-.5..3. Bed at x=-3.3,z=-2.7; visitor chairs on the right. No patient lying animation or medical interaction is implied.',
 'police-station':'Reception at z=-3.6, desks to the sides; use the centre/foreground for arrivals and conversations.',
 'interrogation-room':'Interview table centred x=0,z=-2.7. Two registered chairs face each other across it; start sitters near (0,-3.6) or (0,-1.7). Keep walking in the foreground.',
 'highway':'Two 15 m carriageways along Z, 600 m long. The main one is centred on x=0: lanes centred x=-4.5, 0, 4.5 (lines at x=±2), the hard shoulder x=7.5..9 (walkable x=7.6..8.5) and the guardrail at x=9. A concrete median barrier at x=-10. The opposite carriageway is centred on x=-20, its shoulder out to the guardrail at x=-29. The overpass crosses at z=-55 (deck underside 4.7 m) on piers at x=-34, -10 and 14. Sign gantries at z=-28 and z=70, legs at x=-31 and 11. A broken-down van on the far shoulder at x=-28.2, z=117..124. East of the road a noise wall at x=16 (z=-40..240). Stage walking on the shoulders; no traffic is spawned.',
 'street-cafe':'The café front is at z=-6, facing +Z, its terrace z=-6..-1 under the awning. Two tables for two at x=-3.4 and x=3.4, z=-2.3: chairs (real seats) at z=-3.05 facing +Z and z=-1.45 facing -Z. Small tables against the window at z=-5.2. Glass screens close the terrace at x=±6.9. The pavement z=-1..3.5 is clear for walking, with trees at x=±9.5 and a lamp at x=0 by the kerb (z=3..3.5). The street is z=4..14, with parked cars at z=5.6 and 12.4.',
 'warehouse':'Indoors, walls at x=±15, z=-18 and z=12. The marked clear floor is x=-6..6, z=-8..8, with crate stacks at (2.7,3.6), (-3.9,4.2), (-3.8,-6.6) and (3.9,-6.4) for cover. Pallet racking runs z=-13..6.6 at x=-12..-8.3 and z=-13..1 at x=8.3..12.2. Loading docks in the north wall (z=-18) at x=-9, 0 (open, a lorry backed up) and 9. The office is x=5.5..14.6, z=6..11.6, its stair at x=4.8. The forklift is at (-4.6,-11.6).',
 'city-rooftop':'A flat office-tower roof at y=0, x=-21.6..21.6, z=-17.6..47.6 inside a 1.1 m parapet; beyond it is a 70 m drop, so keep everyone inside. The clear run is x=-3..3 from z=-1 to z=46 on pavers, crossed once at z=18.6..19.4 (x=-5.5..7.7) by a duct 0.85 m high to vault. The roof door (stair core) is at x=-9.5, z=-7, facing +Z; plant units at z=-12.5. The staff terrace is x=-20.5..-9.5, z=-2.5..8.5 with benches and tables. Water tank x=-18..-14, z=13..17; solar rows x=-20.5..-14.7, z=21..45; cooling tower x=15..20, z=3.5..8.5; skylights x=5.7..9.3 at z=24..30 and 33..39.',
 'military-base':'A walled compound x=-22..22,z=-26..22; +Z is the front, with a low wall at z=22. The access road runs on from the front wall, x=-4.5..4.5 from z=22 out to z=440: clear for vehicles, tanks, helicopters and jet takeoffs. Inside, an inner wall at z=-5 has an open gate at x=-1.45..1.45; the lane x=-3..3 along Z is clear. Arched hangar (8×8) at (-13,7) and barracks (7×8) at (10,6); operations block (6×6) at (10,-18); sandbag bunker (4×4) at (-7,-17); a training platform at (-5,7) with a step at (-7,7); cover walls at (-5,0) (2.8 m) and (8,-10) (3 m); crates at (-18,-11) and (3,11). Watchtowers stand outside the corners, fuel tanks to the west, tents to the east.',
 'prison-cell':'Bunks at left, desk at right, barred entrance at the back. Keep the centre x=-2..2,z=-.5..3 open. Bunks are dressing, not supported lying poses.',
 'prison-yard':'Open central yard and long access path; exercise equipment and benches stand to the sides. Perimeter walls/fences are scenery, not collision boundaries.',
 'public-restroom':'Stalls on back left, washbasins on back right. Keep the centre and foreground clear. Toilets and taps are static scenery; no toileting animation is supplied.',
 'private-bathroom':'Bath and shower are behind the foreground stage. Mirror surfaces are decorative, not live reflections. No bathing/toileting simulation.',
 'neon-street':'Drive along Z near x=0; stage pedestrians near pavement x=±8.4, clear of signs at x=±7 and lamps at x=±9.5. Neon lighting is deterministic; no traffic is spawned.',
 'sunset-beach':'The sea is -Z beyond the waterline at z=-3.5; firm wet sand z=-3.5..-1 is the walk along the water (x=-40..40). Open sand x=-6..6, z=-1..13 is clear for the cast. Driftwood bar at (-13,8) with stools along its front (z≈6); fire pit at (-6,12) with three log seats; lifeguard tower at (11,3); loungers and umbrellas at (6.5,4.5), (9.2,9), (15.5,6.5), (18.4,10.5); volleyball net at x=26 (z=0.5..9.5). A raised boardwalk runs along z=14.2..16.6 with steps down at x=-3 and x=4; dunes, palms and beach houses behind it. The low sun sets over the sea, a little towards -X.',
 'back-alley':'Main passage x=-2..2 runs along Z (z=-40..40) between brick walls at x=±4. Keep cast and travel inside that corridor; there is no obstacle avoidance. Dumpsters at (-3.1,3), (3.1,-9), (-3.1,24); bins at x=±3.55 (z=5.6,6.4 east; -11,-11.7 west); crates at (3.5,18.6), pallets at (-3.7,-14). Back doors at (-4,-6), (4,1), (4,20), (-4,-26); roller shutters at (-4,15), (4,-18). Fire escapes climb the walls at (4,-2) and (-4,9) from 3.6 m up. A chain-link gate closes the north end (z=-42); the south end (z=42) opens onto a street. Walls between the camera and the cast are cut away.',
 'football-stadium':'Association football/soccer, not American football. A 68×105m pitch, centred at origin, has goals at z=±52.5. The central pitch is open; no ball, players or crowd are spawned.',
 'fine-dining':'Tables and registered dining seats at x=±3.4,z=-2.4. Use the central aisle/foreground for arrivals. Decorative candlelight does not animate.',
 'night-club':'Dance floor centred at origin; DJ booth behind at z=-4.5, bar and seating to the sides. Lighting is static; add music and dance clips explicitly.',
 'elevator':'Cabin interior x=-2.5..2.5,z=-2.4..2.4. Stage cast near origin and use medium/close shots. Doors, floor indicator and buttons are static; no elevator travel/door animation.',
 'train-carriage':'Carriage interior x=-1.45..1.45,z=-9..9; the train’s front is +Z. Facing bays of four seats around tables at z≈-7.1,-4.6,-2.1 and 5.2 (seats at x=±.58,±1.08). The vestibule z=0..3 is open, with doors on both sides at z=1.5; stand there or in the aisle x=-0.3..0.3. Use sitting actions to take the seats. The train does not move; the window views are painted.',
 'city-bus':'Bus interior x=-1.25..1.25,z=-5.5..5.5; the front is +Z, with the driver’s seat at (-.72,4.75). Paired seats at the back (z=-1.3..-3.7) and a rear bench at z=-4.8; open standing area z=-.6..3 by the middle door, with grab poles. Use the aisle x=-0.3..0.3 and the standing area for walking. The bus does not move.',
 'private-jet':'Jet cabin x=-1.3..1.3,z=-5..5; the front is +Z. Club seats in facing pairs at x=±.78 (z=-1.55 facing forward, z=.15 facing back) around tables at z=-.7; a divan on the right at z=-3.3 and a single seat on the left at z=-3.6. Open entry area z=1..4.5 with the door on the left. Cabin height is 2 m: keep jumps and lifts out. The jet does not move; clouds are painted.',
 'airliner-cabin':'Cabin x=-1.8..1.8,z=-8..8; the front is +Z. Nine rows of three-and-three seats from z=-7.1 to -.4 (seats at x=±.5,±.98,±1.46), aisle x=-0.25..0.25. Open galley area z=0..7 with exit doors on both sides at z=2.6: stage standing scenes there and use sitting actions for passengers. The plane does not move; the sky is painted.',
 'diner':'Diner x=-8..8,z=-5.6..5.6 (walls), 3.2 m high; the front windows are at z=5.6. The counter runs along z=-3.8 (x=-4.6..4), nine stools in front of it at z=-3, x=-4.15..3.45 every .95 (seats face the counter, -Z); behind it the back counter, coffee machines and the kitchen pass on the back wall. Three booths under the west windows, tables at x=-6.98, z=-2.6,-.2,2.2; seats at x=-7.4 and -6.6, z=table-.78 (facing +Z) and table+.78 (facing -Z). Tables for two at (.6,2.6) and (3.4,2.6), chairs at z=1.92 (facing +Z) and 3.28 (facing -Z). Open floor x=-4.6..6.4, z=-2.4..1.6 for walking and talking. Jukebox at (7.6,-1), gumball machine (7.65,.4), the door in the east wall at z=3.4. Walls and the ceiling between the camera and the cast are cut away.',
 'parking-garage':'Car park level x=-24..24, z=-9..12, 2.7 m to the slab. The drive aisle runs along X at z=-3.2..2.25 (a car can drive x=-18..18 at z≈-.5; speed bump at x=9); a green pedestrian walkway along z=2.3..3. Parked cars fill most bays: north row z=-8.4..-3.2, south row z=3.2..8.4; empty bays north at x=-14.3,-3.9,-1.3,9.1 and south at x=-14.3,-6.5,6.5. Columns at the aisle edges (z=±3.45) at x=-20.8,-13,-5.2,2.6,10.4,18.2. The open north side (z=-9) has a 1.1 m parapet with the city at night beyond. Lift and stair lobby at x=-23.8..-19.6, z=8.6..11.8 with the pay machine at (-19,9.2); the ramp up at x=19.6..23.8, z=3.4..12. Walls and the slab between the camera and the cast are cut away.',
 'gym':'Gym hall x=-9..9,z=-5.6..8 (walls), 4.4 m high. The open training floor x=-2.2..2.2,z=-1.3..3.3 (exercise mats at x=-1.2,0,1.2, z=-.8..1) is for Fitness clips; floor exercises (push_up, plank, sit_up) go on a mat. Mirror wall and dumbbell rack at z=-5 (x=-2.5..2.5); plyo boxes at (3.9,-4.8); cable towers at (±7.2,-5.15). West: squat rack at (-4.4,-3.4) with a bench in front at (-4.4,-.6), a second rack at (-7.4,-2.6), lat pulldown at (-8.4,-.2) (seat), kettlebell shelf at x=-8.65 (z=.8..3.4), lifting platform at (-3.4,1.6) for a deadlift, turf lane with a sled at x=-8.7..-6.9,z=2.9..7.5. East: treadmills along x=4.9 at z=-3.4,-1,1.4 (scenery: run on one with a looping run and movement off), bikes at x=7.5 (z=-3.6,-2.2,-.8), rowers at x=7.3 (z=2.4,4), a second bench at (3.2,3.6), punch bag at (6.2,5.8). Front wall z=8: a bench with four seats at x=-3.2..-.4, water cooler (2.4,7.6), glass doors x=3..6.4, towel shelf (7.6,7.7). Equip Dumbbells, Kettlebell or Barbell under Carry for the lifts. Walls and the ceiling between the camera and the cast are cut away.',
 'bank':'A city block, 60×66 m; +Z is the street. Street z=10..20 with parked cars, shopfronts across it (z=26), zebra crossing at x=-6..-2. Plaza z=-5..10: steps and four columns before the bank front at z=-5 (x=-27..-4, doors shut), flagpoles at (-20/-16/-12,3), benches, ATMs at (-9.1/-7.9,-4.8) on the top step (y=0.45). Service lane x=-3.5..3.5 runs north to the alley gate (z=-40); the bank\'s side entrance (glass doors) is on its east wall at (-4,-13). Bank ground floor: banking hall x=-27..-4,z=-19..-5, 8.4 m high under a skylight, columns, teller counter along z=-16.6 (x=-24.2..-11.4, open at both ends, tellers behind at z=-17.4), queue ropes at z=-11.4..-12.8, waiting sofas at x=-25.4, bankers\' desks at x=-6.4 (z=-16,-9.8), rates screen on the east wall above them. Behind (doors in the z=-19 wall at x=-21,-10,-6): vault x=-25.5..-16.5,z=-34.5..-26 with its round door open at x=-21 (deposit boxes, cash trolleys, gold on a table at (-21,-30.3)); security room x=-15..-9,z=-26..-19 (camera wall, console at (-12,-24.6)); staff office x=-9..-4; stair hall x=-15..-4,z=-36..-26. Upper floor y=4.2: boardroom x=-27..-15,z=-36..-26 (table at (-21,-31)), director\'s office z=-26..-19 (desk at (-21,-21.4)), open office x=-15..-4. Roof y=8.4: helipad at (-20.5,-27.5). Yard x=3..30,z=-40..-5 behind a palisade fence: guard booth (5.6,-8.6), armoured vans at x=9.6 (z=-17,-24.5), staff parking (19..25,-14), loading dock building x=15..30,z=-36..-22 (one roller door open at z=-27.5, door on its south side at x=22). Walls and ceilings between the camera and the cast are cut away.',
 'desert-outpost':'A walled adobe compound x=-24..24,z=-28..24; +Z is the front. Inner wall at z=-5 with an open gate at x=-1.45..1.45; the lane x=-3..3 along Z is clear. Two open buildings with doorways facing +Z: west x=-16.5..-9.5,z=3..11 (doorway x=-14.15..-11.85) and east x=7..13,z=2..10 (doorway x=8.85..11.15), each with a stair inside rising toward the back to a roof deck at y=2.2. Operations hut (5×6) at (10,-18); storehouse (4×4) at (-7,-17); low cover walls at (-5,0) and (8,-10); courtyard wall pieces at (-9,-11) and (4,-18); crates at (-18,-11) and (3,11). Dunes, palms and mud houses lie beyond the walls.',
 'freight-depot':'A walled cargo yard x=-15..15,z=-18..16; +Z is the front. A fence at z=-6 with an open gate at x=-1.45..1.45; the lane x=-3..3 along Z is clear. Shipping containers: (-5,5) 3.4×7, (5,6) 4×6, (6,-11.5) 4×3 (2.4–2.7 m tall). Crate stacks at (-11.7,3), (-5,-1.5), (-6,-11) and (-7.45,4); three crate steps up at x=-12,z=5..8; a crash rail at (0,8). Warehouses, container stacks and a gantry crane stand beyond the walls.',
 'market-street':'A walled market square x=-23..23,z=-30..24; +Z is the front. Inner wall at z=-5 with an open gate at x=-1.45..1.45; the lane x=-3..3 along Z is clear. Two open market buildings with doorways facing +Z: west x=-16.5..-9.5,z=3..11 (doorway x=-14.15..-11.85) and east x=7..13,z=2..10 (doorway x=8.85..11.15), each with a stair inside to a roof deck at the back (y=2.2–2.6). Produce stalls at (-8,12), (5,12) and (-3,-14); a produce barrow at (-5,0); a kiosk (5×6) at (10,-18). Shophouses with awnings line the land beyond the walls.',
 'city-block':'A walled city lot x=-25..25,z=-28..25; +Z is the front, with a street of parked cars beyond the wall (z≈28). Inner wall at z=-5 with an open gate at x=-1.45..1.45; the lane x=-3..3 along Z is clear. Two brick buildings with doorways facing +Z: the west garage x=-17.5..-8.5,z=3..11 (doorway x=-14.15..-11.85) and the east building x=7..13,z=2..10 (doorway x=8.85..11.15); each has a stair inside to an upper floor at y=2.2 along its west side and a roof at y=4.4. Office block (5×6) at (10,-18), annex (4×3) at (-7,17), corner shop (3×3) at (-12,-13); dumpsters and cover at (-5,0), (8,-10) and (-7,-17). Towers stand all round.',
 'harbour':'A working harbour, 60 m wide; the sea is -Z beyond the quay edge at z=-7.5 (land z>-7.5). Boarding pier x=-1.2..1.2,z=-14..-7.5 (a motorboat waits off its east edge, bow to -Z: see the boarding anchor). The harbour road x=-3.5..3.5 runs from the quay to the street (z=42.5) and is clear. Quay z=-7.5..1.5: bollards along z=-6.95, a crane on rails at (12,-4.5) (legs at x=10.4/13.6,z=-5.9/-3.1), lamp posts at z=-5.9, benches facing the water at x=-27/-11 (z=-5.3), a trawler alongside x=10.3..23.3 and a pontoon with small boats x=-24..-8,z=-11.7..-10.1 (gangway at x=-16). Fish market (open sides, columns every 4–5 m) x=-27..-7,z=-0.5..19.5: stall rows at z=5 and 14 (x=-24/-19/-14), aisle z=5.7..13.3, cold room at its south-west corner. Harbour stores (brick warehouse) x=6..20,z=1.5..19.5: roller door open on its west wall at z=11.5, double door to the quay at x=14; racks on the east wall, crates, a forklift at (15.4,11). Harbour master\'s office x=22..29,z=1..8.5: door on its west wall at z=4.75, balcony upstairs over the quay. Containers x=22.5..28.7,z=11..21. Port fence along z=27.5 with the gate on the harbour road open; gatehouse at (5.4,30.1). Promenade z=27.5..42.5: café kiosk at (-16,31.1) and terrace tables x=-20..-7.5,z=35..39, boat-trip booth at (12.5,30.9), parking x=16..25. Street z=42.5..52.5, shopfronts at z=58.5. Walls and roofs between the camera and the cast are cut away.',
 'mansion':'A walled estate, 60×64 m; +Z is the main gates. Cobbled drive x=-3.5..3.5 runs the whole length. Forecourt z=-5..26: fountain at (-14,10) in a hedged lawn with benches, garage and parked cars at x=15..30,z=3..13. Garden wall at z=-5 with an iron gate at x=0. House x=-27..-7,z=-35..-9 (front door at (-7,-22) under a portico, facing the drive): grand hall x=-17..-7,z=-29..-15 with an imperial stair (central flight up west to a 1.8 m landing, two return flights to a 3.6 m gallery) and a grand piano in the nook at (-13.3,-18.6), dining room north, living room south (seating at x=-14.4 facing a fireplace), study x=-27..-17,z=-15..-9, kitchen with island x=-27..-17,z=-22..-15, indoor pool x=-25.5..-21,z=-33..-25.5 under a glass roof. Upper floor y=3.6: master bedroom, family room, guest suite, front balcony (-5.5,-22) and south balcony (-12,-8.3). Roof terrace y=7.2 (stair in the family room). Pool garden x=4..30,z=-38..-5: pool x=9..23,z=-26..-17 with loungers to the north, pergola dining at (14,-10), gazebo (9,-33), pool house (25.4,-34.6). Walls and ceilings between the camera and the cast are cut away.',
 'church':'Altar at z=-5.0; pews flank the central aisle. Stage cast in aisle x=-1.7..1.7,z=-1..4 or use registered pew seats, facing the altar. Stained glass is original decorative art.'
};
const aliases:Partial<Record<BuiltInSetId,string>>={
 'hospital-room':'ward clinic medical', 'police-station':'precinct police headquarters', 'interrogation-room':'interview questioning',
 'highway':'motorway freeway road overpass bridge gantry countryside', 'military-base':'army barracks checkpoint hangar compound airbase', 'desert-outpost':'desert compound fort fortress adobe outpost', 'freight-depot':'depot cargo yard shipping containers docks freight', 'market-street':'market bazaar souk stalls marketplace square', 'city-block':'city lot urban block garage downtown', 'prison-cell':'jail jailhouse', 'prison-yard':'jail exercise',
 'public-restroom':'public toilet washroom wc', 'private-bathroom':'ensuite washroom shower bath', 'neon-street':'neon avenue cyberpunk', 'city-rooftop':'roof roofs tower skyscraper top parkour chase', 'street-cafe':'coffee shop cafe terrace bistro pavement sidewalk', 'warehouse':'storage depot distribution racking forklift loading dock',
 'back-alley':'backstreet service delivery fire escape dumpster brick lane', 'sunset-beach':'seaside shore coast sand bonfire campfire lifeguard boardwalk dusk', 'football-stadium':'soccer pitch field', 'fine-dining':'fine dining luxury restaurant',
 'harbour':'harbor port quay docks dockside pier jetty marina waterfront seaside fishing boats trawler fish market lighthouse crane promenade', 'night-club':'nightclub disco dancefloor', 'diner':'restaurant cafe café coffee shop booth counter stools jukebox late night roadside', 'parking-garage':'car park carpark parking lot multi-storey multistorey underground garage ramp', 'gym':'fitness centre center health club workout weights training exercise crossfit treadmill squat rack boxing', 'elevator':'lift', 'church':'chapel sanctuary worship', 'bank':'bank branch vault teller cash heist safe deposit atm city plaza armoured armored van helipad boardroom office', 'mansion':'villa estate manor stately home house mansion luxury rich pool staircase stairs balcony roof garden gates compound',
 'train-carriage':'inside train railway rail coach commuter interior vehicle', 'city-bus':'inside bus coach public transport interior vehicle',
 'private-jet':'inside jet plane airplane aeroplane aircraft luxury business interior vehicle flight', 'airliner-cabin':'inside plane airplane aeroplane aircraft airline flight passenger economy interior vehicle'
};
export interface SceneDefinition { staging?:string; id: SetId; name: string; category: SceneCategory; family: SceneFamily; mood: Mood; subtitle: string; index: number; tags: string; accent: string; }
const define = (id: SetId, name: string, category: SceneCategory, family: SceneFamily, mood: Mood, subtitle: string, index: number, extra: { staging?: string; aliases?: string } = {}): SceneDefinition => ({
  id, name, category, family, mood, subtitle, index, ...(extra.staging ? { staging: extra.staging } : {}),
  tags: `${id} ${name} ${category} ${family} ${mood} ${subtitle} ${extra.aliases ?? ''}`.toLowerCase(),
  accent: mood === 'night' ? '#51617e' : mood === 'sunset' ? '#c39468' : family === 'pool' || family === 'beach' ? '#67a9b4' : '#a79d88',
});
/** Every set Studio offers: its own, then those imported from set files (see addSets). */
export const SETS: SceneDefinition[] = entries.map(([id, name, category, family, mood, subtitle], index) => define(id, name, category, family, mood, subtitle, index, { staging: staging[id], aliases: aliases[id] }));
export const sceneById = new Map(SETS.map(s => [s.id, s]));
/** Studio's own sets. */
export const BUILT_IN_SETS: readonly SceneDefinition[] = [...SETS];
const setListeners: (() => void)[] = [];
/** Calls `fn` whenever sets are added or removed. */
export function onSetsChange(fn: () => void) { setListeners.push(fn); }
/**
 * Sets imported from set files, replacing any earlier ones: listed after Studio's own (their IDs are <author>/<set>),
 * searchable and in their category, with "yours" among their search words.
 */
export function replaceImportedSets(list: readonly { id: SetId; name: string; category: SceneCategory; family: SceneFamily; mood: Mood; subtitle: string; author: string; staging?: string }[]) {
  // A set removed from this browser stays known by its ID, for films that use it.
  const dropped = SETS.slice(BUILT_IN_SETS.length).map((s) => s.id).filter((id) => !list.some((s) => s.id === id));
  SETS.length = BUILT_IN_SETS.length;
  sceneById.clear();
  for (const s of BUILT_IN_SETS) sceneById.set(s.id, s);
  for (const s of list) { const d = define(s.id, s.name, s.category, s.family, s.mood, s.subtitle, SETS.length, { staging: s.staging, aliases: `yours imported ${s.author}` });SETS.push(d);sceneById.set(d.id, d); }
  for (const [id, d] of missing) if (!sceneById.has(id)) sceneById.set(id, d);
  for (const id of dropped) noteMissingSet(id);
  for (const fn of setListeners) fn();
}
/** An imported set's ID: `<author>/<set>`, in lower case. */
export const SET_ID = /^[a-z0-9][a-z0-9-]{0,39}\/[a-z0-9][a-z0-9-]{0,59}$/;
export const isImportedSet = (id: SetId) => id.includes('/');
const missing = new Map<SetId, SceneDefinition>();
/**
 * Notes a set a film uses that isn't in this browser, known only by its ID: the film keeps it and shows a stand-in
 * stage until its set file is imported. Returns false for an ID that can't be an imported set.
 */
export function noteMissingSet(id: string): boolean {
  if (sceneById.has(id as SetId)) return true;
  if (!SET_ID.test(id)) return false;
  const words = id.split('/')[1].replace(/-/g, ' '), d = define(id as SetId, words[0].toUpperCase() + words.slice(1), 'Studios', 'studio', 'day', 'Not in this browser: import its set file to see it.', -1);
  missing.set(id as SetId, d);sceneById.set(id as SetId, d);
  return true;
}
/** Whether a film's set is one noted missing (see noteMissingSet) and not imported since. */
export const isMissingSet = (id: SetId) => missing.has(id) && !SETS.some((s) => s.id === id);
export const isOutdoorScene=(id:SetId)=>{const s=sceneById.get(id)!;return s.category==='Outdoors'||['beach','pool','garden','landscape','yacht','street'].includes(s.family)||['street-cafe','restaurant-terrace','rooftop-bar','train-platform','football-stadium','highway','mansion','bank','freight-depot','market-street','city-block'].includes(id);};
export const SCENE_CATEGORIES = [...new Set(SETS.map(s => s.category))];
export function searchScenes(query: string, category = '') {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return SETS.filter(s => (!category || s.category === category) && words.every(w => s.tags.includes(w)));
}
