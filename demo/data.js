// All demo content. Juniper Ridge is fictional; every camera, time and observation below is invented.
import { BRAND } from './brand.js';
import { TODAY, dayOffset, longDate, weekday, shortDate, refCode } from './dates.js';

const yesterday = dayOffset(-1);

export const COMMUNITY = { name: 'Juniper Ridge', homes: 84, org: 'Juniper Ridge HOA' };

export const REPORT = {
  date: longDate(TODAY),
  window: `10:00 PM ${weekday(yesterday)} to 6:00 AM today`,
  prepared: '6:10 AM',
  updated: '6:34 AM',
  filtered: 231,
  lede: [
    'A mostly routine night on the community cameras, with one item worth a prompt look: clips shared this morning by two Sorrel Ct residents show a person on foot stopping at the driver’s doors of two parked vehicles at about 3:42 AM.',
    'Three other items are listed below for review when you have a few minutes.',
  ],
};

/* ---------- cameras ---------- */
// kind: 'hoa' = association-owned, always on.  'res' = registered resident camera, clips by request only.
export const CAMERAS = [
  { id: 'gate-in', kind: 'hoa', name: 'Gate · inbound', sees: 'Vehicles arriving at the vehicle gate', x: 516, y: 662, dir: 95, fov: 50, range: 60, status: 'ok', last: '6:02 AM', uptime: '99.8%', clock: 'In sync' },
  { id: 'gate-out', kind: 'hoa', name: 'Gate · outbound', sees: 'Vehicles leaving through the vehicle gate', x: 486, y: 594, dir: 72, fov: 44, range: 72, status: 'ok', last: '5:58 AM', uptime: '99.8%', clock: 'In sync' },
  { id: 'lark-ent', kind: 'hoa', name: 'Larkspur Ct entrance', sees: 'The corner of Larkspur Ct and Juniper Loop', x: 318, y: 380, dir: 180, fov: 62, range: 92, status: 'ok', last: '5:47 AM', uptime: '99.6%', clock: 'In sync' },
  { id: 'loop-north', kind: 'hoa', name: 'Loop north', sees: 'The north side of Juniper Loop', x: 572, y: 196, dir: 184, fov: 34, range: 132, status: 'ok', last: '5:51 AM', uptime: '99.9%', clock: 'In sync' },
  { id: 'loop-south', kind: 'hoa', name: 'Loop south', sees: 'The south side of Juniper Loop, east of the gate road', x: 540, y: 545, dir: 350, fov: 40, range: 112, status: 'ok', last: '5:58 AM', uptime: '99.7%', clock: 'Corrected by 2 s' },
  { id: 'mailboxes', kind: 'hoa', name: 'Mailboxes', sees: 'The mailbox kiosk and the sidewalk in front of it', x: 666, y: 474, dir: 150, fov: 80, range: 40, status: 'ok', last: '5:33 AM', uptime: '99.9%', clock: 'In sync' },
  { id: 'path', kind: 'hoa', name: 'Path entrance', sees: 'The pedestrian gate and the start of the trailhead path', x: 882, y: 268, dir: 6, fov: 46, range: 72, status: 'ok', last: '5:40 AM', uptime: '99.5%', clock: 'In sync' },
  { id: 'clubhouse', kind: 'hoa', name: 'Clubhouse', sees: 'The clubhouse entrance and parking', x: 648, y: 372, dir: 0, fov: 80, range: 56, status: 'offline', last: `${weekday(dayOffset(-3))} 6:12 PM`, uptime: '89.1%', clock: 'Unknown' },

  { id: 'r-lark-1', kind: 'res', street: 'Larkspur Ct', type: 'Driveway camera', x: 202, y: 363, dir: 90, fov: 90, range: 42 },
  { id: 'r-lark-2', kind: 'res', street: 'Larkspur Ct', type: 'Driveway camera', x: 142, y: 397, dir: 270, fov: 90, range: 42 },
  { id: 'r-lark-3', kind: 'res', street: 'Larkspur Ct', type: 'Doorbell camera', x: 57, y: 380, dir: 0, fov: 104, range: 50, mine: true },
  { id: 'r-sor-1', kind: 'res', street: 'Sorrel Ct', type: 'Driveway camera', x: 780, y: 437, dir: 284, fov: 90, range: 40 },
  { id: 'r-sor-2', kind: 'res', street: 'Sorrel Ct', type: 'Driveway camera', x: 807, y: 437, dir: 258, fov: 90, range: 40 },
  { id: 'r-sor-3', kind: 'res', street: 'Sorrel Ct', type: 'Doorbell camera', x: 754, y: 403, dir: 90, fov: 100, range: 34 },
  { id: 'r-sor-4', kind: 'res', street: 'Sorrel Ct', type: 'Doorbell camera', x: 860, y: 403, dir: 90, fov: 100, range: 34 },
  { id: 'r-loop-e', kind: 'res', street: 'Juniper Loop east', type: 'Doorbell camera', x: 717, y: 342, dir: 180, fov: 100, range: 34 },
  { id: 'r-man-1', kind: 'res', street: 'Manzanita Ct', type: 'Doorbell camera', x: 413, y: 122, dir: 0, fov: 100, range: 34, paused: true },
  { id: 'r-man-2', kind: 'res', street: 'Manzanita Ct', type: 'Driveway camera', x: 447, y: 152, dir: 180, fov: 90, range: 40 },
];
export const cam = id => CAMERAS.find(c => c.id === id);
export const camName = id => { const c = cam(id); return c.kind === 'hoa' ? c.name : `Resident camera · ${c.street}`; };
export const GAP = { x: 905, y: 420, rx: 52, ry: 44, note: 'No camera sees the east end of Sorrel Ct' };

