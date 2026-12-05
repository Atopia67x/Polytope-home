/**
 * 文件: js/math/polytope/symmetry.js
 * 实现 生成 多胞形 对称群列表 (Symmetry Group List)
 * 实现 生成 多胞形 偏序集 (Poset)
 */

import { RED, RESET } from '../../data/constants.js'

import { VectorX, EPS } from '../linear/vectorX.js';
import { MatrixX } from '../linear/matrixX.js';
import {
  dimensionSymbols,
  dimensionElements,
  clamp,
  getReflectionMatrices,
  getBasicVec
} from './geometry.js';

// 施莱夫利列表 相同
function isSchlafliEqual(a, b) {
  const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  return eq(a, b);
}

// 记忆化字典
const seqmatrixCache = new Map();

// 用于递归迭代的函数
function generateSeqToMatrix(matrices, schlafli, symmetrySeq) {
  const n = schlafli.length + 1; // 维度

  const key = `${schlafli.join(',')}_|_${symmetrySeq}`; // e.g. '4,3_|_fev'

  // 缓存 存在
  if (seqmatrixCache.has(key)) {
    return seqmatrixCache.get(key);
  }

  // 递归触底, 返回单位矩阵
  if (symmetrySeq.length === 0) {
    const idt = MatrixX.identity(n);
    seqmatrixCache.set(key, idt);
    return idt;
  }

  const dims = dimensionSymbols;
  const [first, rest] = [symmetrySeq.slice(0, 1), symmetrySeq.slice(1)];

  const leftMatrix = matrices[dims.indexOf(first)];
  const rightMatrix = generateSeqToMatrix(matrices, schlafli, rest);

  // 附加了 浮点误差钳制 (Clamp)
  const resMatrix = clamp(leftMatrix.clone().multiply(rightMatrix));
  seqmatrixCache.set(key, resMatrix);

  return resMatrix;
}

/**
 * 由对称序列 (symmetrySeq) 生成 总对称矩阵
 * @param {number[]} schlafli 施莱夫利符号
 * @param {string} symmetrySeq 对称序列
 * @returns {MatrixX} 对称矩阵
 */
// 用于外部调用的函数
function generateSymmtrySeqMatrix(schlafli, symmetrySeq) {
  // 只需算一次矩阵 (Matrix, pl. Matrices)
  const matrices = getReflectionMatrices(schlafli);

  return generateSeqToMatrix(matrices, schlafli, symmetrySeq);
}

/**
 * 生成 对称序列群 (Symmetry Sequence, SymmetrySeq) 列表
 * - 基于矩阵运算的轨道枚举 (数值去重硬枚举)
 * 
 * @param {number[]} schlafli 施莱夫利符号
 * @param {number} k 唯一环 所在的维数
 * @returns {string[]} 对称序列群 列表 (e.g. ['', 'e', 've'])
 */
function makeSymmetryGroupList(schlafli, k) {
  const n = schlafli.length + 1;

  if (k < 0) {
    throw new Error(`${RED}k 需为非负整数${RESET}`);
  } else if (k >= n) {
    throw new Error(`${RED}k 需不大于 schlafli 的长度, 实际 (schlafli.length=${schlafli.length}, k=${k})${RESET}`);
  }

  // 处理 [2] 的特殊降维情况
  if (schlafli.length === 1 && schlafli[0] === 2) {
    if (k === 0) {
      return ['', 'v'];
    } else if (k === 1) {
      return ['', 'e'];
    }
  }

  // 1. 构造 rings 数组 (唯一环)
  const rings = new Array(n).fill('o');
  rings[k] = 'x';

  // 2. 获取 N 维通用基向量
  const basicVec = getBasicVec(schlafli, rings);

  const dims = dimensionSymbols.slice(0, n);
  const res = ['']; // 去重序列
  const seenCoords = [basicVec.clone()]; // 记录已经存在的坐标
  const queue = ['']; // 从空序列开始

  const EPS_Sq = EPS * EPS;

  // 辅助函数: 计算两个 N 维向量的距离平方
  const distanceToSquared = (v1, v2) => {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const diff = v1.elements[i] - v2.elements[i];
      sum += diff * diff;
    }
    return sum;
  };

  // 辅助函数: 判断是否重复
  const isCoordSeen = (vec) => {
    // 只要有一个维度是 NaN / Infinity, 判定为忽略
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(vec.elements[i])) return true;
    }
    for (const v of seenCoords) {
      if (distanceToSquared(v, vec) < EPS_Sq) return true;
    }
    return false;
  };

  let cur = 0;

  // 注意: 如果是 2D/3D 等低维, cur <= 1000 完全够用. 如果未来 N >= 5, 可能要把 1000 这个上限提高
  while (queue.length > 0) {
    const currentSeq = queue.shift();

    let breakFlag = false;
    // 在当前序列尾部尝试加上所有允许的操作
    for (const char of dims) {
      // 剪枝: 防止连续两个相同的操作 (e.g. 'vv')
      if (currentSeq.startsWith(char)) continue;

      // 合成新序列
      const nextSeq = char + currentSeq;
      const matrix = generateSymmtrySeqMatrix(schlafli, nextSeq);

      // 计算新坐标
      const nextVec = basicVec.applyMatrix(matrix);

      // 去重: 距离在容差内, 放弃这个序列
      if (isCoordSeen(nextVec)) {
        continue;
      }

      // 坐标过远 则放弃
      if (nextVec.length > 1000) {
        continue;
      }

      // 记录新坐标, 保存该序列
      seenCoords.push(nextVec);
      res.push(nextSeq);
      queue.push(nextSeq);
      cur++;

      // 顶点体量过大, 跳出循环
      if (cur > 1000) {
        breakFlag = true;
        break;
      }
    }
    if (breakFlag) {
      break;
    }
  }

  return res;
}

