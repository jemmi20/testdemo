// The Simulation panel. Reads copies from the simulation and NPC state a few
// times a second, and changes things only through simulation operations.
Village.Inspector = (() => {
  const $ = s => document.querySelector(s), two = n => String(n).padStart(2, '0');
  function create({ sim, store, agents, locations, scheduler }) {
    const panel = $('#sim'), RES = sim.resources(), nameOf = id => (sim.villager(id) || locations.get(id) || { name: id }).name; let since = 0;
    const options = (el, list) => el.replaceChildren(...list.map(([value, text]) => new Option(text, value))), people = sim.ids().map(id => [id, `${nameOf(id)}, ${sim.villager(id).occupation}`]), places = sim.places().map(id => [id, nameOf(id)]);
    options($('#who'), people); options($('#place'), places); options($('#devFrom'), [...places, ...people]); options($('#devTo'), [...people, ...places]); options($('#devWhat'), [...Object.entries(RES), ['currency', 'Coins']]);
    $('#speeds').replaceChildren(...sim.speeds().map(s => { const b = document.createElement('button'); b.dataset.speed = s; b.textContent = s + '×'; b.onclick = () => { sim.configure({ speed: s }); draw(); b.blur(); }; return b; }));

    // What someone is physically doing, in words, from NPC state.
    const CLIPS = { hammer: 'Hammering', carry: 'Carrying bread', sell: 'Selling', pour: 'Watering crops', guard: 'Standing guard', wave: 'Waving', strum: 'Playing the lute', offer: 'Holding out a sack' };
    function doing(id) { const n = agents.snapshot(id), a = n.job && n.job.action; if (n.animation.base === 'walk') return !a ? 'Walking' : a.type === 'work' ? 'Walking to work' : a.location ? 'Walking to ' + nameOf(a.location) : 'Walking'; return CLIPS[n.animation.action] || (a && a.type === 'wait' ? 'Waiting' : 'Standing'); }
    const stock = (el, inv) => { const rows = Object.entries(inv); el.replaceChildren(...(rows.length ? rows : [[null, '']]).map(([r, n]) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = r ? RES[r] : 'Nothing'; b.textContent = n; li.append(a, b); return li; })); };
    const set = (sel, text) => { const el = $(sel); if (el.textContent !== text) el.textContent = text; };
    function draw() {
      const t = sim.time(), v = sim.villager($('#who').value), s = store.status(), sum = sim.totals(); set('#clock', `Day ${t.day}, ${two(t.hour)}:${two(t.minute)}`); set('#phase', t.paused ? `${t.phase}, paused` : t.phase); set('#pause', t.paused ? 'Resume' : 'Pause'); $('#pause').setAttribute('aria-pressed', t.paused); document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === t.speed));
      set('#saved', s.message + (s.at && ['saved', 'loaded'].includes(s.state) ? ', ' + new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '')); $('#saved').dataset.state = s.state;
      set('#vJob', v.occupation); set('#vHome', v.homeLocationId ? nameOf(v.homeLocationId) : 'None'); set('#vWork', v.workplaceLocationId ? nameOf(v.workplaceLocationId) : 'None'); set('#vDoing', doing(v.id)); set('#vCoins', String(v.currency)); stock($('#vStock'), v.inventory);
      for (const k in v.needs) { set(`#n-${k} b`, v.needs[k].toFixed(1)); $(`#n-${k} i`).style.width = v.needs[k] + '%'; } stock($('#pStock'), sim.inventory($('#place').value)); stock($('#tStock'), sum.resources); set('#tCoins', String(sum.currency));
    }
    // Developer tools: the same operations a later system would use.
    const WHY = { unknown_owner: 'That owner cannot hold this', unknown_resource: 'Unknown resource', bad_quantity: 'Enter a whole number above 0', bad_value: 'Enter a number from 0 to 100', not_enough: 'Not enough to do that', same_owner: 'Choose two different owners', too_many: 'That is more than one owner can hold', unknown_need: 'Unknown need' };
    const tell = (r, done) => { set('#devSays', r.ok ? done : `Refused: ${WHY[r.reason] || r.reason}`); $('#devSays').dataset.ok = r.ok; draw(); }, number = sel => $(sel).value.trim() === '' ? NaN : Number($(sel).value);
    const act = kind => { const from = $('#devFrom').value, to = $('#devTo').value, what = $('#devWhat').value, n = number('#devCount'), item = `${n} ${what === 'currency' ? 'coins' : RES[what].toLowerCase()}`; if (kind === 'move') return tell(what === 'currency' ? sim.transferCurrency(from, to, n) : sim.transferResource(from, to, what, n), `Moved ${item} from ${nameOf(from)} to ${nameOf(to)}`); tell(kind === 'add' ? sim.addResource(to, what, n) : sim.removeResource(from, what, n), kind === 'add' ? `Created ${item} for ${nameOf(to)}` : `Removed ${item} from ${nameOf(from)}`); };
    $('#devMove').onclick = () => act('move'); $('#devAdd').onclick = () => act('add'); $('#devRemove').onclick = () => act('remove'); $('#devNeedSet').onclick = () => { const id = $('#who').value, need = $('#devNeed').value, n = number('#devLevel'); tell(sim.setNeed(id, need, n), `Set ${nameOf(id)}'s ${need} to ${n}`); };

    const asking = on => { $('#resetAsk').hidden = !on; $('#simReset').hidden = on; }, toggle = (on = panel.hidden) => { panel.hidden = !on; $('#simOpen').setAttribute('aria-expanded', on); asking(false); if (on) draw(); return on; }, pause = () => { sim.configure({ paused: !sim.time().paused }); draw(); };
    $('#pause').onclick = e => { pause(); e.currentTarget.blur(); }; $('#simSave').onclick = () => { scheduler.sync(); store.save(true); draw(); }; $('#simReset').onclick = () => { asking(true); $('#resetNo').focus(); }; $('#resetNo').onclick = () => { asking(false); $('#simReset').focus(); }; $('#resetYes').onclick = () => { sim.reset(); store.save(true); asking(false); draw(); }; $('#simClose').onclick = () => { toggle(false); $('#simOpen').focus(); }; $('#who').onchange = $('#place').onchange = draw;
    return { toggle, pause, draw, get open() { return !panel.hidden; }, tick(dt) { since += dt; if (since < 0.25 || panel.hidden) return; since = 0; draw(); } };
  }
  return { create };
})();
