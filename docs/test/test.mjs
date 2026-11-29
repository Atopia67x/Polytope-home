/**
 * 文件: test/test.mjs
 * 测试 js/math/polytope/geometry.js
 *      js/math/polytope/symmetry.js
 * 
 * 运行:
 *   node test/test.mjs
 */

import {
  RED, BLUE, GREEN, RESET
} from '../js/data/constants.js';

import {
  getDihedralAngle,
  getNDAffineCoordinateValues,
  getNDReflectionNormalVecs,
  getNDReflectionMatrices,
  getNDBasicVec
} from '../js/math/polytope/geometry.js';

import {
  makeSymmetryGroupList,
  buildPosetList,
  buildPoset,
} from '../js/math/polytope/symmetry.js';

import {
  makeShapeInCRPs,
  cleanPoset
} from '../js/core/renderer.js';

const schlafli = [4, 4];
const rings = ['x', 'o', 'o'];

const builder = buildPoset(schlafli)
const basicVec = getNDBasicVec(schlafli, rings);
const poset = builder(basicVec);
const cleanedPoset = cleanPoset(poset);
console.log(`\n\n未去重 Poset: `, schlafli, rings, poset);
console.log(`\n\n去重 Poset: `, schlafli, rings, cleanedPoset);

console.log('\n全部测试执行完毕. ');