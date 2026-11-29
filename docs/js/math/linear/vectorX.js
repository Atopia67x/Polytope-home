/**
 * 文件: js/math/linear/vectorX.js
 * N 维向量类 (2 <= n <= 10)
 */

import { RED, RESET } from '../../data/constants.js';

// 浮点误差容差
export const EPS = 1e-10;

class VectorX {
  constructor(n, elements = null) {
    if (n < 1 || n > 10) {
      throw new Error(`${RED}VectorX 维度限制在 1 ~ 10 之间, 收到 ${n}${RESET}`);
    }
    this.n = n;
    this.isVectorX = true; // 通用标识
    if (elements) {
      this.elements = new Float64Array(elements);
    } else {
      this.elements = new Float64Array(n);
    }
  }

  set(...values) {
    if (values.length !== this.n) {
      throw new Error(`${RED}VectorX.set: 期望 ${this.n} 个参数, 收到 ${values.length} 个${RESET}`);
    }
    this.elements = new Float64Array(values);
    return this;
  }

  clone() {
    return new VectorX(this.n, this.elements);
  }

  length() {
    let sum = 0;
    for (let i = 0; i < this.n; i++) sum += this.elements[i] * this.elements[i];
    return Math.sqrt(sum);
  }

  normalize() {
    const len = this.length();
    if (len <= EPS) {
      console.warn(`${RED}[VectorX] 试图归一化零向量: [${this.elements}]${RESET}`);
      return this;
    }
    this.elements.forEach((val, i, arr) => arr[i] = val / len);
    return this;
  }

  dot(vec) {
    if (!vec.isVectorX || this.n !== vec.n) {
      throw new Error(`${RED}VectorX.dot: 维度不匹配或非 VectorX${RESET}`);
    }
    let sum = 0;
    for (let i = 0; i < this.n; i++) sum += this.elements[i] * vec.elements[i];
    return sum;
  }

  add(vec) {
    if (!vec.isVectorX || this.n !== vec.n) {
      throw new Error(`${RED}VectorX.add: 维度不匹配或非 VectorX${RESET}`);
    }
    return new VectorX(this.n, this.elements.map((v, i) => v + vec.elements[i]));
  }

  sub(vec) {
    if (!vec.isVectorX || this.n !== vec.n) {
      throw new Error(`${RED}VectorX.sub: 维度不匹配或非 VectorX${RESET}`);
    }
    return new VectorX(this.n, this.elements.map((v, i) => v - vec.elements[i]));
  }

  /**
   * 左乘矩阵 (M V) \
   * @param {MatrixX} mat 左乘矩阵
   * @returns {VectorX} 新向量
   */
  applyMatrix(mat) {
    if (!mat.isMatrixX || this.n !== mat.n) {
      throw new Error(`${RED}VectorX.applyMatrix: 维度不匹配或非 MatrixX${RESET}`);
    }
    const res = new VectorX(this.n);
    for (let row = 0; row < this.n; row++) {
      let sum = 0;
      for (let col = 0; col < this.n; col++) {
        // elements[列 * n + 行]
        sum += mat.elements[col * this.n + row] * this.elements[col];
      }
      res.elements[row] = sum;
    }
    return res;
  }

  toArray() {
    return Array.from(this.elements);
  }
}

/**
 * 通用判断: 是否是向量
 */
function isVector(data) {
  return data && data.isVectorX;
}

/**
 * 获取向量的维度 (2~10)
 */
function getVectorDimension(v) {
  return isVector(v) ? v.n : 0;
}

export { VectorX, isVector, getVectorDimension };