/**
 * shiftSeqDim:
 * m维 对称序列 (Symmetry operation Sequence; Symmetry Seq) (向低维) 偏移k个维度
 * e.g. 'vefcfev'(m=4, k=1) => 'cvefevc'
 *      'vefcfev'(m=4, k=2) => 'fcvevcf'
 *      'vefcfev'(m=5, k=1) => 'tvefevt'
 * @param {number[]} symmetrySeq 对称序列 (e.g. 'vefcfev')
 * @param {number} m 对称来自的维度
 * @param {number} k 向低维 偏移的维度数 (非负整数)
 * @returns {number[]} 偏移后的对称序列 (e.g. 'cfevevc')
 */
function shiftSeqDim(symmetrySeq, m, k) {
  if (k < 0 || k >= m) {
    throw new Error(`${RED}shiftSeqDim: k 需满足 0 <= k < m (m=${m}, k=${k})${RESET}`);
  }

  let res = '';
  for (const ch of symmetrySeq) {
    const dim = dimensionSymbols.indexOf(ch);
    if (dim === -1) {
      throw new Error(`${RED}shiftSeqDim: 未知符号 '${ch}'${RESET}`);
    }
    const newDim = ((dim - k) % m + m) % m;
    res += dimensionSymbols[newDim];
  }
  return res;
}

/** 得到维面 (Facet) 的 施莱夫利符号
 * @param {number[]} schlafli Schläfli 符号
 * @param {number} k 维面所对应的 基向量 (0: v, 1: e, 2: f, 3: c)
 * @returns {number[]} 维面的 Schläfli 符号
 * 
 * e.g. getFacet(schlafli=[3, 3, 5], k=1) => [5, 3]
 *      getFacet(schlafli=[4, 3, 3], k=2) => [4, 3]
 */
function getFacet(schlafli, k) {
  const schl = [...schlafli, 2]; // 补齐 2, e.g. [3, 3, 5] => [3, 3, 5, 2]
  const n = schl.length;

  if (k < 0 || k >= n) {
    throw new Error(`${RED}getFacet: k 需满足 0 <= k <= n (n=${n - 1}, k=${k})${RESET}`);
  }

  const res = [];
  for (let i = 1; i <= n - 2; i++) {
    res.push(schl[(k + i) % n]);
  }
  return res;
}

/**
 * 将 List 中所有下标增加 cur, 并返回新列表的最大下标 + 1 (支持多层列表)
 * @param {any[]} list 下标列表 (如 edgeList)
 * @param {number} cur 增加下标
 * @returns {{ list: number[], cur: number }} 新列表以及 最大下标 + 1
 * 
 * e.g. shiftAndUpdateMax(list=[0, 1], cur=2) => { list=[2, 3], cur=4 }
 * e.g. shiftAndUpdateMax(list=[[0, 1], [2, 3]], cur=2) => { list=[[2, 3], [4, 5]], cur=6 }
 */
