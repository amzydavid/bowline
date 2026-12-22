import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const source = await readFile(new URL('../pose-quality.js', import.meta.url), 'utf8');
const checks = `
const good = {x:.4,y:.5,visibility:.9,presence:.9};
assert.equal(pointIsUsable(good), true);
assert.equal(pointIsUsable({...good,visibility:.6}), false);
assert.equal(pointIsUsable({...good,presence:.3}), false);
assert.equal(pointIsUsable({...good,x:-.01}), false);
assert.equal(pointIsUsable({...good,y:1.01}), false);
assert.equal(pointIsUsable({...good,x:NaN}), false);
assert.equal(pointIsUsable({x:.4,y:.5}), false, 'unknown visibility is not treated as confidence 1');
assert.equal(pointIsUsable({x:.4,y:.5,visibility:.9}), true, 'presence is optional in the SDK output');
assert.equal(pointIsUsable(null), false);
console.log('PASS: confidence cutoff, optional presence, missing confidence, finite and in-frame coordinates');
`;
runInNewContext(source.replaceAll('export ', '') + checks, {assert, console});