/* ---------- confidence wording ---------- */
export function confWord(c) { return c >= .85 ? 'Very likely' : c >= .7 ? 'Likely' : c >= .5 ? 'Possibly' : 'Unclear'; }
export const pct = c => `${Math.round(c * 100)}%`;

/* ---------- review items ---------- */
// Vehicle sightings on HOA cameras may be associated with each other, always with a stated confidence.
// People are never associated across cameras. Resident clips are never associated with anything.
export const INCIDENTS = {
  B: {
    id: 'B', ref: refCode(TODAY, 1), priority: 'prompt', kind: 'person', thumb: 'B2',
    cardTitle: 'Person on foot at the doors of two parked vehicles on Sorrel Ct',
    title: 'Person on foot at the driver’s doors of two parked vehicles on Sorrel Ct, about 3:42 AM',
    time: '3:36–3:49 AM', where: 'Sorrel Ct and the path entrance', counts: '2 HOA cameras · 2 resident clips shared on request',
    summary: 'Two HOA cameras recorded a person on foot at 3:36 and 3:49 AM. On request, two Sorrel Ct residents shared driveway clips from the minutes in between; each shows a person stopping at the driver’s door of a parked vehicle for about five seconds with an arm extended toward the handle. Neither door opens.',
    flag: 'Why this one is flagged: in clips two residents chose to share, the same kind of movement, a pause at a driver’s door with an arm extended, appears at two parked vehicles on neighboring driveways within a minute. The flag describes what is in the clips. It says nothing about who the person is or why they were there.',
    origin: 'The board asked to see any person on foot on community cameras between 1:00 and 5:00 AM. Two HOA cameras recorded one. A clip request then went to the registered homes nearby.',
    obs: [
      { id: 'B1', clip: 'B1', cam: 'loop-south', src: 'hoa', t: '3:36:20 AM', spot: [600, 541], text: 'A person on foot walks east along the south side of Juniper Loop.' },
      { id: 'B2', clip: 'B2', cam: 'r-sor-1', src: 'shared', t: '3:42:14 AM', spot: [780, 426], text: 'A person walks up the driveway from the sidewalk and stops at the driver’s door of the parked vehicle for about five seconds, one arm extended toward the handle. The door does not open. The person walks back to the sidewalk and continues east.' },
      { id: 'B3', clip: 'B3', cam: 'r-sor-2', src: 'shared', t: '3:42:52 AM', spot: [808, 426], text: 'A person walks up this driveway and stops at the driver’s door of the parked vehicle for about five seconds, one arm extended toward the handle. The door does not open. The person returns to the sidewalk and walks east, out of view.' },
      { id: 'B4', clip: 'B4', cam: 'path', src: 'hoa', t: '3:49:08 AM', spot: [930, 278], text: 'A person on foot walks through the pedestrian gate, which was standing open, and continues toward the trailhead.' },
    ],
    links: [],
    request: { window: '3:35–3:55 AM', homes: 4, street: 'Sorrel Ct', sent: '6:10 AM', shared: 2, declined: 1, silent: 1, detail: 'Two homes shared one clip each, at 6:28 and 6:31 AM. One declined. One has not answered.' },
    observed: [
      'HOA cameras recorded a person on foot at 3:36 AM (Loop south) and at 3:49 AM (Path entrance).',
      'Two resident clips, shared on request, each show a person stopping at the driver’s door of a parked vehicle for about five seconds with an arm extended.',
      'Neither door opens in the clips. Nothing is carried away from either vehicle.',
      'No vehicle came through the main gate between 2:31 and 4:41 AM.',
      'The pedestrian gate was standing open at the time (see the gate item).',
    ],
    notObserved: [
      'Whether these four clips show the same person. The system does not link people across cameras.',
      'Anything at the east end of Sorrel Ct, which no camera sees.',
      'Faces or personal details. The software does not try to work out who anyone is.',
      'Whether other parked vehicles were approached. Two of the four homes asked did not share clips, which is their choice.',
    ],
    inferred: [
      { text: 'In the first resident clip, the arm movement at the driver’s door is consistent with trying the handle.', conf: .64, why: 'The arm extends to handle height and holds for about five seconds. The hand itself is not clearly visible at this distance, and the door does not move.' },
      { text: 'In the second resident clip, the same reading applies.', conf: .66, why: 'Same posture and duration, seen from a slightly closer camera. Again the hand is not clearly visible.' },
    ],
    notInferred: 'Not inferred: whether the sightings are related, who anyone is, or what they intended.',
    explanations: [
      'A resident or guest checking that their own cars are locked, though the two vehicles are on different driveways.',
      'Someone looking for a particular car they had been asked to fetch something from.',
      'The person on Loop south or at the path gate may be someone else entirely: a resident out for a late walk, or an early hiker.',
    ],
    explainNote: 'The two households can settle most of this in a minute. That is what “Notify affected resident” is for.',
    actions: ['dismiss', 'keep', 'notify', 'share'],
    notify: {
      to: 'The two Sorrel Ct households whose parked vehicles appear in the shared clips',
      body: 'Good morning. Thank you for sharing a clip with the board earlier today. In it, at about 3:42 AM, a person on foot stops at the driver’s door of the vehicle parked on your driveway for a few seconds. The door does not appear to open. You may want to check that the vehicle is locked and that nothing is missing. If something is missing, the police non-emergency line is the right first call, and the board can share its incident summary with you. If this was you or someone you know, just tell us and we will close the item.',
    },
  },

  A: {
    id: 'A', ref: refCode(TODAY, 2), priority: 'review', kind: 'vehicle', thumb: 'A5',
    cardTitle: 'Dark sedan seen three times at the Larkspur Ct entrance over 24 minutes',
    title: 'Dark sedan: three sightings at the Larkspur Ct entrance and a four-minute stop, 2:07–2:31 AM',
    titleSplit: 'Dark sedan sightings near the Larkspur Ct entrance, 2:07–2:31 AM, treated as more than one vehicle',
    time: '2:07–2:31 AM', where: 'Vehicle gate, Larkspur Ct entrance, Juniper Loop north', counts: '4 HOA cameras · 6 clips',
    summary: 'A dark sedan came in through the vehicle gate at 2:07 AM and a dark sedan left at 2:31 AM. In between, HOA cameras recorded a dark sedan turning into Larkspur Ct, coming back out seven and a half minutes later, passing along the north side of the loop, and then stopping at the curb beside the Larkspur Ct entrance for four minutes.',
    origin: 'Several sightings on community cameras may be the same vehicle, and one of them is a stop of more than three minutes between 1:00 and 5:00 AM.',
    obs: [
      { id: 'A1', clip: 'A1', cam: 'gate-in', src: 'hoa', t: '2:07:12 AM', spot: [504, 668], text: 'A dark sedan stops at the vehicle gate. The arm lifts and it drives in.' },
      { id: 'A2', clip: 'A2', cam: 'lark-ent', src: 'hoa', t: '2:08:41 AM', spot: [262, 371], text: 'A dark sedan arrives from the direction of the gate and turns into Larkspur Ct. First time in view of this camera.' },
      { id: 'A3', clip: 'A3', cam: 'lark-ent', src: 'hoa', t: '2:16:12 AM', spot: [262, 371], text: 'A dark sedan comes out of Larkspur Ct, pauses at the stop line and turns north onto Juniper Loop. Second time in view.' },
      { id: 'A4', clip: 'A4', cam: 'loop-north', src: 'hoa', t: '2:17:36 AM', spot: [548, 214], text: 'A dark sedan passes heading east along the north side of Juniper Loop.' },
      { id: 'A5', clip: 'A5', cam: 'lark-ent', src: 'hoa', t: '2:25:22 AM', spot: [296, 346], text: 'A dark sedan arrives from the north, pulls to the curb beside the entrance to Larkspur Ct and stops with its lights on for 4 minutes 8 seconds. No door opens on the side facing the camera. It pulls away to the south at 2:29:30. Third time in view.' },
      { id: 'A6', clip: 'A6', cam: 'gate-out', src: 'hoa', t: '2:31:04 AM', spot: [496, 616], text: 'A dark sedan leaves through the vehicle gate.' },
    ],
    residentObs: { id: 'AR', clip: 'AR', cam: 'r-lark-3', src: 'shared', t: '2:10:54 AM', spot: [84, 380], text: 'A dark sedan drives to the end of Larkspur Ct, circles the turnaround without stopping and heads back toward Juniper Loop.' },
    links: [
      { id: 'A-l1', from: 'A1', to: 'A2', conf: .86, d: 'M504,645 V526 H380 A76,76 0 0 1 304,450 V376 H262', why: ['89 seconds apart, which fits a direct drive from the gate.', 'Same body shape and light pattern in both clips.', 'No other vehicle came through the gate in the previous 47 minutes.'] },
      { id: 'A-l2', from: 'A2', to: 'A3', conf: .82, dashed: true, d: 'M262,376 H90 M90,384 H262', gap: 'In Larkspur Ct for 7 min 31 s. No community camera sees inside the court.', gapAt: [176, 404], gapShort: 'Not on community cameras · 7½ min',
        why: ['Larkspur Ct is a dead end: a vehicle that turns in has to come back out past this camera.', 'Same body shape in both clips.', 'A resident’s car leaving a garage on the court cannot be ruled out.'] },
      { id: 'A-l3', from: 'A3', to: 'A4', conf: .9, d: 'M262,384 H304 V290 A76,76 0 0 1 380,214 H548', why: ['84 seconds apart, and the direction of travel fits.', 'Same body shape and light pattern.'] },
      { id: 'A-l4', from: 'A4', to: 'A5', conf: .58, weak: true, dashed: true, d: 'M548,206 H380 A84,84 0 0 0 296,290 V346', gap: 'Not on any community camera for 7 min 46 s.', gapAt: [430, 190], gapShort: 'Not on community cameras · 8 min',
        why: ['Same general shape and light pattern, but nearly eight minutes with no sighting.', 'Loop south recorded no vehicle in that time, so the car did not go all the way around the loop.', 'Another dark sedan already inside the community cannot be ruled out.'],
        ifBroken: 'If these are two different vehicles, the second one was already inside the community: only one vehicle came in through the gate between 1:20 and 4:41 AM.' },
      { id: 'A-l5', from: 'A5', to: 'A6', conf: .84, d: 'M296,346 V450 A84,84 0 0 0 380,534 H496 V616', why: ['94 seconds after pulling away from the curb, which fits a direct drive to the gate.', 'The only vehicle to leave through the gate between 1:20 and 4:41 AM.'] },
    ],
    request: { window: '2:05–2:35 AM', homes: 3, street: 'Larkspur Ct', sent: '6:10 AM', pending: true },
    observed: [
      'One vehicle came in through the gate between 1:20 and 4:41 AM, and one went out.',
      'A dark sedan was in view of the Larkspur Ct entrance camera three times: 2:08, 2:16 and 2:25 AM.',
      'On the third occasion it stopped at the curb with its lights on for 4 minutes 8 seconds.',
      'No door opened on the side of the car facing the camera.',
      'No person on foot appears on any HOA camera between 1:00 and 3:30 AM.',
    ],
    notObserved: [
      'What happened inside Larkspur Ct between 2:08 and 2:16 AM. No community camera sees into the court; a clip request to three registered homes there is open.',
      'Where the car was between 2:17 and 2:25 AM.',
      'The far side of the car during the stop.',
      'The driver, any passengers, or the license plate. The software does not read plates.',
      'How the gate was opened. The software is not connected to the gate’s access system.',
    ],
    inferred: [
      { text: 'Sightings 1 to 4 are one vehicle: it came in at the gate, went into Larkspur Ct, came out and drove along the north side of the loop.', conf: .82, deps: ['A-l1', 'A-l2', 'A-l3'], why: 'Three possible associations in a row, each with timing that fits. The weakest is the seven and a half minutes inside the court, where no community camera sees.' },
      { text: 'The car that stopped at the curb at 2:25 AM is the car that left through the gate at 2:31 AM.', conf: .84, deps: ['A-l5'], why: 'Timing fits a direct drive, and it was the only vehicle to leave in more than three hours.' },
      { text: 'All six sightings are one vehicle, inside the community for about 24 minutes.', conf: .58, deps: ['A-l1', 'A-l2', 'A-l3', 'A-l4', 'A-l5'], why: 'A chain is only as strong as its weakest association: the 2:25 AM sighting comes after nearly eight minutes with nothing on camera. Supporting it, only one vehicle came through the gate in that period.' },
    ],
    notInferred: 'Not inferred: who was driving, why they were there, or whether the stop had anything to do with any home.',
    explanations: [
      'A visitor or delivery driver looking for an address. Two approaches to the same court at low speed fit this.',
      'A rideshare driver waiting for a passenger who had not come out yet.',
      'A resident’s guest arriving late and waiting to be let in.',
      'A resident sitting in their car to finish a phone call.',
    ],
    actions: ['dismiss', 'keep', 'notify', 'share'],
    notify: {
      to: 'The three registered households on Larkspur Ct',
      body: 'Good morning. Overnight, between about 2:08 and 2:30 AM, community cameras recorded a dark sedan turning into Larkspur Ct, leaving, and later stopping at the curb beside the entrance to the court for about four minutes. Nothing else was recorded. If you were expecting a late visitor, a delivery or a ride, please let the board know and we will close the item. A separate request for clips from that half hour is in your app; sharing is entirely up to you.',
    },
  },

  C: {
    id: 'C', ref: refCode(TODAY, 3), priority: 'review', kind: 'person', thumb: 'C2',
    cardTitle: 'Package picked up from a porch on Juniper Loop at 11:52 PM',
    title: 'Package picked up from a porch on Juniper Loop east by a person on foot, 11:52 PM',
    time: '11:46–11:52 PM', where: 'Juniper Loop east and the mailboxes', counts: '1 resident clip submitted by its owner · 1 HOA camera',
    summary: 'A resident on Juniper Loop east sent the board a clip from their own doorbell camera: at 11:52 PM a person walks up from the sidewalk, picks up a package from the porch and leaves on foot. For context, the mailbox camera recorded a person on foot six minutes earlier.',
    origin: 'Started by a resident. The owner of a registered doorbell camera submitted the porch clip at 6:22 AM with this note: “Package was delivered yesterday afternoon. Not sure who picked it up. Could have been a neighbor.”',
    obs: [
      { id: 'C1', clip: 'C1', cam: 'mailboxes', src: 'hoa', t: '11:46:14 PM', spot: [640, 500], text: 'A person on foot walks past the mailbox kiosk along the sidewalk without stopping.' },
      { id: 'C2', clip: 'C2', cam: 'r-loop-e', src: 'submitted', t: '11:52:31 PM', spot: [706, 342], text: 'A person walks up from the sidewalk to the porch, picks up a package and walks back the way they came, carrying it.' },
    ],
    links: [],
    request: { noRequest: 'No clip request was sent. The resident submitted the porch clip themselves, and the mailbox camera is association-owned.' },
    observed: [
      'The resident’s clip shows a person picking up a package from the porch at 11:52 PM and leaving on foot toward the south.',
      'The mailbox camera recorded a person on foot six minutes earlier, about 150 yards away.',
      'No vehicle stops in view of either camera.',
      'No vehicle came through the gate between 11:31 PM and 12:18 AM.',
    ],
    notObserved: [
      'Whether the two clips show the same person. The system does not link people across cameras.',
      'Where the person went after leaving the doorbell camera’s view.',
      'Faces or personal details.',
    ],
    inferred: [
      { text: 'The object picked up is a parcel-sized box.', conf: .93, why: 'A light, box-shaped object about 16 inches wide is on the porch before the pickup and gone after it.' },
    ],
    notInferred: 'Not inferred: whether the two sightings are related, who anyone is, or whether the pickup was arranged.',
    explanations: [
      'A neighbor or family member collecting it by arrangement.',
      'A member of the household the resident has not checked with yet.',
      'A neighbor moving it out of sight for safekeeping.',
    ],
    actions: ['dismiss', 'keep', 'notify', 'share'],
    notify: {
      to: 'The resident who submitted the clip',
      body: 'Thank you for sending this in. The board has looked at your clip. For context, a community camera at the mailboxes recorded a person on foot six minutes before the pickup; the software does not link people across cameras, so we cannot say whether it is the same person. No vehicle came through the gate around that time. If the package turns up with a neighbor, please let us know and we will close the item. If it does not, the board can share its incident summary with you for a police report or a carrier claim.',
    },
  },

  D: {
    id: 'D', ref: refCode(TODAY, 4), priority: 'ops', kind: 'gate', thumb: 'D1',
    cardTitle: 'Pedestrian gate at the path entrance stood open from 1:15 to 4:50 AM',
    title: 'Pedestrian gate at the path entrance stood open from 1:15 to 4:50 AM',
    time: '1:15–4:50 AM', where: 'Path entrance', counts: '1 HOA camera · 3 clips',
    summary: 'The pedestrian gate at the path entrance swung open at 1:15 AM with no one in view and stayed open for 3 hours 35 minutes, until an early walker pulled it shut. This is a maintenance item about a gate, not a report about a person.',
    origin: 'The board asked to be told when a gate on a community camera stays open for more than 30 minutes overnight.',
    obs: [
      { id: 'D1', clip: 'D1', cam: 'path', src: 'hoa', t: '1:15:18 AM', spot: [930, 278], text: 'The gate swings open. No person or animal is in view.' },
      { id: 'D2', clip: 'B4', cam: 'path', src: 'hoa', t: '3:49:08 AM', spot: [930, 278], text: 'A person on foot walks out through the open gate. This clip also appears in the Sorrel Ct item.' },
      { id: 'D3', clip: 'D3', cam: 'path', src: 'hoa', t: '4:50:12 AM', spot: [930, 278], text: 'A person arriving from the trailhead side walks in and pulls the gate closed behind them. It stays closed.' },
    ],
    links: [], plain: true,
    request: { noRequest: 'No resident clips were requested. The gate is fully in view of an HOA camera.' },
    observed: [
      'The gate was open from 1:15 to 4:50 AM: 3 hours 35 minutes.',
      'Nobody was in view when it opened.',
      'One person walked through while it was open.',
      `This is the second night this week the gate stood open (also ${weekday(dayOffset(-4))} night, 11:40 PM to 5:05 AM).`,
    ],
    notObserved: ['Why the gate opened. The camera cannot see the latch.'],
    inferred: [
      { text: 'The latch or the self-closing hinge may need adjusting.', conf: .6, why: 'The gate opened with nobody near it, and this is the second time in a week.' },
    ],
    explanations: ['Wind moving a gate the last evening walker did not fully latch.', 'A worn latch or closer.'],
    actions: ['dismiss', 'keep', 'share'],
  },
};
export const ORDER = ['B', 'A', 'C', 'D'];

