import { useEffect, useRef } from 'react';
import { isCounted, isMine } from '../counting';
import { LARGE_LAYOUT_IDS, LAYOUTS, REGULAR_LAYOUT_IDS, type LayoutId } from '../engine/layouts';
import { REGULAR_MODES, type RegularMode } from '../game/game';
import type { OfflineState } from '../pwa';
import { MATERIALS, TABLES, TILE_SETS, type Settings as Values } from '../storage/schema';
import { THEMES } from '../themes';
import { Dialog } from './Dialog';
import { Icon } from './icons';
import { LayoutSketch } from './LayoutSketch';
import { TileArt } from './Tile';
import { LAYOUT_NAMES, MATERIAL_NAMES, MODE_NAMES, TABLE_NAMES } from './words';

const OFFLINE: Record<OfflineState, string> = {
  ready: 'Ready. You can play without an internet connection.',
  update: 'Ready. A newer version is waiting.',
  saving: 'The game is ready to play offline. Stay online a little longer to save the other tile sets too.',
  preparing: 'Getting ready. Stay online for a moment.',
  unsupported: 'Not available in this browser or at this address.',
};

const DEALS: Record<RegularMode, string> = {
  relaxed: 'Plenty of matches to see, and it is hard to get stuck. Always solvable.',
  solvable: 'Always solvable, though some choices can lead to a dead end.',
  challenging: 'Fewer matches at a time, and the order you take them matters more. Always solvable.',
  random: 'Dealt by pure chance. Some boards need a shuffle.',
};

interface SettingsProps {
  values: Values;
  offline: OfflineState;
  onChange: (patch: Partial<Values>) => void;
  onVolumePreview: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  /** Why the last save or restore of a backup did not work. */
  backupProblem: string | null;
  onUpdate: () => void;
  onClose: () => void;
}

