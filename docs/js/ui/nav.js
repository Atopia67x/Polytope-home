/**
 * 文件: js/ui/nav.js
 * 左侧一级选择栏 (120cells / CRPs / others) 与顶部二级选择栏的交互
 * 一级: 蓝色指示块平滑滑动到选中项
 * 二级: 按一级选择动态渲染按钮, 点击后调用 setViewKey
 */

// 各一级选择下的二级选项
// key 为视图标识, 与 main.js 中视图环境的 key 一致
const subOptions = {
  '120cells': [
    { key: '120cells/C', label: '120cell-C', id: 'btn-mode-c' },
    { key: '120cells/F', label: '120cell-F', id: 'btn-mode-f' },
    { key: '120cells/V', label: '120cell-V', id: 'btn-mode-v' },
  ],
  'CRPs': [
    { key: 'CRPs/3,3', label: '{3, 3}', id: 'btn-crp-33' },
    { key: 'CRPs/4,3', label: '{4, 3}', id: 'btn-crp-43' },
    { key: 'CRPs/5,3', label: '{5, 3}', id: 'btn-crp-53' },
  ],
  'others': [],
};

// 各一级分支上次选中的二级 key (未选过的分支不在表里)
const lastViewKeyOfGroup = {
  '120cells': '120cells/C',
  'CRPs': 'CRPs/3,3',
};

// 当前一级选择与二级选择
let currentGroup = 'CRPs';
let currentViewKey = 'CRPs/3,3';

// 二级按钮点击的回调, 由 initNav 传入
let onSelect = () => { };

/**
 * 将蓝色指示块平滑移动到指定一级项
 * @param {HTMLElement} item - 被选中的 .sidenav-item
 */
function moveIndicator(item) {
  const indicator = document.getElementById('sidenav-indicator');
  if (!indicator || !item) return;
  const nav = document.getElementById('sidenav');
  const navRect = nav.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  // 指示块相对 sidenav 顶部的偏移
  indicator.style.transform = `translateY(${itemRect.top - navRect.top}px)`;
  indicator.style.height = `${itemRect.height}px`;
}

/**
 * 按一级选择渲染二级按钮
 * 二级按钮的 id 沿用 subOptions 中的定义
 */
function renderSubnav(group) {
  const subnav = document.getElementById('subnav');
  if (!subnav) return;
  subnav.innerHTML = '';
  const options = subOptions[group] || [];
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.id = opt.id;
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      if (currentViewKey === opt.key) return;
      currentViewKey = opt.key;
      lastViewKeyOfGroup[currentGroup] = opt.key;
      syncSubActive();
      onSelect(currentViewKey);
    });
    subnav.appendChild(btn);
  }
  syncSubActive();
}

/**
 * 同步二级按钮的 active 高亮
 */
function syncSubActive() {
  const options = subOptions[currentGroup] || [];
  for (const opt of options) {
    const btn = document.getElementById(opt.id);
    if (btn) btn.classList.toggle('active', currentViewKey === opt.key);
  }
}

/**
 * 初始化导航
 * @param {Function} selectCallback - 二级选择变化时调用, 参数为视图 key
 */
function initNav(selectCallback) {
  onSelect = selectCallback;

  const items = document.querySelectorAll('.sidenav-item');
  items.forEach((item) => {
    item.addEventListener('click', () => {
      const group = item.dataset.group;
      if (group === currentGroup) return;

      currentGroup = group;
      items.forEach((el) => el.classList.toggle('active', el === item));
      moveIndicator(item);

      // 优先恢复该分支上次选中的二级项; 没有记忆则取第一个; others 无选项
      const options = subOptions[group] || [];
      const remembered = lastViewKeyOfGroup[group];
      const rememberedValid = options.some((o) => o.key === remembered);
      currentViewKey = rememberedValid
        ? remembered
        : (options.length > 0 ? options[0].key : `${group}/empty`);

      renderSubnav(group);
      onSelect(currentViewKey);
    });
  });

  // 初始状态: 120cells 的第一项
  const firstItem = document.querySelector('.sidenav-item[data-group="CRPs"]');
  if (firstItem) {
    firstItem.classList.add('active');
    moveIndicator(firstItem);
  }
  lastViewKeyOfGroup[currentGroup] = currentViewKey;
  renderSubnav(currentGroup);
}

/**
 * 供外部查询当前视图 key
 */
function getViewKey() {
  return currentViewKey;
}

/**
 * 窗口尺寸变化时重新对齐指示块 (由 main.js 的 resize 回调调用)
 */
function realignIndicator() {
  const active = document.querySelector('.sidenav-item.active');
  if (active) moveIndicator(active);
}

export {
  initNav,
  getViewKey,
  realignIndicator
};