import React, { useCallback, useEffect, useState } from 'react';
import {
  BROWSER_TOKENS, BMono, V2_THEMES, VET_TIERS,
  CompareHeader, LevelMeter, SquarePicker, ControlRow, CalcSteps,
  clampInt, accuracyColor, TEAL, GREEN, ORANGE, RED,
} from '@units-core';
import {
  VET_CRIT, MIN_HIT, MIN_CRIT, ARMOR_MARGIN, DMG_MUL, KINDS,
  TARGETS, SIDES, WEAPONS, rowsFor, critOdds, effectShare,
  TERRAIN_TIMER, TERRAINS, MOVEMENTS, within,
} from './critTables.js';

const VET_COLORS = [RED, ORANGE, `color-mix(in srgb, ${ORANGE}, ${GREEN})`, GREEN, TEAL];

// 0.153 → '15.3%', 0.0009 → '0.09%'.
export function pct(p) {
  if (!p) return '0%';
  return `${parseFloat((p * 100).toPrecision(3))}%`;
}
const oneIn = p => (p > 0 ? `1 in ${p >= 0.1 ? (1 / p).toFixed(1).replace(/\.0$/, '') : Math.round(1 / p)}` : '—');
const dur = s => (s == null ? 'instant' : `${s} s`);
// 40 → '40 s', 750 → '12.5 min', 9000 → '2.5 h'.
const span = sec => (sec < 90 ? `${Math.round(sec)} s`
  : sec < 5400 ? `${parseFloat((sec / 60).toFixed(sec < 600 ? 1 : 0))} min`
  : `${parseFloat((sec / 3600).toFixed(1))} h`);
// Average driving time to an event with chance p per terrain check.
const meanTime = p => (p > 0 ? `~${span(TERRAIN_TIMER / p)}` : '—');

function readState() {
  const p = new URLSearchParams(window.location.search);
  const pick = (key, list, dflt) => (list.some(x => x.key === p.get(key)) ? p.get(key) : dflt);
  return {
    hit:    clampInt(p.get('h'), MIN_HIT * 100, 100, 60),
    vet:    clampInt(p.get('v'), 0, 4, 0),
    target: pick('t', TARGETS, 'veh'),
    side:   pick('s', SIDES, 'F'),
    weapon: pick('w', WEAPONS, 'ap'),
    move:   pick('tm', MOVEMENTS, 'tracked'),
    terrain: pick('tt', TERRAINS, 'df'),
  };
}

function writeState(st) {
  const p = new URLSearchParams();
  p.set('h', st.hit);
  p.set('v', st.vet);
  p.set('t', st.target);
  p.set('s', st.side);
  if (st.weapon !== 'ap') p.set('w', st.weapon);
  if (st.move !== 'tracked') p.set('tm', st.move);
  if (st.terrain !== 'df') p.set('tt', st.terrain);
  history.replaceState(null, '', '?' + p.toString());
}

const groupLabel = s => ({ fontSize: 11, letterSpacing: '0.14em', color: s.dim });

