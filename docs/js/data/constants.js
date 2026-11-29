/**
 * 文件: js/data/constants.js
 * 包含 全局颜色 · 颜色处理工具函数 · 数学常量
 */

// 颜色
const WHITE = 0xffffff
const GRAY_ = 0xcccccc
const GRAY = 0x888888
const BLACK = 0x000000

const YELLOW_1 = 0xe8e23a
const GREEN_1 = 0x8a9a5b
const BLUE_1 = 0x7ec8D8
const PURPLE_1 = 0xc9b8e0

const colorSet1 = [YELLOW_1, GREEN_1, BLUE_1, PURPLE_1, WHITE];

const GREEN_G = 0xa8d88b
const WHITE_G = 0xffffff
const PURPLE_G = 0xc9b8e0
const BLUE_G = 0x8bcae8
const YELLOW_G = 0xf5e6a3
const PINK_G = 0xf0c8d8

/** 
 * 颜色变亮
 * @param t 亮度系数 (0 不变, 1 全白)
 */
function lightenColor(c, t = 0.3) {
  const r = (c >> 16) & 0xff;
  const g = (c >> 8) & 0xff;
  const b = c & 0xff;
  const k = Math.max(0, Math.min(1, t));
  const R = Math.round(r + (255 - r) * k);
  const G = Math.round(g + (255 - g) * k);
  const B = Math.round(b + (255 - b) * k);
  return (R << 16) | (G << 8) | B;
}

// 数学常量
const PHI = (1 + Math.sqrt(5)) / 2;
const PH2 = PHI ** 2;
const SQ5 = Math.sqrt(5);
const SQ1P2 = Math.sqrt(1 + PH2);
const SQ3 = Math.sqrt(3);
const SQ2 = Math.sqrt(2);
const SQ8 = Math.sqrt(8);

// 输出常量
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

export {
  WHITE,
  colorSet1,
  lightenColor,
  RED, GREEN, BLUE, RESET
};

export {
  PHI, PH2, SQ5, SQ1P2, SQ3, SQ2, SQ8
};