/* ---------- filtered as routine (HOA cameras only) ---------- */
export const ROUTINE = [
  { n: 139, what: 'Vehicles making a direct trip', why: 'Through the gate and straight to a street, or straight out. One or two sightings each and nothing to relate.' },
  { n: 38, what: 'Animals', why: 'Deer near the path entrance, a raccoon at the mailboxes, two cats at the Larkspur Ct entrance. Animals are never listed.' },
  { n: 27, what: 'People walking before 1:00 AM', why: 'Evening walkers and dog walkers on Juniper Loop and the path. People on foot are only listed between 1:00 and 5:00 AM, a window the board chose.' },
  { n: 19, what: 'Motion with no person or vehicle', why: 'Headlight sweeps, branches, and light rain on two lenses at about 1 AM.' },
  { n: 6, what: 'Deliveries before 11 PM', why: 'A short stop at the curb, a walk to a door, and away.' },
  { n: 1, what: 'Newspaper delivery, 4:41–4:58 AM', why: 'A vehicle making brief stops around the loop, inside the delivery window the board set (4:30–5:15 AM).' },
  { n: 1, what: 'Pickup at the mailboxes, 12:20 AM', why: 'A car waited three minutes at the curb, a person walked up and got in, and it left directly through the gate. A stop with a visible ordinary reason is filtered.' },
];

