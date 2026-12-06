// Lowtide Lantern — story data and pure puzzle rules.
// This file knows WHAT each hotspot does and says; world.js owns the mutable
// state and calls these helpers. No drawing, no DOM, no audio here.

// ---------------------------------------------------------------- scenes
// A hotspot: { id, x, y, r, standX, standY, verb, label }.
// (x, y) is the painted centre; r the click radius; (standX, standY) is where
// Nia stops before the interaction fires. `verb` is the default action word
// shown in the hover tooltip ("Talk to Bram", "Take the hook").

export const SCENES = {
  pier: {
    id: 'pier',
    name: 'The Pier',
    groundY: 620,
    hotspots: [
      { id: 'bram', x: 205, y: 470, r: 62, standX: 300, standY: 620, verb: 'Talk to', label: 'Old Bram' },
      { id: 'hook', x: 640, y: 520, r: 42, standX: 640, standY: 620, verb: 'Take', label: 'the fish hook' },
      { id: 'plank', x: 420, y: 600, r: 48, standX: 420, standY: 620, verb: 'Look at', label: 'the loose plank' },
      { id: 'rowboat', x: 990, y: 585, r: 60, standX: 930, standY: 620, verb: 'Look at', label: 'the rowboat' },
      { id: 'door', x: 1095, y: 430, r: 62, standX: 1010, standY: 620, verb: 'Open', label: 'the lighthouse door' },
      { id: 'gull', x: 760, y: 165, r: 40, standX: 760, standY: 620, verb: 'Look at', label: 'the gull' },
    ],
  },
  cottage: {
    id: 'cottage',
    name: "The Keeper's Cottage",
    groundY: 610,
    hotspots: [
      { id: 'oilcan', x: 300, y: 330, r: 46, standX: 300, standY: 610, verb: 'Take', label: 'the oil can' },
      { id: 'drawer', x: 820, y: 500, r: 48, standX: 820, standY: 610, verb: 'Open', label: 'the stuck drawer' },
      { id: 'portrait', x: 640, y: 235, r: 50, standX: 640, standY: 610, verb: 'Look at', label: 'the old portrait' },
      { id: 'fireplace', x: 140, y: 480, r: 55, standX: 220, standY: 610, verb: 'Look at', label: 'the fireplace' },
      { id: 'stairs', x: 1120, y: 400, r: 62, standX: 1040, standY: 610, verb: 'Climb', label: 'the stairs up' },
      { id: 'backdoor', x: 60, y: 420, r: 48, standX: 130, standY: 610, verb: 'Go out', label: 'the door to the pier' },
    ],
  },
  lamp: {
    id: 'lamp',
    name: 'The Lamp Room',
    groundY: 600,
    hotspots: [
      { id: 'lantern', x: 640, y: 330, r: 78, standX: 640, standY: 600, verb: 'Look at', label: 'the great lantern' },
      { id: 'lens', x: 850, y: 300, r: 46, standX: 820, standY: 600, verb: 'Look at', label: 'the great lens' },
      { id: 'window', x: 185, y: 260, r: 58, standX: 260, standY: 600, verb: 'Look at', label: 'the window' },
      { id: 'logbook', x: 1030, y: 520, r: 46, standX: 1000, standY: 600, verb: 'Read', label: 'the logbook' },
      { id: 'stairsdown', x: 1150, y: 500, r: 55, standX: 1080, standY: 600, verb: 'Go down', label: 'the stairs down' },
    ],
  },
};

// ---------------------------------------------------------------- dialogue
// Bram remembers. His lines change permanently once the pipe is returned,
// and again once the lamp is lit — the flags live in world state.

export function bramLine(flags) {
  if (flags.lampLit) return { speaker: 'Old Bram', text: 'The beam! I can see it from here, girl. The fleet will make it home. Your keeper would be proud — and so am I.' };
  if (flags.pipeGiven) return { speaker: 'Old Bram', text: 'The lamp still needs oil and a wick, mind. And strike that flint like you mean it. I’ll keep the nets — and the gulls — off your light.' };
  return { speaker: 'Old Bram', text: 'Evening, Nia. Lamp’s gone dark and the fleet’s an hour out. The lighthouse key’s mine to give — but first, a keeper looks after her own. I’ve lost my pipe somewhere on this pier…' };
}

