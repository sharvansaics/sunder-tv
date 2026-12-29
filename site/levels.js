// All 25 SUNDER chapters ported directly from SUNDER/game/levels.gd (1280x720 coordinate space)
export const ACT_SKY = [
  ['#101b32','#ce7964','#4a5166','#1d2d43','#6ae8eb','#ff946d','#ffcc95'],
  ['#0e1238','#a64d94','#514776','#202349','#4effee','#ff72c9','#ffd1ed'],
  ['#290f1f','#ff8f39','#8d4140','#3f2330','#ffae4a','#ff672a','#ffefae'],
  ['#582a47','#ffb271','#87505e','#402c43','#addded','#ffa069','#fff1bc'],
  ['#722c43','#ffe497','#b66553','#512f40','#fff4a3','#ffb04a','#fffed8']
];

export const ACT_NAMES = ['DROWNED SLUMS','NEON CANAL','SMELTER CORE','SKY BRIDGES','CROWN SPIRE'];

export const AWARDS = {
  2: 'Rising boot  ·  L kicks & breaks shields',
  3: 'Second wind  ·  Double jump unlocked',
  5: 'Resonance  ·  Q shockwave pulse',
  6: 'Deflection  ·  Shift airborne bolts',
  8: 'Afterimage  ·  Dashes cut through foes',
  11: 'Bloodless blade  ·  Finishers restore HP',
  13: 'Anchor  ·  Hold E on cut release to pin',
  16: 'Crossfire  ·  Q reflects incoming bolts',
  19: 'Architect  ·  Q heals 1 HP',
  22: 'Counter-seam  ·  Parries stun nearby foes'
};

export const BOSS_NAMES = {
  hound: 'IRON HOUND',
  twin: 'TWIN SENTINEL',
  vex: 'CAPTAIN VEX',
  titan: 'STAPLE COLOSSUS',
  weaver: 'THE WEAVER'
};

export const PLATES = [
  { img: '/art/plate11.jpg', title: 'THE GREAT SEAM', text: 'Ten years ago the sky broke. Five districts fell toward the sea.' },
  { img: '/art/plate9.jpg',  title: 'THE ANCHOR',     text: 'My sister Lyra caught me. Then the light took her.' },
  { img: '/art/plate8.jpg',  title: 'THE SCAR',       text: 'I woke beneath the floodgate with her name burned into my hand.' },
  { img: '/art/plate17.jpg', title: 'THE STITCHERS',  text: 'The Weaver seals the way upward. His patrols erase anyone who remembers.' },
  { img: '/art/plate3.jpg',  title: 'CLIMB TO THE CROWN', text: 'Find Lyra. Discover what keeps Aethel suspended before you break its chains.' }
];

