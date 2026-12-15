// Learn more: https://docs.expo.dev/guides/customizing-metro/
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * ECharts → zrender importa `tslib`. Metro resuelve el wrapper ESM
 * (tslib/modules/index.js), que hace `import tslib from '../tslib.js'` y en
 * React Native ese default llega `undefined`:
 *   TypeError: Cannot read property '__extends' of undefined
 * Se fuerza la versión ES6 de tslib, que exporta cada helper por nombre.
 */
const TSLIB_ES6 = path.join(__dirname, 'node_modules/tslib/tslib.es6.js');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'tslib') {
    return { type: 'sourceFile', filePath: TSLIB_ES6 };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
