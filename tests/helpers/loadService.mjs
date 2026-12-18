import assert from 'node:assert/strict';
import { transformFileSync } from '@babel/core';
import { fileURLToPath } from 'node:url';

export function load(name, mocks) {
  const file = fileURLToPath(new URL('../../src/services/' + name + '.js', import.meta.url));
  const { code } = transformFileSync(file, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  new Function('exports', 'require', code)(exports, (key) => {
    assert.ok(Object.hasOwn(mocks, key), key);
    return mocks[key];
  });
  return exports;
}