// Final hit chance: a number box and a slider over 5..100 %.
function HitInput({ value, onChange, s }) {
  const [text, setText] = useState(String(value));
  useEffect(() => { setText(String(value)); }, [value]);
  const commit = raw => {
    const n = parseInt(raw, 10);
    if (Number.isFinite(n)) onChange(Math.min(100, Math.max(MIN_HIT * 100, n)));
    else setText(String(value));
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 260px', minWidth: 0 }}>
      <div style={groupLabel(s)} title="The shot's final hit chance, after range, veterancy, morale and the other modifiers (see the accuracy tool)">
        HIT CHANCE
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 38 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
          <input type="number" min={MIN_HIT * 100} max={100} value={text}
            aria-label="Hit chance in percent"
            onChange={e => { setText(e.target.value); const n = parseInt(e.target.value, 10); if (n >= MIN_HIT * 100 && n <= 100) onChange(n); }}
            onBlur={e => commit(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') commit(e.currentTarget.value); }}
            style={{
              ...BMono, width: '4.2ch', fontSize: 20, fontWeight: 700, textAlign: 'right',
              color: accuracyColor(value), background: 'transparent', border: 'none',
              borderBottom: `1px solid ${s.ruleStrong}`, padding: '0 2px', MozAppearance: 'textfield',
            }} />
          <span style={{ fontSize: 14, color: s.dim }}>%</span>
        </span>
        <input type="range" min={MIN_HIT * 100} max={100} value={value} aria-label="Hit chance slider"
          onChange={e => onChange(Number(e.target.value))}
          style={{ flex: 1, minWidth: 80, accentColor: 'var(--v2t-accent)' }} />
      </div>
    </div>
  );
}

// The d10 faces as ten cells, this row's filled.
function D10Strip({ lo, hi, color, s }) {
  return (
    <div aria-label={lo === hi ? `d10 ${lo}` : `d10 ${lo} to ${hi}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 2, width: 110 }}>
      {Array.from({ length: 10 }, (_, i) => {
        const on = i + 1 >= lo && i + 1 <= hi;
        return (
          <div key={i} style={{
            height: 14, fontSize: 8.5, lineHeight: '14px', textAlign: 'center',
            background: on ? color : 'transparent',
            border: `1px solid ${on ? color : s.rule}`,
            color: on ? s.bg : s.dim, fontWeight: on ? 700 : 400,
          }}>{i + 1}</div>
        );
      })}
    </div>
  );
}

function KindTag({ kind, s }) {
  const hot = kind === 'kill' || kind === 'dmg';
  return (
    <span style={{
      fontSize: 9, letterSpacing: '0.14em', padding: '1px 5px',
      border: `1px solid ${hot ? RED : s.ruleStrong}`, color: hot ? RED : s.dim,
    }}>{KINDS[kind]}</span>
  );
}

// The d10 rows of a table. cols: the three number columns, each
// { label, title, text(share), main }, where share is the row's d10 share;
// the main one is printed bold. noneText describes a row that does nothing.
function CritTable({ rows, cols, noneText, s }) {
  const head = { fontSize: 10, letterSpacing: '0.14em', color: s.dim };
  const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
  return (
    <div>
      <div className="crit-row crit-head" style={{ padding: '0 0 8px', borderBottom: `1px solid ${s.ruleStrong}` }}>
        <span style={head}>D10</span>
        <span style={head}>CRIT</span>
        <span style={head}>LASTS</span>
        {cols.map(c => <span key={c.label} style={{ ...head, ...num }} title={c.title}>{c.label}</span>)}
      </div>
      {rows.map(r => {
        const share = (r.hi - r.lo + 1) / 10;
        const off = !r.name;
        return (
          <div key={r.lo} className="crit-row" style={{
            padding: '10px 0', borderBottom: `1px solid ${s.rule}`, opacity: off ? 0.55 : 1,
          }}>
            <div className="crit-d10" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <D10Strip lo={r.lo} hi={r.hi} color={off ? s.dim : s.accent} s={s} />
              <span style={{ fontSize: 10, color: s.dim, letterSpacing: '0.08em' }}>
                {r.lo === r.hi ? r.lo : `${r.lo}–${r.hi}`} · {Math.round(share * 100)}%
              </span>
            </div>
            <div className="crit-name" style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span style={{ fontSize: 14, color: off ? s.dim : s.ink, fontWeight: off ? 400 : 600 }}>
                {r.name ?? 'No effect'}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 12, color: s.dim }}>
                {r.kinds.map(k => <KindTag key={k} kind={k} s={s} />)}
                <span>{off ? noneText : r.effect}</span>
              </span>
            </div>
            <span className="crit-num" data-label="LASTS" style={{ fontSize: 12, color: s.dim }}>{off ? '—' : dur(r.dur)}</span>
            {cols.map(c => (
              <span key={c.label} className="crit-num" data-label={c.label} style={{
                ...num, fontSize: c.main ? 15 : 13, fontWeight: c.main ? 700 : 400, color: c.main && !off ? s.ink : s.dim,
              }}>{off && c.skipNone ? '—' : c.text(share)}</span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// A row of headline figures: [{ label, value, sub, big }].
function Figures({ items, t }) {
  return items.map(it => (
    <div key={it.label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 11, letterSpacing: '0.14em', color: t.dim }}>{it.label}</span>
      <span style={{ fontSize: it.big ? 'clamp(28px, 6vw, 40px)' : 22, fontWeight: 700, lineHeight: 1, color: it.big ? t.accent2 : t.ink }}>{it.value}</span>
      <span style={{ fontSize: 11, color: t.dimmer }}>{it.sub}</span>
    </div>
  ));
}

const panel = s => ({ background: s.bg, border: `1px solid ${s.rule}`, padding: '14px 20px', color: s.ink, display: 'flex', flexDirection: 'column', gap: 12 });
const panelTitle = s => ({ fontSize: 12, letterSpacing: '0.14em', color: s.accent });

// Terrain crits of a moving vehicle: pick its movement type and the terrain.
function TerrainSection({ move, terrain, onMove, onTerrain, s, t }) {
  const mv = MOVEMENTS.find(x => x.key === move);
  const tr = TERRAINS.find(x => x.key === terrain);
  const any = tr.p * effectShare(mv.rows);
  const moveCells = MOVEMENTS.map(x => ({
    key: x.key, name: x.name, value: pct(tr.p * effectShare(x.rows)), color: s.accent,
    title: `${x.long}\nChance of a terrain crit effect per ${TERRAIN_TIMER} s check in ${tr.long.toLowerCase()}`,
  }));
  const terrainCells = TERRAINS.map(x => ({
    key: x.key, name: x.name, value: pct(x.p * effectShare(mv.rows)), color: s.accent,
    title: `${x.long}: ${pct(x.p)} chance of a crit per check\nChance of an effect per ${TERRAIN_TIMER} s check, ${mv.name.toLowerCase()}`,
  }));
  const cols = [
    { label: 'PER CHECK', title: `Chance per ${TERRAIN_TIMER} s check`, text: sh => pct(tr.p * sh), main: true },
    { label: 'PER MINUTE', title: 'Chance of at least one in a minute of driving in this terrain', text: sh => pct(within(tr.p * sh, 60)) },
    { label: 'EVERY', title: 'Average driving time in this terrain per such crit', text: sh => meanTime(tr.p * sh), skipNone: true },
  ];
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', borderBottom: `2px solid ${t.ruleStrong}`, paddingBottom: 10, marginTop: 12 }}>
        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.18em' }}>TERRAIN CRITS</span>
        <span style={{ fontSize: 12, letterSpacing: '0.12em', color: t.dimmer }}>MOVING VEHICLES · ROLLED ON A TIMER</span>
      </div>

      <div style={{ background: s.bg, borderTop: `2px solid ${s.accent}`, padding: 16, color: s.ink }}>
        <ControlRow>
          <SquarePicker label="MOVEMENT · EFFECT PER CHECK" cells={moveCells} value={move} onChange={onMove} width={70} s={s} />
          <SquarePicker label="TERRAIN · EFFECT PER CHECK" cells={terrainCells} value={terrain} onChange={onTerrain} width={70} s={s} />
        </ControlRow>
      </div>

      <div style={{
        background: t.surface, border: `1px solid ${t.rule}`, padding: '16px 20px',
        display: 'flex', gap: '16px 40px', flexWrap: 'wrap', alignItems: 'center',
      }}>
        <Figures t={t} items={[
          { label: 'EFFECT PER CHECK', value: pct(any), sub: oneIn(any), big: true },
          { label: 'IN A MINUTE', value: pct(within(any, 60)), sub: `${60 / TERRAIN_TIMER} checks` },
          { label: 'IN 5 MINUTES', value: pct(within(any, 300)), sub: `${300 / TERRAIN_TIMER} checks` },
          { label: 'ONE EVERY', value: meanTime(any).slice(1), sub: 'of driving, on average' },
        ]} />
        <div style={{ flex: '1 1 260px', fontSize: 12, lineHeight: 1.6, color: t.dim, minWidth: 0 }}>
          While it moves in {tr.long.replace(/ \(.*\)$/, '').toLowerCase()}, a vehicle makes a check every {TERRAIN_TIMER} s:
          {' '}{pct(tr.p)} of checks crit, and the d10 below picks the effect. Changing terrain restarts the countdown.
          A stopped vehicle makes no checks.
        </div>
      </div>

      <div style={panel(s)}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <span style={panelTitle(s)}>D10 TERRAIN TABLE · {mv.name} · {tr.name}</span>
          <span style={{ fontSize: 11, color: s.dim }}>{mv.long} · {tr.long}</span>
        </div>
        <CritTable rows={mv.rows} cols={cols} noneText="nothing happens" s={s} />
      </div>
    </>
  );
}

// What the crit itself does to the shot's damage, whatever the d10 gives.
function DamageNote({ weapon, side, odds, s }) {
  const sideName = SIDES.find(x => x.key === side).name.toLowerCase();
  if (weapon === 'other') {
    return (
      <span>Every crit does <b style={{ color: s.ink }}>×{DMG_MUL} damage</b> on that shot.</span>
    );
  }
  return (
    <span>
      Every crit strips <b style={{ color: s.ink }}>1 armour level</b> from the {sideName}
      {odds.twoLevels > 0
        ? <>, or <b style={{ color: s.ink }}>2 levels</b> on {pct(odds.twoLevels)} of crits (when the crit margin passes {ARMOR_MARGIN})</>
        : <> (2 levels needs a crit chance per shot over {pct(ARMOR_MARGIN)}, which this isn't)</>}.
      It stops at −1, one step under 0; a side already at −1 loses nothing.
    </span>
  );
}

export function CritsApp() {
  const t = BROWSER_TOKENS;
  const s = V2_THEMES.tactical;
  const [st, setSt] = useState(readState);
  useEffect(() => { writeState(st); }, [st]);
  const update = useCallback(patch => setSt(prev => ({ ...prev, ...patch })), []);

  const odds = critOdds(st.hit / 100, st.vet);
  const target = TARGETS.find(x => x.key === st.target);
  const rows = rowsFor(st.target, st.side);
  const anyShare = effectShare(rows);
  const vetName = VET_TIERS[st.vet].name;

  const vets = VET_TIERS.map((v, i) => ({
    name: v.name, color: VET_COLORS[i],
    title: `${v.name}: ${pct(VET_CRIT[i])} of hits crit (MargeDeReussite_Critique ${VET_CRIT[i]})`,
  }));
  const targetCells = TARGETS.map(x => {
    const share = effectShare(rowsFor(x.key, st.side));
    return {
      key: x.key, name: x.name, value: x.table ? pct(odds.landed * share) : '—',
      color: x.table && share ? s.accent : s.dim, title: `${x.long}\nChance of a crit effect per hit on the ${SIDES.find(y => y.key === st.side).name.toLowerCase()}`,
    };
  });
  const sideCells = SIDES.map(x => {
    const share = effectShare(rowsFor(st.target, x.key));
    return {
      key: x.key, name: x.name, value: pct(odds.landed * share),
      color: share ? s.accent : s.dim, title: `${x.title}\nChance of a crit effect per hit`,
    };
  });
  const weaponCells = WEAPONS.map(x => ({
    key: x.key, name: x.name, value: x.key === 'ap' ? '−1 AV' : `×${DMG_MUL}`, color: s.accent, title: x.title,
  }));

  const steps = [
    { label: 'Hit chance', val: pct(odds.hit), res: '' },
    { label: `× ${vetName} crit factor`, val: `×${odds.factor}`, res: pct(odds.raw) },
    { label: `Floor (MinimalCritProbability)`, val: `≥ ${pct(MIN_CRIT)}`, res: odds.floored ? pct(odds.fired) : 'not reached' },
    { label: 'Crit chance per shot fired', val: '', res: pct(odds.fired) },
    { label: '÷ hit chance', val: `÷${pct(odds.hit)}`, res: pct(odds.landed) },
  ];

  const hitCols = [
    { label: 'PER HIT', title: 'Chance per shot that hits the target', text: sh => pct(odds.landed * sh), main: true },
    { label: 'PER SHOT', title: 'Chance per shot fired, hit or miss', text: sh => pct(odds.fired * sh) },
    { label: 'EVERY', title: 'On average, hits per such crit', text: sh => oneIn(odds.landed * sh), skipNone: true },
  ];

  let emptyReason = null;
  if (!target.table) emptyReason = 'Infantry has no hit table. A crit still changes the damage, but rolls no effect.';
  else if (st.side === 'T') emptyReason = 'No stock unit has a top table. A crit on the top still changes the damage, but rolls no effect.';

  return (
    <div style={{ ...BMono, width: '100%', height: '100%', overflowY: 'auto', background: t.bg, color: t.ink }}>
      <div className="cmp-page" style={{ maxWidth: 1240, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

        <CompareHeader name="CRITS" subtitle="CRITICAL HITS · CHANCE AND EFFECTS" />

        {/* Inputs */}
        <div style={{ background: s.bg, borderTop: `2px solid ${s.accent}`, padding: 16, color: s.ink, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <ControlRow>
            <HitInput value={st.hit} onChange={hit => update({ hit })} s={s} />
            <LevelMeter label="SHOOTER VETERANCY" levels={vets} value={st.vet} onChange={vet => update({ vet })} s={s} />
            <SquarePicker label="WEAPON" cells={weaponCells} value={st.weapon} onChange={weapon => update({ weapon })} width={58} s={s} />
          </ControlRow>
          <ControlRow>
            <SquarePicker label="TARGET · EFFECT CHANCE PER HIT" cells={targetCells} value={st.target} onChange={target => update({ target })} width={70} s={s} />
            <SquarePicker label="SIDE HIT" cells={sideCells} value={st.side} onChange={side => update({ side })} width={58} s={s} />
          </ControlRow>
        </div>

        {/* Headline */}
        <div style={{
          background: t.surface, border: `1px solid ${t.rule}`, padding: '16px 20px',
          display: 'flex', gap: '16px 40px', flexWrap: 'wrap', alignItems: 'center',
        }}>
          <Figures t={t} items={[
            ['CRIT PER HIT', odds.landed, true],
            ['CRIT PER SHOT FIRED', odds.fired],
            ['EFFECT PER HIT', odds.landed * anyShare],
            ['EFFECT PER SHOT FIRED', odds.fired * anyShare],
          ].map(([label, p, big]) => ({ label, value: pct(p), sub: oneIn(p), big }))} />
          <div style={{ flex: '1 1 260px', fontSize: 12, lineHeight: 1.6, color: t.dim, minWidth: 0 }}>
            {odds.floored
              ? <>At a {pct(odds.hit)} hit chance the 1 % floor applies, so {pct(odds.landed)} of hits crit instead of the {vetName.toLowerCase()} rate of {pct(odds.factor)}.</>
              : <>At {vetName.toLowerCase()}, {pct(odds.factor)} of hits crit at any hit chance down to {pct(MIN_CRIT / odds.factor)}.</>}
            {' '}<DamageNote weapon={st.weapon} side={st.side} odds={odds} s={{ ink: t.ink }} />
          </div>
        </div>

        {/* Effect table */}
        <div style={panel(s)}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <span style={panelTitle(s)}>
              D10 EFFECT TABLE · {target.name} · {SIDES.find(x => x.key === st.side).name}
            </span>
            <span style={{ fontSize: 11, color: s.dim }}>{target.long}</span>
          </div>
          {emptyReason
            ? <div style={{ fontSize: 13, color: s.dim, padding: '8px 0' }}>{emptyReason}</div>
            : <CritTable rows={rows} cols={hitCols} noneText="only the damage change applies" s={s} />}
        </div>

        <div style={{ maxWidth: 560 }}>
          <CalcSteps title="CRIT CALCULATION" steps={steps} s={s}
            total={{ label: 'CRIT CHANCE PER HIT', text: pct(odds.landed), color: t.accent2 }} />
        </div>

        <TerrainSection move={st.move} terrain={st.terrain} s={s} t={t}
          onMove={move => update({ move })} onTerrain={terrain => update({ terrain })} />

        <div style={{ fontSize: 11, lineHeight: 1.7, color: t.dimmer, letterSpacing: '0.04em', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div>
            crit per shot = max(hit × factor, {MIN_CRIT}); crit per hit = crit per shot ÷ hit. The hit and the crit come from one
            roll, so a crit is always a hit. Only aimed (direct) fire can crit. The hit chance here is the final one, after
            range, veterancy, morale, movement and the other modifiers; the accuracy tool computes it. Above the floor, those
            cancel out of the crit chance per hit, leaving the shooter's veterancy factor
            ({VET_CRIT.map((f, i) => `${VET_TIERS[i].label} ${pct(f)}`).join(', ')}).
          </div>
          <div>
            On a crit a d10 picks an effect from the target's table for the side hit. Effects with a duration wear off
            after it; the rest are instant.
          </div>
          <div>
            Terrain crits only happen in forests, hedged farmland and swamps; other terrain makes no checks. Only tracked
            vehicles, trucks and wheeled vehicles have terrain tables. Chances per minute assume the vehicle keeps moving in the same terrain.
          </div>
          <div>Source: static analysis of WarGame3.exe build 131544; not checked in play.</div>
        </div>
      </div>
    </div>
  );
}