/* ---------- sharing ---------- */
export const RECIPIENTS = [
  { id: 'manager', label: 'Property manager', note: 'Management company for Juniper Ridge' },
  { id: 'resident', label: 'Affected household', note: 'Only the household or households named in this item' },
  { id: 'police', label: 'Police records desk', note: 'This incident only, at the association’s choice' },
];

/* ---------- access log (before this session) ---------- */
export const SEED_LOG = [
  { when: `Today, ${REPORT.updated}`, who: BRAND.name, what: `Updated ${refCode(TODAY, 1)} after two residents shared clips` },
  { when: 'Today, 6:22 AM', who: 'Resident', what: `Submitted one clip from their own camera (${refCode(TODAY, 3)})` },
  { when: `Today, ${REPORT.prepared}`, who: BRAND.name, what: 'Prepared the report from HOA cameras; sent 2 clip requests to 7 registered homes' },
  { when: `${shortDate(yesterday)}, 7:44 AM`, who: 'Board president', what: `Dismissed ${refCode(yesterday, 1)} as ordinary (clubhouse cleaning crew)` },
  { when: `${shortDate(yesterday)}, 7:42 AM`, who: 'Board president', what: 'Opened that morning’s report' },
  { when: `${shortDate(dayOffset(-3))}, 8:15 AM`, who: 'Board secretary', what: `Shared ${refCode(dayOffset(-4), 2)} (pedestrian gate left open) with the property manager` },
  { when: `${shortDate(dayOffset(-3))}, 8:09 AM`, who: 'Board secretary', what: 'Opened that morning’s report' },
];

export const FOOTER = 'A tool for reviewing recorded footage. Cameras are not watched live. Not an emergency service — call 911 in an emergency. Automated observations may be wrong or incomplete.';
