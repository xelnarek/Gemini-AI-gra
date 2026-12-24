import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeTensionLighting,
  getCameraPreset,
  getThemeScenePalette,
} from './noir-scene-config';

test('getThemeScenePalette returns distinct lighting per theme', () => {
  const prl = getThemeScenePalette('prl');
  const cyber = getThemeScenePalette('cyber');
  const horror = getThemeScenePalette('horror');
  assert.notEqual(prl.rimHex, cyber.rimHex);
  assert.notEqual(prl.lampShadeHex, horror.lampShadeHex);
});

test('getCameraPreset returns valid 3D vectors for every stage', () => {
  for (const stage of ['home', 'solo_akta', 'solo_podejrzani', 'solo_werdykt', 'pass_play', 'multi', 'court', 'finale'] as const) {
    const p = getCameraPreset(stage);
    assert.equal(p.pos.length, 3);
    assert.equal(p.target.length, 3);
    assert.ok(p.fov >= 32 && p.fov <= 55);
  }
});

test('computeTensionLighting intensifies flicker and red thread glow smoothly', () => {
  const calm = computeTensionLighting(15);
  const panic = computeTensionLighting(95);
  assert.ok(panic.flickerStrength > calm.flickerStrength);
  assert.ok(panic.threadEmissiveIntensity > calm.threadEmissiveIntensity);
  assert.ok(panic.dustSpeedScale > calm.dustSpeedScale);
});