/** The hover tooltip / cursor label for a hotspot, given the selected item. */
export function hotspotActionLabel(sceneId, hotspot, selectedItem, flags) {
  if (selectedItem) {
    const itemName = selectedItem === 'oil' ? 'oil can' : selectedItem === 'pipe' ? "Bram's pipe" : selectedItem;
    return `Use ${itemName} on ${hotspot.label}`;
  }
  if (sceneId === 'pier' && hotspot.id === 'door') return flags.doorUnlocked ? 'Enter the lighthouse' : 'Open the lighthouse door';
  if (sceneId === 'pier' && hotspot.id === 'plank') return flags.plankPried ? 'Look at the loose plank' : 'Look at the loose plank';
  return `${hotspot.verb} ${hotspot.label}`;
}

// ---------------------------------------------------------------- puzzle rules
// resolve(world, hotspotId, itemId) is the single pure rule table: given the
// current flags/inventory it returns what happens. `world` here is the plain
// state object world.js owns ({ scene, flags, inventory:Set, ... }).
// Result: { speaker, text, sound?, give?, take?, setFlag?, goto?, win? }
//   give/take: item ids added/removed; setFlag: { key: value }; goto: scene id.

export function resolve(world, hotspotId, itemId) {
  const { scene, flags } = world;
  const has = (id) => world.inventory.has(id);
  const say = (speaker, text, extra = {}) => ({ speaker, text, ...extra });

  if (scene === 'pier') {
    switch (hotspotId) {
      case 'bram':
        if (itemId === 'pipe') {
          return say('Old Bram', 'My pipe! You found her under the plank, did you? You’ve a keeper’s eye, Nia. Here — the lighthouse key, and my flint. Go light that lamp.', { sound: 'pickup', give: ['key', 'flint'], take: ['pipe'], setFlag: { pipeGiven: true } });
        }
        if (itemId) return say('Nia', 'Bram doesn’t need that. He needs his pipe — and I need the lighthouse key.');
        return say('Old Bram', bramLine(flags).text);
      case 'hook':
        if (flags.hookTaken) return say('Nia', 'The post is bare now. The hook is in my pocket, where it belongs.');
        return say('Nia', 'A fisherman’s hook, hung on the post. Sturdy iron — good for more than fishing.', { sound: 'pickup', give: ['hook'], setFlag: { hookTaken: true } });
      case 'plank':
        if (itemId === 'hook') {
          if (flags.plankPried) return say('Nia', 'The plank is already pried up. Nothing more under it.');
          return say('Nia', 'The hook slips under the plank… and up it comes! Something small and dark was hidden beneath — Bram’s pipe!', { sound: 'pry', give: ['pipe'], setFlag: { plankPried: true } });
        }
        if (flags.plankPried) return say('Nia', 'The pried-up plank. Bram’s pipe was hiding under it.');
        if (itemId) return say('Nia', 'That won’t pry the plank. I need something thin and strong — like a hook.');
        return say('Nia', 'A loose plank in the pier. Something might be wedged underneath… if I had a tool to pry it.');
      case 'rowboat':
        if (itemId) return say('Nia', 'The rowboat doesn’t need that. It needs a calm sea — and a lit lighthouse.');
        return say('Nia', 'Bram’s rowboat, rocking gently. The tide-festival fleet will pass the rocks tonight — if the lamp burns.');
      case 'door':
        if (flags.doorUnlocked) return say('Nia', 'The lighthouse door stands open. Up the stairs, to the cottage.', { sound: 'door', goto: 'cottage' });
        if (itemId === 'key') return say('Nia', 'The iron key turns with a heavy clunk. The lighthouse door is open!', { sound: 'door', setFlag: { doorUnlocked: true }, goto: 'cottage' });
        if (itemId) return say('Nia', 'That won’t open the lighthouse door. It needs the iron key.');
        return say('Nia', 'The lighthouse door. Locked fast — Bram keeps the key.');
      case 'gull':
        if (itemId) return say('Nia', 'The gull eyes what I’m holding, then thinks better of it.');
        return say('Nia', 'A gull, screaming at the dusk. Even the birds know the fleet is coming.', { sound: 'gull' });
      default:
        return say('Nia', 'Nothing more here.');
    }
  }

  if (scene === 'cottage') {
    switch (hotspotId) {
      case 'oilcan':
        if (flags.oilTaken) return say('Nia', 'The shelf is empty where the oil can stood.');
        return say('Nia', 'The oil can, full and heavy. The great lantern drinks a lot — this should do.', { sound: 'pickup', give: ['oil'], setFlag: { oilTaken: true } });
      case 'drawer':
        if (flags.drawerOpened) return say('Nia', 'The drawer hangs open, empty now. The spare wick is in my pocket.');
        if (itemId === 'hook') return say('Nia', 'The hook catches the drawer’s edge… it pops open! A spare wick, clean and dry, tucked inside.', { sound: 'pry', give: ['wick'], setFlag: { drawerOpened: true } });
        if (itemId) return say('Nia', 'That won’t shift the drawer. It’s stuck fast — I need something to pry with.');
        return say('Nia', 'The old keeper’s drawer, swollen shut with damp. It won’t budge by hand.');
      case 'portrait':
        if (itemId) return say('Nia', 'The old keeper in his portrait doesn’t need that. He just watches, the way keepers do.');
        return say('Nia', 'The old keeper, my teacher. “A lamp is a promise,” he used to say. “Keep it, whatever the night brings.”');
      case 'fireplace':
        if (itemId) return say('Nia', 'No — the fireplace stays as it is. The only fire I need tonight is up in the lamp room.');
        return say('Nia', 'A small fire crackles in the hearth. Warmth and lamplight — the cottage remembers every keeper.');
      case 'stairs':
        if (itemId) return say('Nia', 'I’ll carry that up with me — no need to use it on the stairs.');
        return say('Nia', 'Up the winding stairs to the lamp room. The great lantern waits.', { sound: 'door', goto: 'lamp' });
      case 'backdoor':
        if (itemId) return say('Nia', 'Not out there — the lamp room is up, not out.');
        return say('Nia', 'Back out to the pier, into the dusk.', { goto: 'pier' });
      default:
        return say('Nia', 'Nothing more here.');
    }
  }

  if (scene === 'lamp') {
    switch (hotspotId) {
      case 'lantern': {
        if (itemId === 'oil') {
          if (flags.lanternOiled) return say('Nia', 'The lantern is already full of oil.');
          return say('Nia', 'I pour the oil in, slow and steady. The reservoir glints amber.', { sound: 'pickup', take: ['oil'], setFlag: { lanternOiled: true } });
        }
        if (itemId === 'wick') {
          if (flags.lanternWicked) return say('Nia', 'The wick is already seated.');
          if (!flags.lanternOiled) return say('Nia', 'The wick needs oil to drink first. Oil, then wick, then spark.');
          return say('Nia', 'I seat the spare wick and trim it true. It stands ready in the oil.', { sound: 'pickup', take: ['wick'], setFlag: { lanternWicked: true } });
        }
        if (itemId === 'flint') {
          if (!flags.lanternOiled || !flags.lanternWicked) return say('Nia', 'Nothing to catch yet — the lantern needs oil and a wick first.');
          return say('Nia', 'I strike the flint — SPARK — and the wick catches! Light floods the lens!', { sound: 'light', take: ['flint'], setFlag: { lampLit: true }, win: true });
        }
        if (itemId) return say('Nia', 'The lantern doesn’t need that. It needs oil, a wick, and a spark.');
        if (flags.lampLit) return say('Nia', 'The great lantern burns bright and steady. The beam sweeps the sea.');
        if (flags.lanternOiled && flags.lanternWicked) return say('Nia', 'Oiled and wicked. One spark from the flint, and she’ll burn.');
        if (flags.lanternOiled) return say('Nia', 'The lantern is oiled. Now it needs a wick.');
        return say('Nia', 'The great lantern, dark and empty. It needs oil, a wick, and a spark.');
      }
      case 'lens':
        if (itemId) return say('Nia', 'Careful — the lens is precious glass. No tools on it.');
        return say('Nia', 'The great lens, polished to a mirror shine. When the lamp burns, this glass will throw the beam for miles.');
      case 'window':
        if (itemId) return say('Nia', 'Not the window. The lantern, up here — that’s what needs my hands.');
        return say('Nia', 'Through the glass: the fleet’s lights, small and brave on the dark water. They’re counting on this lamp.');
      case 'logbook':
        if (itemId) return say('Nia', 'The logbook is for reading, not for that.');
        return say('Nia', 'The logbook, in the old keeper’s hand: “Festival night. Wind from the east. Lamp lit by dusk, or not at all.”');
      case 'stairsdown':
        if (itemId) return say('Nia', 'Down the stairs won’t help that. The lantern is here.');
        return say('Nia', 'Down to the cottage.', { goto: 'cottage' });
      default:
        return say('Nia', 'Nothing more here.');
    }
  }

  return say('Nia', 'Nothing more here.');
}
