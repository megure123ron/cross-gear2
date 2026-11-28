import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  abilitySeType, clampVol, nextSoundMode, parseBgmStyle, parseSoundMode, playAbilitySe, playGachaSe, playSe,
  setBgmScene, setBgmStyle, setBgmVol, setSeVol, setSoundMode, soundLabel,
} from '../src/ui/audio.ts';

test('sound mode, bgm style, volume clamping, and ability SE mapping', () => {
  assert.equal(parseSoundMode(null), 'on');
  assert.equal(parseSoundMode('invalid'), 'on');
  assert.equal(parseSoundMode('se'), 'se');
  assert.equal(nextSoundMode('on'), 'se');
  assert.equal(nextSoundMode('se'), 'off');
  assert.equal(nextSoundMode('off'), 'on');
  assert.equal(soundLabel('on'), 'BGM+SE');
  assert.equal(soundLabel('se'), 'SEのみ');
  assert.equal(soundLabel('off'), 'OFF');

  assert.equal(parseBgmStyle(null), 'auto');
  assert.equal(parseBgmStyle('battle'), 'battle');
  assert.equal(parseBgmStyle('koto'), 'koto');
  assert.equal(parseBgmStyle('unknown'), 'auto');
  assert.equal(clampVol(-10, 50), 0);
  assert.equal(clampVol(150, 50), 100);
  assert.equal(clampVol('NaN', 70), 70);
  assert.equal(clampVol(65.4, 70), 65);

  assert.equal(abilitySeType('fusion'), 'fusion');
  assert.equal(abilitySeType('royal_rush'), 'fire');
  assert.equal(abilitySeType('side_shift'), 'ice');
  assert.equal(abilitySeType('cross_move'), 'ice');
  assert.equal(abilitySeType('dragon_strike'), 'bolt');
  assert.equal(abilitySeType('double_jump_plus'), 'bolt');
  assert.equal(abilitySeType('wall'), 'cast');
});

test('audio playback and setters are safe no-ops in non-browser Node environments', () => {
  setSoundMode('on');
  setBgmStyle('battle');
  setBgmVol(55);
  setSeVol(85);
  setBgmScene('menu');
  setBgmScene('battle');
  playSe('place');
  playAbilitySe('fusion');
  playGachaSe('SSR');
  setBgmScene('none');
});
