// Build with ./build_wasm.sh --node, then run node test/test_analyze.cjs.
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const GameModule = require('./game-node.js');

async function main() {
  // Reuse the hanchan gate's deterministic human policy and SAB driver.
  execFileSync(process.execPath, [path.join(__dirname, 'test_hanchan.cjs'), '42', '0'],
    {stdio:'inherit'});
  const log = fs.readFileSync(path.join(__dirname, 'test-hanchan-log.jsonl'), 'utf8');
  const events = log.trim().split('\n').map(JSON.parse);
  const mod = await GameModule({});
  const analyze = (pos, ref = 1) => JSON.parse(mod.ccall('analyze_position',
    'string', ['string','number','number'], [log, pos, ref]));
  assert.equal(analyze(-1).ok, false);
  assert.equal(analyze(events.length).ok, false);
  const stats = {bot:0, matches:0, mismatches:0, human:0, evaluated:0, reachRows:0};
  const actions = {};
  let declarations = 0;
  let known = false;
  for (const [pos, e] of events.entries()) {
    if (!['dahai','reach','nukidora','ankan','kakan'].includes(e.type) &&
        !(e.type === 'hora' && e.actor === e.target)) {
      if (e.type === 'hora' || pos === 2) assert.equal(analyze(pos).ok, false);
      continue;
    }
    const r = analyze(pos);
    assert.equal(r.ok, true, 'pos ' + pos + ': ' + r.error);
    assert.equal(r.seat, e.actor);
    const pai = e.type === 'reach' ? events[pos+1].pai :
      e.type === 'nukidora' ? 'N' : e.type === 'ankan' ? e.consumed[0] : e.pai;
    assert.deepEqual(r.actual, {type:e.type, pai}, 'actual at ' + pos);
    // Reach and its dahai encode a single onDraw action. Check BOTH
    // positions against the declaration and its exact physical tile.
    const declaration = e.type === 'dahai' && events[pos-1].type === 'reach';
    const type = declaration ? 'reach' : e.type;
    if (e.actor !== 0) {
      stats.bot++;
      if (declaration) declarations++;
      else actions[type] = (actions[type] || 0) + 1;
      if (r.botAction.type === type && r.botAction.pai === pai) stats.matches++;
      else {
        stats.mismatches++;
        console.error({pos, expected:{type,pai}, botAction:r.botAction, note:r.note});
      }
    } else stats.human++;

    const rows = r.candidates;
    if (rows.length) stats.evaluated++;
    else assert.ok(r.note, 'missing bypass reason at ' + pos);
    for (const [i,c] of rows.entries()) {
      assert.ok(['dahai','reach'].includes(c.action) && typeof c.pai === 'string' &&
        typeof c.eligible === 'boolean' && [c.value,c.A,c.L,c.winProb].every(Number.isFinite),
        'invalid row at ' + pos);
      if (c.action === 'reach') stats.reachRows++;
      // Selector ranks eligible rows first, then descending V in each group.
      if (i) {
        const prev = rows[i-1];
        assert.ok(prev.eligible === c.eligible ? prev.value >= c.value : prev.eligible,
          'incorrect order at ' + pos);
      }
    }
    if (pos === 19) {
      assert.equal(rows.slice(0,3).length, 3);
      assert.equal(rows[0].pai, '6p');
      known = true;
    }
  }
  console.log('oracle', JSON.stringify(stats), 'bot actions', JSON.stringify(actions),
    'additional declaration discards', declarations);
  assert.ok(known && stats.human && stats.bot && stats.reachRows);
  assert.equal(stats.mismatches, 0);

  // Bulk mode (ref=0) skips the high-shanten reference evaluation:
  // find a reference-evaluated position and check it comes back
  // candidate-less with the bypass flag instead.
  let refPos = -1;
  for (const [pos, e] of events.entries()) {
    if (e.actor === 0 && e.type === 'dahai') {
      const r = analyze(pos, 0);
      if (r.bypass && !r.candidates.length) { refPos = pos; break; }
    }
  }
  assert.ok(refPos >= 0, 'a bypass position exists for ref=0 check');
  const skipped = analyze(refPos, 0);
  assert.equal(skipped.reference, false);
  assert.ok(skipped.note.includes('単独解析'), 'ref=0 note: ' + skipped.note);

  // Furiten states per kyoku: shape and alignment.
  const furiten = (l, start) => JSON.parse(mod.ccall('furiten_states',
    'string', ['string','number'], [l, start]));
  events.forEach((e, i) => {
    if (e.type !== 'start_kyoku') return;
    const r = furiten(log, i);
    assert.equal(r.ok, true, 'furiten at ' + i + ': ' + r.error);
    assert.equal(r.start, i);
    assert.ok(r.states.length > 10, 'furiten states cover the kyoku');
    for (const st of r.states) {
      assert.equal(st.length, 3);
      for (const seat of st)
        assert.ok(seat.length === 3 && seat.every(x => typeof x === 'boolean'),
          'furiten seat shape');
    }
  });
  // Synthetic furiten: seat 0 waits on P with a yakuhai triplet.
  const ready13 = ['1p','2p','3p','4s','5sr','6s','7s','8s','9s','E','E','E','P'];
  const filler1 = ['P','1m','9m','1p','3p','4p','6s','7s','9s','S','W','N','F'];
  const filler2 = ['2p','3p','4p','5p','6p','7p','8p','9p','2s','3s','4s','5s','6s'];
  const startKyoku = {type:'start_kyoku', oya:0, bakaze:'E', honba:0,
    kyotaku:0, scores:[35000,35000,35000], dora_marker:'2p',
    tehai:[ready13, filler1, filler2]};
  const mkLog = evs => evs.map(e => JSON.stringify(e)).join('\n') + '\n';
  // Temporary furiten: seat 1 discards the wait tile P.
  let r = furiten(mkLog([startKyoku,
    {type:'tsumo',actor:1,pai:'C'}, {type:'dahai',actor:1,pai:'P'}]), 0);
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.states[1][0], [false,false,false], 'no furiten before the pass');
  assert.deepEqual(r.states[2][0], [false,true,false], 'temporary furiten after passing P');
  // River furiten: seat 0 discards its own wait tile.
  r = furiten(mkLog([startKyoku,
    {type:'tsumo',actor:0,pai:'P'}, {type:'dahai',actor:0,pai:'P',tsumogiri:true}]), 0);
  assert.deepEqual(r.states[2][0], [true,false,false], 'river furiten');
  // Riichi furiten: pass after riichi acceptance is permanent.
  r = furiten(mkLog([startKyoku,
    {type:'tsumo',actor:0,pai:'C'}, {type:'reach',actor:0},
    {type:'dahai',actor:0,pai:'C'}, {type:'reach_accepted',actor:0},
    {type:'tsumo',actor:1,pai:'C'}, {type:'dahai',actor:1,pai:'P'}]), 0);
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.states[6][0], [false,false,true], 'riichi furiten');
  console.log('ANALYSIS TEST PASSED');
}
main().catch(err => { console.error(err); process.exitCode = 1; });