const shiftAndUpdateMax = (list, cur) => {
  let maxinum = -Infinity;

  const mapDeep = (v) => {
    if (Array.isArray(v)) {
      return v.map(mapDeep); // 递归处理
    }
    const nv = v + cur;
    if (nv > maxinum) maxinum = nv;

    return nv;
  }

  const newList = list.map(mapDeep);
  if (maxinum === -Infinity) maxinum = cur;

  return { list: newList, cur: maxinum + 1 };
}

/**
 * 辅助函数：深拷贝并偏移数组中的所有数值
 */
function shiftElementIndices(element, offset) {
  if (Array.isArray(element)) {
    return element.map(x => shiftElementIndices(x, offset));
  }
  return element + offset;
}

// 记忆化字典
const posetListCache = new Map();

/**
 * 生成全环 (全截角 Omnitrunation) 多胞体的偏序集 (Poset)
 * @param {number[]} schlafli - 施莱夫利符号
 * @returns {any[]} - 偏序集 列表 (vertexList 存储 序列)
 */
function buildPosetList(schlafli) {
  const key = schlafli.join(',');
  if (posetListCache.has(key)) return posetListCache.get(key);

  // ['vertex', 'edge', 'face', ...]
  const dimE = dimensionSymbols.split('').map(e => dimensionElements[e]);

  // 维度
  const n = schlafli.length + 1;

  // 偏序集
  let poset = {};

  // 线段
  if (n === 1) {
    poset.vertexList = makeSymmetryGroupList([], 0); // {o, v}
    poset.edgeList = [[0, 1]];
    posetListCache.set(key, poset);
    return poset;
  }

  // 1. 初始化所有列表
  for (let d = 0; d <= n; d++) {
    poset[`${dimE[d]}List`] = [];
  }
  // 获取低维列表的键 (排除最高维)
  const lowerKeys = [];
  for (let d = 0; d < n; d++) {
    lowerKeys.push(`${dimE[d]}List`);
  }
  // 获取最高列表的键
  const topKey = `${dimE[n]}List`
  poset[topKey].push([]);

  // 2. 初始化所有游标
  const curIndices = new Array(n).fill(0);

  // 3. 遍历每个反射面
  for (let i = 0; i < n; i++) {
    const symSeq = makeSymmetryGroupList(schlafli, i);

    // 低一维的 poset
    const unitPoset = buildPosetList(getFacet(schlafli, i));

    for (const sq of symSeq) {
      // A. 平移所有的低维列表
      for (let d = 0; d < n; d++) {
        const lowerKey = lowerKeys[d];
        const unitList = unitPoset[lowerKey];
        if (!unitList || unitList.length === 0) continue;

        if (lowerKey === 'vertexList') {
          // 顶点需要加上对称序列前缀
          const newVertexs = [];
          for (const v of unitList) {
            const newSeq = shiftSeqDim(v, n, n - 1 - i);
            newVertexs.push(sq + newSeq);
          }
          poset[lowerKey].push(...newVertexs);
        } else {
          let newList;

          // 把 unitList 整体平移, 返回新列表和新的游标
          ({ list: newList, cur: curIndices[d - 1] } = shiftAndUpdateMax(unitList, curIndices[d - 1]));

          // 边、面等, 直接推入
          poset[lowerKey].push(...newList);
        }
      }
      // B. 最高列表 推入 [v]
      poset[topKey][0].push(curIndices[n - 1]++);
    }
  }

  posetListCache.set(key, poset);
  return poset;
}

const posetCache = new Map();

/**
 * 生成偏序集 (Poset) 方法
 * @param {number[]} schlafli - 施莱夫利符号
 * @returns {function(VectorX): any[]} - 偏序集方法 函数
 */
function buildPoset(schlafli) {
  const n = schlafli.length + 1;

  if (schlafli.length < 1) {
    throw new Error(`${RED}schlafli 长度至少为 1, 实际 ${schlafli.length}${RESET}`);
  }

  const key = schlafli.join(',');
  if (posetCache.has(key)) return posetCache.get(key);

  // 生成偏序集列表
  const poset = buildPosetList(schlafli);

  const posetBuilder = (basicVec) => {
    // 1. 校验传入的向量维度是否匹配
    if (!basicVec.isVectorX || basicVec.n !== n) {
      throw new Error(`${RED}basicVec (VectorX) 需为 schlafli 长度 + 1, 实际 basicVec: ${basicVec.n}, schlafli: ${schlafli.length}${RESET}`);
    }

    // 2. 矢量乘矩阵
    const applyMatrix = (vec, matrix) => {
      return clamp(vec.applyMatrix(matrix));
    };

    const vertexList = poset.vertexList;
    const newVertexList = [];

    // 3. 将序列变成矩阵并作用在基向量上
    for (const symSeq of vertexList) {
      const m = generateSymmtrySeqMatrix(schlafli, symSeq);
      const newVertex = applyMatrix(basicVec, m);
      newVertexList.push(newVertex);
    }

    return {
      ...poset,
      vertexList: newVertexList
    };
  };

  posetCache.set(key, posetBuilder);
  return posetBuilder;
}

