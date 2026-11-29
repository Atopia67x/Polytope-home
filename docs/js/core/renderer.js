/**
 * 文件: js/core/renderer.js
 * 核心渲染, 接收 几何数据和变换矩阵, 生成 Three.js 的 Group
 */

import * as THREE from 'three';

import { WHITE, lightenColor } from '../data/constants.js';
import { affined } from '../math/transform.js';
import { getNDBasicVec } from '../math/polytope/geometry.js';
import { buildPoset, cleanPoset } from '../math/polytope/symmetry.js';

const DEG = 180 / Math.PI;
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

/**
 * 生成顶点函数 (未启用)
 */
function showPoints(vertices, vertexColor, target) {
  const { scene, spawnedGroups } = target;

  const sphereGeo = new THREE.SphereGeometry(0.08, 8, 6);
  const sphereMat = new THREE.MeshBasicMaterial({
    color: vertexColor
  });
  const inst = new THREE.InstancedMesh(sphereGeo, sphereMat, vertices.length);

  const matrix = new THREE.Matrix4();
  vertices.forEach((v, i) => {
    matrix.setPosition(...v);
    inst.setMatrixAt(i, matrix);
  });
  scene.add(inst);
}

/**
 * 根据偏序集 (poset) 一体成型渲染 点-棱-面
 * 
 * @param {Object} poset - 包含 vertexList, edgeList, faceList 的数据对象
 * @param {Object} opts - 样式
 * @param {Object} target - { scene, spawnedGroups }
 */
function make3DShapeFromPoset(poset, opts = {}, target) {
  const { vertexList, edgeList, faceList, cellList = [] } = poset;
  const { scene, spawnedGroups } = target;

  const {
    colormode = 0,
    colours = WHITE,
    showEdges = true,
    showVertices = true,
    name = 'unnamed-poset',
  } = opts;

  let faceColor, edgeColor, vertexColor;
  if (colormode === 0) {
    if (typeof colours === 'number') {
      [faceColor, edgeColor, vertexColor] = [colours, lightenColor(colours, 0.2), colours];
    } else {
      [faceColor, edgeColor, vertexColor] = colours;
    }
  } else if (colormode === 1) {
    faceColor = colours;
  }

  // 1. 坐标提取
  const newVertices = vertexList.map(v => {
    // 兼容传入 VectorX 对象 · Vector3 · 普通数组
    if (v.isVectorX) {
      return v.elements.slice(0, 3);
    }
    else if (v.isVector3) {
      return [v.x, v.y, v.z];
    }
    else {
      // 普通数组
      return [v[0] || 0, v[1] || 0, v[2] || 0];
    }
  });

  const group = new THREE.Group();
  group.name = name;

  // 2. 渲染顶点
  if (showVertices && newVertices.length > 0) {
    const pg = new THREE.BufferGeometry();
    const arr = new Float32Array(newVertices.length * 3);
    newVertices.forEach((v, i) => {
      arr[i * 3] = v[0]; arr[i * 3 + 1] = v[1]; arr[i * 3 + 2] = v[2];
    });
    pg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    group.add(new THREE.Points(pg, new THREE.PointsMaterial({
      color: vertexColor, size: 6, sizeAttenuation: false,
    })));
  }

  // 3. 渲染棱 (圆柱体)
  if (showEdges && edgeList && edgeList.length > 0) {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: edgeColor, metalness: 0.3, roughness: 0.6,
    });
    const up = new THREE.Vector3(0, 1, 0);
    const R = 0.02;

    for (const edge of edgeList) {
      const [i, j] = edge;
      const a = new THREE.Vector3(...newVertices[i]);
      const b = new THREE.Vector3(...newVertices[j]);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(R, R, len, 8), edgeMat
      );
      cyl.position.copy(a).addScaledVector(dir, 0.5);
      cyl.quaternion.setFromUnitVectors(up, dir.clone().normalize());
      group.add(cyl);
    }
  }

  // 4. 渲染面 (每个面独立一个 mesh, 颜色来自 faceColor)
  if (faceList && faceList.length > 0) {
    for (let fi = 0; fi < faceList.length; fi++) {
      const f = faceList[fi];
      let color = (colormode === 1) ? faceColor[fi] : faceColor;

      const fpos = [], fnrm = [];
      const p0 = new THREE.Vector3(...newVertices[f[0]]);
      const p1 = new THREE.Vector3(...newVertices[f[1]]);
      const p2 = new THREE.Vector3(...newVertices[f[2]]);
      const n = new THREE.Vector3()
        .subVectors(p1, p0)
        .cross(new THREE.Vector3().subVectors(p2, p0)).normalize();

      const center = new THREE.Vector3(
        f.reduce((s, i) => s + newVertices[i][0], 0) / f.length,
        f.reduce((s, i) => s + newVertices[i][1], 0) / f.length,
        f.reduce((s, i) => s + newVertices[i][2], 0) / f.length,
      );
      if (n.dot(center) < 0) n.negate();

      // 扇形三角剖分
      for (let k = 1; k < f.length - 1; k++) {
        const a = new THREE.Vector3(...newVertices[f[0]]);
        const b = new THREE.Vector3(...newVertices[f[k]]);
        const c = new THREE.Vector3(...newVertices[f[k + 1]]);
        const cross = new THREE.Vector3()
          .subVectors(b, a)
          .cross(new THREE.Vector3().subVectors(c, a));
        if (cross.dot(n) < 0) {
          fpos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
        } else {
          fpos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        }
        fnrm.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      }

      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
      fg.setAttribute('normal', new THREE.Float32BufferAttribute(fnrm, 3));

      const fm = new THREE.MeshStandardMaterial({
        color: color,
        metalness: 0.0, roughness: 0.7,
        flatShading: true, side: THREE.DoubleSide,
        transparent: true, opacity: 1 // 加透明度, 方便看内部线框
      });

      group.add(new THREE.Mesh(fg, fm));
    }
  }

  scene.add(group);
  spawnedGroups.push(group);
  return group;
}