const RAW = {
  1:  {t:'Wake in the Rain', s:'I woke with one name in the rain. Lyra.', h:'Drag the gate up with Cut. Defeat the guard.', p:[[0,620,1280,100]], d:[480,290,82,330], st:[100,620], ex:[1194,620], f:[['guard',895,620]], z:[]},
  2:  {t:'Rust & Searchlights', s:'Rook knew the notch in my scabbard before I spoke.', h:'Jump the canal and strike the drone from the pier.', p:[[0,600,340,120],[455,535,285,185],[890,565,390,155]], d:null, st:[100,600], ex:[1194,565], f:[['drone',625,470]], z:[[340,653,115,67],[740,653,150,67]]},
  3:  {t:'The Floodgate', s:'The river climbed the stairs ahead of me.', h:'Leap up the broken balconies. Double jump ready.', p:[[0,640,590,80],[300,538,220,33],[610,439,238,40],[945,345,335,42]], d:null, st:[100,640], ex:[1194,345], f:[['guard',761,439]], z:[[590,667,690,53]]},
  4:  {t:'The Freight Yard', s:"Someone had scratched Lyra's name into the freight lift.", h:'Use the suspended containers to flank the guards.', p:[[0,608,1280,112],[272,480,166,28],[495,377,223,36],[796,482,168,28]], d:null, st:[100,608], ex:[1194,608], f:[['guard',661,608],['guard',1060,608]], z:[]},
  5:  {t:'The Iron Pit', s:'The lift shuddered. Something below us began to breathe.', h:"Watch the Hound's shoulders. Dash past or parry.", p:[[0,607,1280,113],[0,478,188,31],[1092,478,188,31]], d:null, st:[228,607], ex:[1194,478], f:[['hound',887,607]], z:[]},
  6:  {t:'Canal of Echoes', s:'A voice came back through the pipes. It was mine.', h:'Close the distance with a dash.', p:[[0,588,390,132],[557,588,254,132],[942,504,338,216]], d:null, st:[100,588], ex:[1194,504], f:[['drone',686,492],['guard',1100,504]], z:[[390,669,167,51],[811,669,131,51]]},
  7:  {t:'Static Rain', s:"Below the sparks, a child's paper boat kept sailing.", h:'Keep to the rooftops above the current.', p:[[0,523,248,197],[352,606,229,114],[697,512,230,208],[1034,420,246,300]], d:null, st:[100,523], ex:[1194,420], f:[['guard',497,606],['drone',870,447]], z:[[248,647,104,73],[581,647,116,73],[927,647,107,73]]},
  8:  {t:'The Midnight Monorail', s:'For three heartbeats our train outran the storm.', h:'Jump the couplings. Strike on the far side.', p:[[0,555,298,62],[379,555,295,62],[771,555,210,62],[1062,555,218,62]], d:null, st:[100,555], ex:[1194,555], f:[['guard',570,555],['guard',926,555],['drone',1150,489]], z:[[0,688,1280,32]]},
  9:  {t:'The Alignment Clinic', s:'Behind the glass, Lyra caught my wrist again.', h:'Take the high route or fight below the glass.', p:[[0,610,1280,110],[246,493,194,28],[534,393,240,34],[866,493,196,28]], d:null, st:[100,610], ex:[1194,610], f:[['guard',686,610],['drone',690,324]], z:[]},
  10: {t:'The Reservoir Crossing', s:'She stepped toward the fracture of her own will.', h:"Break out of the twins' crossfire.", p:[[0,598,1280,122],[286,472,181,28],[813,472,181,28]], d:null, st:[640,598], ex:[1194,598], f:[['twin',156,598],['twin',1112,598]], z:[]},
  11: {t:"The Smelter's Throat", s:'Sera pressed a heartbeat of warm glass into my hand.', h:'Climb the iron steps above the furnace.', p:[[0,627,347,93],[478,559,166,42],[744,476,178,42],[1032,382,248,42]], d:null, st:[100,627], ex:[1194,382], f:[['guard',848,476]], z:[[347,662,933,58]]},
  12: {t:'The Furnace Shaft', s:'Every drop of molten gold once belonged to someone.', h:'Clear the molten vents before fighting.', p:[[0,578,1280,142],[292,459,175,28],[705,454,218,29]], d:null, st:[100,578], ex:[1194,578], f:[['drone',811,403],['guard',1107,578]], z:[[510,551,95,27],[932,551,78,27]]},
  13: {t:'The Clockwork Press', s:'I could hear voices between the hammer blows.', h:'Jump the staggered presses.', p:[[0,603,267,117],[373,499,200,44],[682,586,193,46],[997,500,283,220]], d:null, st:[100,603], ex:[1194,500], f:[['guard',784,586],['drone',1094,437]], z:[[267,661,730,59]]},
  14: {t:'The Glass Silos', s:'The city burned our grief to keep its towers standing.', h:'Cross the silos. Use the low ground to recover.', p:[[0,634,1280,86],[284,512,198,27],[557,405,187,27],[849,504,218,27]], d:null, st:[100,634], ex:[1194,634], f:[['guard',433,512],['guard',779,634],['drone',988,426]], z:[]},
  15: {t:'The High Gantry', s:'Vex had a sightline all the way down to the sea.', h:'Use a gantry to approach Vex from above.', p:[[0,630,1280,90],[223,509,222,31],[547,412,206,31],[867,509,219,31]], d:null, st:[100,630], ex:[1194,630], f:[['vex',981,509]], z:[]},
  16: {t:'Above the Smoke', s:'For the first time in ten years I saw the horizon.', h:'Practice the long jump above the safety deck.', p:[[0,639,1280,81],[0,513,269,33],[448,513,271,33],[892,479,388,33]], d:null, st:[99,513], ex:[1190,479], f:[['drone',626,448]], z:[]},
  17: {t:'The Drifting District', s:'A kettle still hung above the ruins of our kitchen.', h:'Use the floating roofs to split the patrol.', p:[[0,531,248,189],[350,601,282,119],[738,501,224,45],[1083,583,197,137]], d:null, st:[100,531], ex:[1194,583], f:[['guard',545,601],['drone',839,421],['guard',1173,583]], z:[[248,694,835,26]]},
  18: {t:'The Falling Spire', s:'An entire street slid through the clouds beneath my boots.', h:'Keep climbing. Aim for the next ledge.', p:[[0,637,276,56],[372,542,173,39],[634,450,148,40],[866,360,133,39],[1080,273,200,38]], d:null, st:[100,637], ex:[1194,273], f:[['drone',706,394],['guard',1185,273]], z:[[0,700,1280,20]]},
  19: {t:'The Staple Colossus', s:'A pylon turned its head and looked straight at me.', h:'Fight the Colossus from the upper platforms.', p:[[0,626,1280,94],[0,506,252,32],[344,402,209,35],[1056,502,224,34]], d:null, st:[100,506], ex:[1193,502], f:[['titan',866,626]], z:[]},
  20: {t:'The Truth of the Anchor', s:'She chose to hold us up. I begged him to make me forget.', h:'Drag the broken light into each golden diamond.', p:[[0,616,1280,104]], d:null, st:[100,616], ex:[1194,616], f:[], z:[]},
  21: {t:'The Golden Chains', s:'A torn link closed around my palm. It held.', h:'Leap between chain links above the clouds.', p:[[0,600,275,52],[410,542,183,46],[753,542,185,46],[1055,451,225,42]], d:null, st:[100,600], ex:[1194,451], f:[['guard',526,542],['drone',848,480],['guard',1170,451]], z:[[0,699,1280,21]]},
  22: {t:'Hall of the Unremembered', s:'There were fifty thousand faces carved into the walls.', h:'Parry at the last moment and counterattack.', p:[[0,595,1280,125],[314,468,177,28],[782,468,177,28]], d:null, st:[100,595], ex:[1194,595], f:[['twin',779,595],['guard',1064,595]], z:[]},
  23: {t:"The Weaver's Loom", s:'Each thread pulled her hands a little farther apart.', h:'Jump over the burning threads.', p:[[0,600,1280,120],[461,487,207,30],[747,376,180,30],[1033,487,247,30]], d:null, st:[100,600], ex:[1184,487], f:[['guard',560,487],['drone',872,317],['guard',1118,487]], z:[[280,547,64,53],[718,543,54,57],[943,547,61,53]]},
  24: {t:'The Gauntlet of Staples', s:'Through the thunder I heard my sister say my name.', h:'Clear the patrol. Take the stairs to the summit.', p:[[0,628,323,92],[434,551,263,49],[808,471,182,51],[1094,371,186,49]], d:null, st:[100,628], ex:[1194,371], f:[['guard',597,551],['drone',828,399],['twin',1163,371]], z:[[323,688,957,32]]},
  25: {t:'The Golden Seam', s:'This time, Lyra, I will hold the other end.', h:'Defeat the Weaver and return to Lyra.', p:[[0,607,1280,113],[187,476,224,30],[869,476,224,30]], d:null, st:[100,607], ex:[1194,607], f:[['weaver',849,607]], z:[]}
};

export function getLevel(n) {
  const r = RAW[n] || RAW[1];
  return {
    num: n,
    act: Math.ceil(n / 5),
    title: r.t,
    story: r.s,
    hint: r.h,
    platforms: r.p.map(([x,y,w,h]) => ({x,y,w,h})),
    door: r.d ? {x:r.d[0],y:r.d[1],w:r.d[2],h:r.d[3]} : null,
    start: {x:r.st[0],y:r.st[1]},
    exit: {x:r.ex[0],y:r.ex[1]},
    foes: r.f.map(([k,x,y]) => [k,x,y]),
    hazards: r.z.map(([x,y,w,h]) => ({x,y,w,h}))
  };
}