/**
 * 偏序集 (Poset) 的 faceList 顶点下标化 与 去重
 * @param {Object} poset 含顶点具体坐标 的 偏序集 对象
 * @returns {Object} 去重后的 偏序集 对象
 */
function cleanPoset(poset, isTiling = false) {
  const dimE = dimensionSymbols.split('').map(e => dimensionElements[e]);
  const EPS_SQ = EPS * EPS;

  // 识别这个偏序集包含哪些维度
  const keys = Object.keys(poset);
  const n = keys.length;
  if (n < 1) return poset;

  const cleanedPoset = {};
  const oldToNewMaps = {};

  // ==========================================
  // 第一步: 顶点去重 (vertexList)
  // ==========================================
  const rawVertices = poset.vertexList || [];
  const uniqueVertices = [];
  const oldToNewV = new Array(rawVertices.length).fill(-1);

  // 辅助获取坐标 (兼容 VectorX 和 普通数组)
  const getVCoord = (v) => v.isVectorX ? v : new VectorX(v.length || 3, v);

  for (let i = 0; i < rawVertices.length; i++) {
    const p1 = getVCoord(rawVertices[i]);
    let foundIdx = -1;

    // 在已有的唯一顶点中寻找是否重合
    for (let j = 0; j < uniqueVertices.length; j++) {
      const distSq = p1.sub(uniqueVertices[j]).length() ** 2;

      // 假设密铺, 限制生成范围在半径 10 以内
      /*if (isTiling) {
          let distToCenter = 0;
          for(let k = 0; k < p1.n; k++) distToCenter += p1.elements[k] ** 2;
          if (distToCenter > 100) {
              oldToNewV[k] = -1; // 直接丢弃
              continue;
          }
      }
      */

      if (distSq < EPS_SQ) {
        foundIdx = j;
        break;
      }
    }

    if (foundIdx !== -1) {
      oldToNewV[i] = foundIdx;
    } else {
      uniqueVertices.push(p1.clone());
      oldToNewV[i] = uniqueVertices.length - 1;
    }
  }

  cleanedPoset.vertexList = uniqueVertices;
  oldToNewMaps['vertexList'] = oldToNewV;

  // ==========================================
  // 第二步: 边去重 (edgeList), 剔除零长边
  // ==========================================
  const rawEdges = poset.edgeList || [];
  const uniqueEdges = [];
  const edgeMap = new Map();
  const oldToNewE = new Array(rawEdges.length).fill(-1);

  for (let i = 0; i < rawEdges.length; i++) {
    const [ov1, ov2] = rawEdges[i];
    const nv1 = oldToNewV[ov1];
    const nv2 = oldToNewV[ov2];

    if (nv1 === -1 || nv2 === -1 || nv1 === nv2) continue;

    const minV = Math.min(nv1, nv2);
    const maxV = Math.max(nv1, nv2);
    const key = `${minV}_${maxV}`;

    if (edgeMap.has(key)) {
      oldToNewE[i] = edgeMap.get(key);
    } else {
      const newIdx = uniqueEdges.length;
      uniqueEdges.push([minV, maxV]);
      edgeMap.set(key, newIdx);
      oldToNewE[i] = newIdx;
    }
  }

  cleanedPoset.edgeList = uniqueEdges;
  oldToNewMaps['edgeList'] = oldToNewE;

  // ==========================================
  // 第三步: 面重组与去重 (faceList) - 顶点顺次化
  // ==========================================
  const rawFaces = poset.faceList || [];
  const uniqueFaces = [];
  const faceMap = new Map();
  const oldToNewF = new Array(rawFaces.length).fill(-1);

  for (let i = 0; i < rawFaces.length; i++) {
    const oldFaceEdges = rawFaces[i];
    const newEdgesSet = new Set();

    // 收集该面内所有有效的新边
    for (const oldEIdx of oldFaceEdges) {
      const newEIdx = oldToNewE[oldEIdx];
      if (newEIdx !== -1) {
        newEdgesSet.add(newEIdx);
      }
    }

    // if (newEdgesSet.size < 3) continue;

    // 利用邻接表在该面内部寻找闭环
    const adj = new Map();
    for (const eIdx of newEdgesSet) {
      const [v1, v2] = uniqueEdges[eIdx];
      if (!adj.has(v1)) adj.set(v1, []);
      if (!adj.has(v2)) adj.set(v2, []);
      adj.get(v1).push({ next: v2, edge: eIdx });
      adj.get(v2).push({ next: v1, edge: eIdx });
    }

    // 找起点
    let startVertex = -1;
    for (const [v, edges] of adj) {
      if (edges.length > 0) {
        startVertex = v;
        break;
      }
    }
    if (startVertex === -1) continue;

    // 走迷宫找环 (找第一条未用过的边)
    const orderedVerts = [];
    let curr = startVertex;
    const usedEs = new Set();
    let steps = 0;

    while (steps < newEdgesSet.size + 1) {
      orderedVerts.push(curr);
      let found = false;
      for (const { next, edge } of adj.get(curr)) {
        if (!usedEs.has(edge)) {
          usedEs.add(edge);
          curr = next;
          found = true;
          break;
        }
      }
      if (!found) break;
      if (curr === startVertex) break;
      steps++;
    }

    // 成功闭环且长度 >= 3
    if (orderedVerts.length >= 3 && curr === startVertex) {
      // 规范面序列: 旋转到最小索引开头, 消除顺逆时针的重复
      let minIdx = 0;
      for (let k = 1; k < orderedVerts.length; k++) {
        if (orderedVerts[k] < orderedVerts[minIdx]) minIdx = k;
      }
      const normalizedFace = [];
      for (let k = 0; k < orderedVerts.length; k++) {
        normalizedFace.push(orderedVerts[(minIdx + k) % orderedVerts.length]);
      }

      // 比较正反, 保证唯一性
      const revFace = [...normalizedFace].reverse();
      let faceStr = normalizedFace.join(',');
      const revStr = revFace.join(',');
      if (revStr < faceStr) faceStr = revStr;

      if (faceMap.has(faceStr)) {
        oldToNewF[i] = faceMap.get(faceStr);
      } else {
        const newFIdx = uniqueFaces.length;
        uniqueFaces.push(normalizedFace);
        faceMap.set(faceStr, newFIdx);
        oldToNewF[i] = newFIdx;
      }
    }
  }

  cleanedPoset.faceList = uniqueFaces;
  oldToNewMaps['faceList'] = oldToNewF;

  // ==========================================
  // 第四步: 重建 更高维 (cellList, teronList...)
  // ==========================================
  // 遍历所有高于 faceList 的维度 (d >= 3)
  for (let d = 3; d < n; d++) {
    const dimKey = `${dimE[d]}List`;
    const rawList = poset[dimKey] || [];
    if (rawList.length === 0) continue;

    const uniqueList = [];
    const seenSet = new Set();
    const oldToNew = new Array(rawList.length).fill(-1);

    // 低一维的映射表
    const lowerKey = `${dimE[d - 1]}List`;
    const lowerMap = oldToNewMaps[lowerKey];

    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      const mappedElements = new Set();

      for (const lowIdx of item) {
        if (lowerMap && lowerMap[lowIdx] !== undefined) {
          const newIdx = lowerMap[lowIdx];
          if (newIdx !== -1) {
            mappedElements.add(newIdx);
          }
        }
      }

      // 高维单体如果内部元素少于 3 个, 丢弃
      if (mappedElements.size < (d === 3 ? 4 : 3)) continue;

      // 排序拼接作为唯一 Key
      const sortedElements = [...mappedElements].sort((a, b) => a - b);
      const uniqueKey = sortedElements.join(',');

      if (seenSet.has(uniqueKey)) {
        oldToNew[i] = uniqueList.findIndex(u => u.join(',') === uniqueKey);
      } else {
        const newIdx = uniqueList.length;
        uniqueList.push(sortedElements);
        seenSet.add(uniqueKey);
        oldToNew[i] = newIdx;
      }
    }

    cleanedPoset[dimKey] = uniqueList;
    oldToNewMaps[dimKey] = oldToNew;
  }

  return cleanedPoset;
}

export { makeSymmetryGroupList, buildPosetList, buildPoset, cleanPoset };