export function Settings({ values, offline, onChange, onVolumePreview, onExport, onImport, backupProblem, onUpdate, onClose }: SettingsProps) {
  const file = useRef<HTMLInputElement>(null);
  const problem = useRef<HTMLParagraphElement>(null);
  useEffect(() => void problem.current?.scrollIntoView({ block: 'nearest' }), [backupProblem]);
  const toggle = (key: 'cornerLabels' | 'birdNames' | 'showTimer' | 'highlight' | 'muted', label: string, hint: string, inverted = false) => (
    <label className="switch">
      <span><strong>{label}</strong><small>{hint}</small></span>
      <input type="checkbox" role="switch" checked={values[key] !== inverted} onChange={(e) => onChange({ [key]: e.target.checked !== inverted })} />
    </label>
  );
  return (
    <Dialog title="Settings" onClose={onClose}>
      <fieldset>
        <legend>Tile set</legend>
        <div className="tile-sets">
          {TILE_SETS.map((id) => {
            const theme = THEMES[id];
            return (
              <label key={id} className="tile-set">
                <span className="tile-set-art" aria-hidden="true">
                  {theme.preview.map((face) => <span key={face}><TileArt theme={theme} material={values.material} face={face} labels={values.cornerLabels} names={values.birdNames} /></span>)}
                </span>
                <span className="tile-set-name">
                  <input type="radio" name="tile-set" value={id} checked={id === values.tileSet} onChange={() => onChange({ tileSet: id })} />
                  <strong>{theme.name}</strong>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Tiles made of</legend>
        <div className="tile-sets layouts materials">
          {MATERIALS.map((id) => (
            <label key={id} className="tile-set">
              <span className="tile-set-art" aria-hidden="true">
                <span><TileArt theme={THEMES[values.tileSet]} material={id} face={THEMES[values.tileSet].preview[0]!} labels={values.cornerLabels} names={values.birdNames} /></span>
              </span>
              <span className="tile-set-name">
                <input type="radio" name="material" value={id} checked={id === values.material} onChange={() => onChange({ material: id })} />
                <strong>{MATERIAL_NAMES[id]}</strong>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Table color</legend>
        <div className="tile-sets layouts">
          {TABLES.map((id) => (
            <label key={id} className="tile-set">
              <span className="swatch" data-table={id} aria-hidden="true" />
              <span className="tile-set-name">
                <input type="radio" name="table" value={id} checked={id === values.table} onChange={() => onChange({ table: id })} />
                <strong>{TABLE_NAMES[id]}</strong>
              </span>
            </label>
          ))}
        </div>
        <p className="note">Change the tiles and the table whenever you like. Your board, clock and records stay just as they are.</p>
      </fieldset>
      <fieldset>
        <legend>Board layout</legend>
        <div className="tile-sets layouts">
          {REGULAR_LAYOUT_IDS.map((id) => (
            <LayoutChoice key={id} id={id} group="layout" checked={id === values.futureLayout} onChoose={() => onChange({ futureLayout: id })} />
          ))}
        </div>
        <p className="note">This applies to your next regular game. The Daily Game is always the Turtle.</p>
      </fieldset>
      <fieldset>
        <legend>Big Game layout</legend>
        <div className="tile-sets layouts">
          {LARGE_LAYOUT_IDS.map((id) => (
            <LayoutChoice key={id} id={id} group="large-layout" checked={id === values.futureLarge} onChoose={() => onChange({ futureLarge: id })} />
          ))}
        </div>
        <p className="note">The Big Game has 288 tiles, two full sets, and its own saved place. The Great Turtle is the gentler board and the Great Pyramid the harder one. This applies to your next Big Game.</p>
      </fieldset>
      <fieldset>
        <legend>Kind of game</legend>
        {REGULAR_MODES.map((value) => (
          <label key={value} className="choice">
            <input type="radio" name="deals" value={value} checked={values.futureDeals === value} onChange={() => onChange({ futureDeals: value })} />
            <span><strong>{MODE_NAMES[value]}</strong><small>{DEALS[value]}</small></span>
          </label>
        ))}
        <p className="note">This applies to your next regular game or Big Game. The board you have open stays as it is.</p>
      </fieldset>
      <fieldset>
        <legend>Board</legend>
        {toggle('cornerLabels', 'Corner labels', 'Show numbers and letters on traditional tiles, and family names on road signs and birds.')}
        {THEMES[values.tileSet].named && toggle('birdNames', 'Bird names', 'Carve each name on its tile, and show the full name of the bird you choose beside the board.')}
        {toggle('highlight', 'Highlight', 'Dim the tiles that are blocked.')}
        {toggle('showTimer', 'Show the clock', 'It keeps time for your records even when hidden.')}
      </fieldset>
      <fieldset>
        <legend>Sound</legend>
        {toggle('muted', 'Sound', 'Soft clicks for tiles and a chime when you win.', true)}
        <label className="slider">
          <strong>Volume</strong>
          <input
            type="range" min="0" max="100" step="5" value={Math.round(values.volume * 100)}
            aria-valuetext={`${Math.round(values.volume * 100)} percent`}
            onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
            onPointerUp={onVolumePreview}
            onKeyUp={onVolumePreview}
          />
        </label>
      </fieldset>
      <fieldset>
        <legend>Backup</legend>
        <p>Your games, statistics and settings are kept only in this browser on this device. Clearing the browser's site data can erase them. Save a backup to keep them safe or to move to another device.</p>
        <div className="button-row">
          <button type="button" className="button" onClick={onExport}><Icon name="download" />Save a Backup</button>
          <button type="button" className="button" onClick={() => file.current!.click()}><Icon name="upload" />Restore a Backup</button>
        </div>
        <input
          ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = '';
            if (picked) onImport(picked);
          }}
        />
        {backupProblem && <p ref={problem} className="problem" role="alert">{backupProblem}</p>}
      </fieldset>
      <fieldset>
        <legend>Playing offline</legend>
        <p>{OFFLINE[offline]}</p>
        {offline === 'update' && <button type="button" className="button" onClick={onUpdate}>Update Now</button>}
      </fieldset>
      {isCounted() && (
        <fieldset>
          <legend>Privacy</legend>
          <p>The maker of this game can see how often it is opened, about how many people play, how many games are started and won, and the fastest times. It never asks for or sends your name, and nothing it sends says who you are. To count players, this browser remembers the day you last opened the game and sends only how many days ago that was. Games you play offline are not counted.</p>
          {isMine() && <p><strong>This device is marked as yours.</strong> Its games count under You on your scoreboard.</p>}
        </fieldset>
      )}
    </Dialog>
  );
}

function LayoutChoice({ id, group, checked, onChoose }: { id: LayoutId; group: string; checked: boolean; onChoose: () => void }) {
  return (
    <label className="tile-set">
      <LayoutSketch layout={LAYOUTS[id]} />
      <span className="tile-set-name">
        <input type="radio" name={group} value={id} checked={checked} onChange={onChoose} />
        <strong>{LAYOUT_NAMES[id]}</strong>
      </span>
    </label>
  );
}