/**
 * 旧制 生成图形渲染 makeShapeTransformed
 * 
 * @param {any[]} source 偏序集 列表
 * @param {THREE.Matrix4} scalar 缩放矩阵
 * @param {THREE.Matrix4} rotator 旋转矩阵
 * @param {THREE.Matrix4} translator 平移矩阵
 * @param {any[]} opts 样式
 * @param {Object} target { scene, spawnedGroups }
 */
function makeShapeTransformed(source, scalar, rotator, translator, opts = {}, target) {
  const [vertexList, edgeList, faceList] = source;

  const aff = affined(source).clone(); // 坐标系 转换矩阵
  const affinv = aff.clone().invert();

  // A = T R D⁻¹ S D
  const transformer = translator.clone()
    .multiply(rotator)
    .multiply(affinv)
    .multiply(scalar)
    .multiply(aff);

  const newVertices = vertexList.map(v => {
    const p = new THREE.Vector3(v[0], v[1], v[2]);
    p.applyMatrix4(transformer);
    return p;
  });
  const poset = { vertexList: newVertices, edgeList, faceList };
  return make3DShapeFromPoset(poset, opts, target);
}

/**
 * 实践理念: 面向 经典正多胞形 (Classical Regular Polytopes, CRPs) 的 通用化建模方法论 (Methodology)
 * 按 CRPs 方法论 生成图形渲染 (目前仅适用于 n === 3 维)
 */
function makeShapeInCRPs(schlafli, rings, isTiling = false, opts, target) {
  const builder = buildPoset(schlafli)
  const basicVec = getNDBasicVec(schlafli, rings);
  const poset = builder(basicVec);
  return make3DShapeFromPoset(cleanPoset(poset, isTiling), opts, target);
}

/**
 * 删除名为 name 的对象
 */
function deletes(name, target) {
  const { scene, spawnedGroups } = target;
  const targets = scene.children.filter(c => c.name === name);
  for (const g of targets) {
    scene.remove(g);
    // 释放内存
    g.traverse(o => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        if (Array.isArray(o.material))
          o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
    // 从 spawnedGroups 中同步移除
    const idx = spawnedGroups.indexOf(g);
    if (idx !== -1) spawnedGroups.splice(idx, 1);
  }
  return 0;
}

/**
  * 清空场景中生成的全部 group
 */
function clearSpawned(target) {
  const { scene, spawnedGroups } = target;
  for (const g of [...spawnedGroups]) {
    scene.remove(g);
    g.traverse(o => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        if (Array.isArray(o.material))
          o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
  }
  spawnedGroups.length = 0;
}

export {
  makeShapeTransformed,
  makeShapeInCRPs,
  cleanPoset
};

export { deletes };