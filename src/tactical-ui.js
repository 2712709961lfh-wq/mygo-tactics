/* Contextual battle commands and a compact, three-column character sheet. */
(function (global) {
  'use strict';
  const M = global.MyGO, UP = M.UI.prototype, EP = M.EntryScreen.prototype;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const tabs = [['stats','状态'],['growth','成长率'],['bag','背包配置'],['magic','已学魔法'],['classes','职业目录'],['mastery','职业专精']];
  const icon = e => e.kind === 'unarmed' ? '<span class="sheet-glyph">拳</span>' : e.kind === 'key' ? '<span class="sheet-glyph">⚿</span>' :
    '<img alt="" src="' + (global.MYGO_EQUIPMENT_ICONS?.[e.kind === 'spell' ? 'spell_' + e.id : e.icon] || 'assets/equipment/icons/' + (e.kind === 'spell' ? 'spell_' + e.id : e.icon) + '.png') + '">';
  const uses = (u, e, slot) => e.kind === 'unarmed' ? '∞' : e.kind === 'spell' ? (u.spellUses[e.id] || 0) + ' / ' + M.Inventory.spellCap(u,e) : e.uses != null ? (slot?.uses ?? 0) + ' / ' + e.uses : '—';
  const skill = (name, meta, description, active = true) => '<details class="sheet-skill' + (active ? '' : ' is-locked') + '" name="unit-skill"><summary><span class="skill-seal" aria-hidden="true">◇</span><strong>' + esc(name) + '</strong><small>' + esc(meta) + '</small></summary><p>' + esc(description) + '</p></details>';

  UP.ensureCommands = function () {
    if (this.commandRoot) return this.commandRoot;
    const root = document.getElementById('unit-commands');
    if (!root) return null;
    this.commandRoot = root;
    this.actionPickerCard = document.getElementById('command-picker');
    this.dom.boardViewport.addEventListener('scroll', () => this.positionCommands(), {passive:true});
    root.addEventListener('contextmenu', e => { e.preventDefault(); this.cancelCurrent(); });
    new ResizeObserver(() => this.positionCommands()).observe(root);
    return root;
  };

  UP.positionCommands = function () {
    const root = this.ensureCommands();
    if (!root) return;
    const u = this.game.getUnit(this.activeId);
    // Keep map selection modes clear of command buttons so every visible tile can be clicked.
    const choosingAction = this.mode === 'action';
    const host = choosingAction ? document.getElementById('command-actions') : document.getElementById('info-side');
    if (this.dom.actionButtons.parentElement !== host) host.appendChild(this.dom.actionButtons);
    root.hidden = !u || !choosingAction || this.busy || !this.game.isPlayerPhase();
    if (root.hidden) return;
    root.classList.toggle('has-picker', !this.actionPickerCard.hidden);
    document.getElementById('command-unit-name').textContent = u.shortName || u.name;
    // Use layout coordinates inside the landscape shell, so rotation and scaling
    // affect both the board and menu identically. Scrolling only offsets the anchor.
    const board = this.dom.board, vp = this.dom.boardViewport, frame = vp.parentElement;
    const p = M.MapProjection.project(this.renderer.projection, (u.x + .5) * M.CONFIG.TILE, (u.y + .5) * M.CONFIG.TILE);
    const x = vp.offsetLeft + board.offsetLeft + p.x / this.renderer.logicalWidth * board.offsetWidth - vp.scrollLeft;
    const y = vp.offsetTop + board.offsetTop + p.y / this.renderer.logicalHeight * board.offsetHeight - vp.scrollTop;
    const width = root.offsetWidth, height = root.offsetHeight, gap = 30;
    const top = clamp(y - 38, 10, frame.clientHeight - height - 10);
    const rightFits = x + gap + width <= frame.clientWidth - 10;
    const leftFits = x - gap - width >= 10;
    const blocksTargets = left => this.game.getAttackableEnemies(u).filter(target => {
      const q = M.MapProjection.project(this.renderer.projection,(target.x+.5)*M.CONFIG.TILE,(target.y+.5)*M.CONFIG.TILE);
      const tx = vp.offsetLeft + board.offsetLeft + q.x / this.renderer.logicalWidth * board.offsetWidth - vp.scrollLeft;
      const ty = vp.offsetTop + board.offsetTop + q.y / this.renderer.logicalHeight * board.offsetHeight - vp.scrollTop;
      return tx >= left-18 && tx <= left+width+18 && ty >= top-18 && ty <= top+height+18;
    }).length;
    const right = rightFits && (!leftFits || blocksTargets(x+gap) <= blocksTargets(x-gap-width));
    root.dataset.side = right ? 'right' : 'left';
    root.style.left = clamp(right ? x + gap : x - gap - width, 10, frame.clientWidth - width - 10) + 'px';
    root.style.top = top + 'px';
    root.style.setProperty('--anchor-y', clamp(y - parseFloat(root.style.top), 16, height - 16) + 'px');
  };

  UP.openActionPicker = function (html, back) {
    this.ensureCommands();
    if (!this.dom.overlayRoot.hidden) this.closeOverlay();
    this.pickerBack = typeof back === 'function' ? back : (() => this.closeActionPicker());
    this.dom.actionButtons.hidden = true;
    const card = this.actionPickerCard;
    card.innerHTML = html;
    card.hidden = false;
    card.scrollTop = 0;
    card.querySelectorAll('[data-overlay-close]').forEach(b => b.onclick = () => this.pickerBack());
    this.positionCommands();
    requestAnimationFrame(() => card.querySelector('button:not(:disabled)')?.focus({preventScroll:true}));
    return card;
  };
  UP.closeActionPicker = function () {
    if (!this.actionPickerCard) return;
    this.actionPickerCard.hidden = true;
    this.actionPickerCard.innerHTML = '';
    this.dom.actionButtons.hidden = false;
    this.pickerBack = null;
    this.positionCommands();
  };

  for (const name of ['setView','updateChrome','layoutBoard','beginWarpTarget']) {
    const base = UP[name];
    UP[name] = function (...args) {
      const result = base.apply(this, args);
      this.positionCommands();
      this.positionForecast();
      this.scheduleMinimap();
      return result;
    };
  }
  for (const name of ['enterActionMode','enterAttackMode','resetSelection','revertMove','selectUnit']) {
    const base = UP[name];
    UP[name] = function (...args) { this.closeActionPicker(); const result = base.apply(this, args); this.positionCommands(); return result; };
  }
  const baseCancel = UP.cancelCurrent;
  UP.cancelCurrent = function () {
    if (!this.busy && this.dom.overlayRoot.hidden && this.actionPickerCard && !this.actionPickerCard.hidden) { this.pickerBack(); return; }
    return baseCancel.call(this);
  };
  const baseAction = UP.renderActionSide;
  UP.renderActionSide = function (u) {
    baseAction.call(this, u);
    const buttons = this.dom.actionButtons;
    const attack = buttons.querySelector('.attack');
    if (attack) attack.textContent = '攻击';
    const addCommand = (label, className, onClick, unavailable = '') => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'action-btn ' + className;
      button.textContent = label;
      button.disabled = !!unavailable;
      if (unavailable) button.title = unavailable;
      button.onclick = onClick;
      buttons.appendChild(button);
    };
    addCommand('装备', 'equip-action', () => this.showWeaponChoices(u));
    for (const [healing, label, className] of [[true,'治疗','heal-action'], [false,'辅助魔法','support-action']]) {
      const spells = this.supportSpells(u, healing);
      if (!spells.length) continue;
      const canCast = spells.some(id => this.game.supportTargets(u, id).length);
      addCommand(label, className, () => this.showSupportSpells(u, healing),
        canCast ? '' : '当前没有有效目标或可用次数');
    }
    if (u.classId === 'ghost_dancer') {
      addCommand('跳舞', 'dance-action', () => this.chooseMasteryTarget(u, 'dance'),
        M.Mastery.assistTargets(this.game, u, 'dance').length ? '' : '需要相邻且已行动的非鬼舞者同伴');
    }
    if(u.classId==='saint_fighter')addCommand(u.status.classNoCounter?'舍身制敌 · 已发动':'舍身制敌 · HP−'+Math.ceil(u.maxHp*.1),'class-skill-action',()=>{try{const r=this.game.activateClassSkill(u);this.updateAll();this.enterActionMode();this.showToast('消耗 '+r.cost+' HP，下次主动交战敌人无法反击。','success');}catch(e){this.showToast(e.message,'error');}},this.game.classSkillReason(u));
    const ordered = ['attack','equip-action','heal-action','dance-action','class-skill-action','support-action','loadout-action'];
    const rank = b => {
      const index = ordered.findIndex(name => b.classList.contains(name));
      if (index >= 0) return index;
      return /^(待机|撤回移动|取消)$/.test(b.textContent) ? ordered.length + 1 : ordered.length;
    };
    [...buttons.children].sort((a,b) => rank(a) - rank(b)).forEach(b => {
      if (rank(b) < ordered.length) b.insertAdjacentHTML('beforeend','<span class="command-chevron" aria-hidden="true">›</span>');
      buttons.appendChild(b);
    });
    this.positionCommands();
  };

  UP.showWeaponChoices = function (u, targeting = false) {
    if (this.busy || u.acted || !this.game.isPlayerPhase()) return;
    const choices = targeting ? this.game.getAttackOptions(u).map(option => option.id) : M.Inventory.options(u);
    const choiceAttr = targeting ? 'data-attack-choice' : 'data-equip-choice';
    const heading = targeting ? '<h3>攻击 · 选择武器</h3><p class="modal-sub">攻击后装备所用武器。</p>' : '<h3>装备</h3><p class="modal-sub">当前装备：' + esc(u.weapon.name) + '。受击时以装备反击，切换不消耗行动。</p>';
    const rows = choices.map(id => {
      const w = M.Inventory.weapons[id], range = w.kind === 'spell' ? M.Magic.rangeOf(w,u) : w.range;
      const equipped = id === u.equippedWeapon;
      return '<button type="button" class="battle-loadout-row' + (equipped ? ' is-equipped' : '') + '" ' + choiceAttr + '="' + esc(id) + '"><span class="bag-icon">' + icon(w) + '</span><span><strong>' + esc(w.name) + (equipped ? ' · 已装备' : '') + '</strong><small>威力 ' + w.might + ' · 命中 ' + w.hit + ' · 射程 ' + range.join('–') + '</small></span><b>' + uses(u,w,u.inventory.find(i => i.id === id && i.uses > 0)) + '</b></button>';
    });
    const card = this.openActionPicker(heading + '<div class="battle-loadout-list">' + rows.join('') + '</div>' +
      (rows.length ? '' : '<p>当前没有可用的武器或攻击魔法。</p>') + '<button type="button" class="command-back" data-overlay-close>‹ 返回行动</button>');
    card.querySelectorAll('[' + choiceAttr + ']').forEach(button => button.onclick = () => {
      const id = button.getAttribute(choiceAttr);
      if (targeting) { this.enterAttackMode(id); return; }
      try {
        this.game.selectAttack(u, id);
        this.enterActionMode();
      } catch (e) { this.showToast(e.message, 'error'); }
    });
  };

  function statusSheet(u, map) {
    const C = M.Combat, w = u.weapon;
    const need = M.Growth.required(u.level), p = M.Mastery.progress(u), arts = M.Mastery.availableArts(u);
    const total = C.statTotalOf(u), guard = M.Talents?.guardBonus(u,map) || 0;
    const rows = [['力量',u.str,M.Talents?.strBonus(u,map)||0],['幸运',u.lck,0],['魔力',u.mag,0],['守备',u.def,guard+(M.Talents?.defBonus(u)||0)],['技巧',u.dex,(M.Talents?.dexBonus(u)||0)+(M.Mastery.bonus(u,'dex')||0)],['魔防',u.res,guard],['速度',u.spd,M.Mastery.bonus(u,'spd')||0],['移动',u.move,0]];
    const itemRow = (e,slot,equipped=false) => '<div class="sheet-item' + (equipped ? ' is-equipped' : '') + '"><span class="sheet-item-icon">' + icon(e) + '</span><strong>' + esc(e.name) + '</strong><span>' + uses(u,e,slot) + '</span></div>';
    const talentRows = M.Talents.list(u).map(t => skill(t.name,(t.slot === 0 ? '通用' : '个人') + ' · ' + (t.active ? '已觉醒' : 'Lv.' + t.level),t.description,t.active)).join('');
    const abilities = u.masteryEquipped || [];
    const innate=M.Classes.get(u.classId)?.skill;
    const classStates=[['classDance','鬼舞','速度、技巧各＋5。'],['classMagicSeal','魔封','无法使用攻击和辅助魔法，持续至下次所属阶段结束。'],['classNoCounter','舍身制敌','下一次主动交战无法被反击。'],['classRangerAvoid','神光步','回避＋15，持续到下一次行动。']].filter(([id])=>u.status[id]).map(([,name,description])=>skill(name,'当前状态',description)).join('');
    const equipped = classStates+(innate?skill(innate.name,'职业固有 · 不占专精栏',innate.description):'')+abilities.map(id => M.Mastery.abilities[id]).filter(Boolean).map(s => skill(s.name,'已装备',s.description)).join('');
    return '<div class="status-sheet"><section class="sheet-column sheet-person"><h4>个人情报</h4><h3 class="sheet-name">' + esc(u.name) + '<span>' + esc(u.gender || '') + '</span></h3><div class="sheet-identity"><canvas width="192" height="192" data-sheet-portrait></canvas><dl><div><dt>职业</dt><dd>' + esc(u.className) + '</dd></div><div><dt>等级</dt><dd>Lv. ' + u.level + '</dd></div><div><dt>状态</dt><dd>' + (u.dead ? '撤退' : u.side==='enemy' ? '敌军' : u.side==='ally' ? '友军' : u.acted ? '已行动' : '可行动') + '</dd></div></dl></div>' +
      '<div class="sheet-hp"><span>HP</span><strong>' + u.hp + '<small> / ' + u.maxHp + '</small></strong><i style="--fill:' + clamp(u.hp / u.maxHp * 100,0,100) + '%"></i></div>' +
      (u.side === 'player' ? '<div class="sheet-experience"><div><span>EXP</span><b>' + (need ? u.exp + ' / ' + need : 'MAX') + '</b></div><i style="--fill:' + (need ? clamp(u.exp / need * 100,0,100) : 100) + '%"></i></div>' : '') +
      '<h4>能力 <small>总和 ' + total + '</small></h4><div class="sheet-stats">' + rows.map(([name,value,bonus]) => '<div class="sheet-stat"><span>' + name + '</span><i style="--fill:' + clamp((value+bonus)/40*100,0,100) + '%"></i><b>' + value + (bonus ? '<small>+' + bonus + '</small>' : '') + '</b></div>').join('') + '</div>' +
      '<h4>战斗能力</h4><dl class="sheet-derived">' + [['命中',C.hitOf(u)],['必杀',C.critRateOf(u)+'%'],['攻速',C.attackSpeedOf(u,map)],['回避',C.avoidOf(u,map)],['必杀回避',C.critAvoidOf(u)]].map(([n,v]) => '<div><dt>' + n + '</dt><dd>' + v + '</dd></div>').join('') + '</dl></section>' +
      '<section class="sheet-column"><h4>装备</h4>' + itemRow(w,u.inventory.find(i => i.id === u.weaponId && i.uses > 0),true) + (u.equippedAccessory ? itemRow(M.Inventory.item(u.equippedAccessory)) : '<div class="sheet-empty-row">无辅助装备</div>') +
      '<div class="sheet-weapon-values"><span>威力 <b>' + (w.might||0) + '</b></span><span>命中 <b>' + (w.hit||0) + '</b></span><span>重量 <b>' + (w.weight||0) + '</b></span><span>射程 <b>' + w.range.join('–') + '</b></span></div>' +
      '<h4>持有物品 <small>' + u.inventory.length + ' / 5</small></h4><div class="sheet-inventory">' + Array.from({length:5},(_,n) => { const slot=u.inventory[n]; return slot ? itemRow(M.Inventory.item(slot.id),slot) : '<div class="sheet-empty-row">—</div>'; }).join('') + '</div>' +
      '<h4>战技 <small>' + arts.length + '</small></h4>' + (arts.length ? arts.map(a => skill(a.name,a.cost ? '耐久 −' + a.cost : '辅助',a.description)).join('') : '<div class="sheet-empty-row">尚未习得</div>') + '</section>' +
      '<section class="sheet-column"><h4>特技</h4><div class="sheet-skill-list">' + (talentRows || '<div class="sheet-empty-row">暂无特技</div>') + '</div><h4>装备技能 <small>' + abilities.length + ' / 5</small></h4>' + (equipped || '<div class="sheet-empty-row">暂无装备技能</div>') +
      (p && u.side === 'player' ? '<h4>职业专精</h4><div class="sheet-mastery"><strong>' + esc(u.className) + '</strong><span>' + (p.mastered ? '已专精' : p.xp + ' / ' + p.required) + '</span><i style="--fill:' + clamp(p.xp / p.required * 100,0,100) + '%"></i></div>' + p.rewards.map(r => skill(r.name,'专精奖励 · ' + (r.kind === 'art' ? '战技' : '技能'),r.description,p.mastered)).join('') : '') + '</section></div>';
  }

  const baseSheet = EP.renderFormationDetail;
  EP.renderFormationDetail = function () {
    const active = this.loadoutTab || 'stats';
    this.dom.formation.classList.toggle('is-status-sheet', active === 'stats');
    if (active !== 'stats') return baseSheet.call(this);
    const u = this.players().find(unit => unit.id === this.selectedUnitId);
    if (!u) return baseSheet.call(this);
    this.dom.formationDetail.innerHTML = '<nav class="loadout-tabs" aria-label="角色资料页">' +
      tabs.map(([id,name]) => '<button type="button" data-loadout-tab="' + id + '" aria-pressed="' + (id === active) + '">' + name + '</button>').join('') + '</nav>' +
      statusSheet(u, this.ui.game.map);
    this.drawPortrait(this.dom.formationDetail.querySelector('[data-sheet-portrait]'),u,true);
  };

  const directions = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] };
  const controls = root => Array.from(root.querySelectorAll('button:not(:disabled), summary'))
    .filter(element => element.getClientRects().length);

  const baseBind = UP.bindEvents;
  UP.bindEvents = function () {
    baseBind.call(this);
    this.battleShell = document.getElementById('game-shell');
    this.unitSheet = document.getElementById('battle-unit-sheet');
    this.mapPeek = document.getElementById('unit-peek');
    if (!this.unitSheet || !this.mapPeek) return;
    this.peekFields = Object.fromEntries(['portrait','name','class','weapon','fill','hp','stats']
      .map(name => [name, document.getElementById('unit-peek-' + name)]));
    this.minimap = document.getElementById('battle-minimap');
    const minimapButton = document.getElementById('minimap-btn');
    minimapButton?.addEventListener('click', () => {
      this.minimap.hidden = !this.minimap.hidden;
      minimapButton.setAttribute('aria-pressed', String(!this.minimap.hidden));
      this.scheduleMinimap();
    });
    this.mapPeek.addEventListener('click', () => this.openUnitSheet());
    this.mapPeek.addEventListener('pointerleave', event => {
      if (this.unitSheet.hidden && event.pointerType !== 'touch' && event.relatedTarget !== this.dom.board) this.renderMapPeek(null);
    });
    document.getElementById('battle-sheet-close').addEventListener('click', () => this.closeUnitSheet());
    const viewport = this.dom.boardViewport;
    viewport.addEventListener('scroll', () => {
      this.positionForecast();
      this.scheduleMinimap();
    }, {passive:true});
    new ResizeObserver(() => this.layoutBoard()).observe(viewport.parentElement);
    let drag = null;
    viewport.addEventListener('pointerdown', event => {
      if (event.button !== 1) return;
      event.preventDefault();
      drag = { id:event.pointerId, x:event.clientX, y:event.clientY, left:viewport.scrollLeft, top:viewport.scrollTop };
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-panning');
      this.focusMapCell(null);
    });
    viewport.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const rotated = this.battleShell.dataset.rotated === 'true';
      const scale = M.Viewport.measure(global.innerWidth, global.innerHeight).scale;
      const dx = (event.clientX - drag.x) / scale, dy = (event.clientY - drag.y) / scale;
      viewport.scrollLeft = drag.left - (rotated ? dy : dx);
      viewport.scrollTop = drag.top - (rotated ? -dx : dy);
    });
    viewport.addEventListener('lostpointercapture', () => {
      drag = null;
      viewport.classList.remove('is-panning');
    });
    viewport.addEventListener('auxclick', event => { if (event.button === 1) event.preventDefault(); });
    this.watchBattleGamepad();
  };

  UP.renderMapPeek = function (unit) {
    if (!this.mapPeek) return;
    const visible = unit && !unit.dead && this.game.isUnitVisible(unit);
    const enemy = visible && unit.side === 'enemy';
    const threatId = enemy && (this.mode === 'idle' || this.mode === 'move') ? unit.id : null;
    if (threatId !== this.peekThreatId) {
      this.peekThreatId = threatId;
      this.peekThreatTiles = threatId ? this.game.getEnemyThreatTiles(unit) : new Set();
      this.renderer.setView({ ...this.renderer.view, peekThreatTiles:this.peekThreatTiles });
    }
    this.scheduleMinimap();
    const previous = this.mapPeek.dataset.unit;
    if (!visible) {
      this.mapPeek.hidden = true;
      delete this.mapPeek.dataset.unit;
      return;
    }
    this.mapPeek.hidden = false;
    this.mapPeek.dataset.unit = unit.id;
    this.mapPeek.dataset.side = unit.side;
    const board = this.dom.board, viewport = this.dom.boardViewport, tile = M.CONFIG.TILE;
    const point = M.MapProjection.project(this.renderer.projection,(unit.x+.5)*tile,(unit.y+.5)*tile);
    const x = point.x / this.renderer.logicalWidth * board.offsetWidth - viewport.scrollLeft;
    const y = point.y / this.renderer.logicalHeight * board.offsetHeight - viewport.scrollTop;
    this.mapPeek.classList.toggle('avoids-cursor', enemy ? x < 270 && y < 278 : x < 295 && y > viewport.clientHeight - 145);
    const fields = this.peekFields;
    if (previous !== unit.id) {
      this.drawPortrait(fields.portrait, unit, { transparent:enemy });
      fields.name.textContent = unit.name;
      if (!global.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.peekAnimation?.cancel();
        this.peekAnimation = fields.portrait.animate([{ opacity:.45 },{ opacity:1 }], { duration:120 });
      }
    }
    fields.class.textContent = unit.className + ' · Lv.' + unit.level;
    fields.weapon.textContent = unit.weapon.name + (unit.acted ? ' · 已行动' : '');
    fields.hp.textContent = unit.hp + '/' + unit.maxHp;
    fields.fill.style.width = clamp(unit.hp / unit.maxHp * 100, 0, 100) + '%';
    fields.stats.hidden = !enemy;
    if (enemy) {
      const combat = M.Combat, map = this.game.map;
      const stats = [[combat.damageTypeOf(unit.weapon)==='magic'?'魔攻':'物攻',combat.baseAttackOf(unit,map)],
        ['命中',combat.hitOf(unit)],['守备',combat.defenseOf(unit,map,false)],['魔防',combat.defenseOf(unit,map,true)]];
      const values = stats.map(([label,value]) => '<span>' + label + ' <b>' + value + '</b></span>').join('');
      if (fields.stats.innerHTML !== values) fields.stats.innerHTML = values;
    }
  };

  UP.scheduleMinimap = function () {
    if (!this.minimap || this.minimap.hidden || this.minimapRaf) return;
    this.minimapRaf = global.requestAnimationFrame(() => {
      this.minimapRaf = 0;
      this.drawMinimap();
    });
  };

  UP.positionForecast = function () {
    const forecast = this.dom.contextText?.querySelector?.('.combat-forecast');
    const target = forecast && this.game.getUnit(this.hoveredTargetId);
    const active = target && this.getAttackUnit();
    if (!active) return;
    const viewport = this.dom.boardViewport, board = this.dom.board;
    const width = viewport.clientWidth, height = viewport.clientHeight, tile = M.CONFIG.TILE;
    const pixels = [active,target].map(unit => {
      const p = M.MapProjection.project(this.renderer.projection,(unit.x+.5)*tile,(unit.y+.5)*tile);
      return {
        x:p.x/this.renderer.logicalWidth*board.offsetWidth-viewport.scrollLeft,
        y:p.y/this.renderer.logicalHeight*board.offsetHeight-viewport.scrollTop
      };
    });
    const bottom = pixels.filter(point => point.y > height-275);
    const flank = width-Math.min(895,width-82)-25;
    if (bottom.length && bottom.every(point=>point.x<flank)) forecast.dataset.dock = 'right';
    else if (bottom.length && bottom.every(point=>point.x>width-flank)) forecast.dataset.dock = 'left';
    else if (bottom.length && pixels.every(point=>point.y>360)) forecast.dataset.dock = 'top';
    else forecast.dataset.dock = 'center';
  };

  UP.drawMinimap = function () {
    const canvas = this.minimap, game = this.game, map = game.map;
    const ctx = canvas.getContext('2d'), {width,height} = canvas;
    const tile = Math.min((width-12)/map.cols,(height-12)/map.rows);
    const left = (width-map.cols*tile)/2, top = (height-map.rows*tile)/2;
    ctx.fillStyle = '#201b2b';
    ctx.fillRect(0,0,width,height);
    ctx.save();
    ctx.translate(left,top);
    ctx.beginPath();
    ctx.rect(0,0,map.cols*tile,map.rows*tile);
    ctx.clip();
    const colors = { water:'#3e6180', forest:'#596c55', fort:'#839f85', heal_tile:'#88a98b',
      avoid_tile:'#7a9ab2', gate:'#988563', road:'#948b86' };
    for (let y=0;y<map.rows;y++) for (let x=0;x<map.cols;x++) {
      if (game.stage===4 && !game.isVisible(x,y)) continue;
      const terrain = M.Grid.terrainAt(map,x,y);
      ctx.fillStyle = colors[terrain.id] || (terrain.blocked ? '#3a3245' : '#746879');
      ctx.fillRect(x*tile,y*tile,tile+.25,tile+.25);
    }
    const viewport = this.dom.boardViewport, board = this.dom.board, v = this.renderer.projection;
    const projectViewport = (x,y) => M.MapProjection.unproject(v,x/Math.max(1,board.offsetWidth)*v.width,y/Math.max(1,board.offsetHeight)*v.height);
    const x1=viewport.scrollLeft, y1=viewport.scrollTop, x2=x1+viewport.clientWidth, y2=y1+viewport.clientHeight;
    ctx.beginPath();
    for (const [x,y] of [[x1,y1],[x2,y1],[x2,y2],[x1,y2]]) {
      const p = projectViewport(x,y);
      ctx.lineTo(p.x/M.CONFIG.TILE*tile,p.y/M.CONFIG.TILE*tile);
    }
    ctx.closePath();
    ctx.strokeStyle = '#f4dca5';
    ctx.stroke();
    for (const unit of game.living()) {
      if (!game.isUnitVisible(unit)) continue;
      const x=(unit.x+.5)*tile, y=(unit.y+.5)*tile;
      ctx.fillStyle = unit.side==='enemy' ? '#f6a0af' : unit.side==='ally' ? '#a9db94' : '#9bd4ff';
      ctx.beginPath();
      ctx.arc(x,y,unit.boss?tile*.48:Math.max(1.4,tile*.33),0,Math.PI*2);
      ctx.fill();
    }
    if (this.mapCursor) {
      ctx.strokeStyle = '#fff0c3';
      ctx.strokeRect(this.mapCursor.x*tile-.5,this.mapCursor.y*tile-.5,tile+1,tile+1);
    }
    ctx.restore();
  };

  UP.handleHudBrowse = function (direction) {
    if (this.busy || this.dom.battleMenu.open) return false;
    if (this.mode === 'attack') return this.cycleForecastWeapon(direction);
    if (!['idle','move'].includes(this.mode) || this.mapPeek.dataset.side!=='enemy' || this.mapPeek.hidden) return false;
    const enemies = this.game.living('enemy').filter(unit => this.game.isUnitVisible(unit));
    const index = enemies.findIndex(unit => unit.id === this.mapPeek.dataset.unit);
    if (index < 0 || enemies.length < 2) return false;
    const unit = enemies[(index + direction + enemies.length) % enemies.length];
    this.revealCell(unit.x,unit.y);
    this.focusMapCell({x:unit.x,y:unit.y});
    return true;
  };

  UP.battleHasFocus = function () {
    return !this.chapterOpen && !this.battleShell.querySelector(
      ':scope > :is(.entry-screen,.retreat-screen,.formation-screen,.equipment-screen,.shop-screen):not([hidden])'
    );
  };

  UP.openUnitSheet = function () {
    if (!this.unitSheet?.hidden || !this.battleHasFocus() || this.busy || !this.dom.overlayRoot.hidden || this.cutinSkip) return false;
    const id = this.mapPeek.dataset.unit || this.hoveredTargetId || this.activeId || this.inspectedId;
    const unit = this.game.getUnit(id);
    if (!unit || !this.game.isUnitVisible(unit)) return false;
    const content = document.getElementById('battle-sheet-content');
    content.innerHTML = statusSheet(unit, this.game.map);
    const portrait = content.querySelector('[data-sheet-portrait]');
    if (M.entry) M.entry.drawPortrait(portrait, unit, true);
    else this.drawPortrait(portrait, unit);
    this.sheetReturnFocus = document.activeElement;
    this.sheetInert = [...this.battleShell.children].filter(element => element !== this.unitSheet && !element.inert);
    this.unitSheet.hidden = false;
    this.sheetInert.forEach(element => { element.inert = true; });
    this.scheduleAutoEndTurn();
    this.unitSheet.querySelector('button').focus({ preventScroll:true });
    return true;
  };

  UP.closeUnitSheet = function () {
    if (!this.unitSheet || this.unitSheet.hidden) return;
    this.unitSheet.hidden = true;
    this.sheetInert.forEach(element => { element.inert = false; });
    const restore = this.sheetReturnFocus;
    (restore?.isConnected && restore.getClientRects().length && restore !== document.body ? restore : this.dom.board)
      .focus({ preventScroll:true });
    this.scheduleAutoEndTurn();
  };

  UP.handleUnitSheetKey = function (event) {
    if (!this.unitSheet || this.unitSheet.hidden) return false;
    if (event.key === 'Escape' || event.key.toLowerCase() === 'x') {
      event.preventDefault();
      if (!event.repeat) this.closeUnitSheet();
    } else if (event.key === 'Tab') {
      const items = controls(this.unitSheet);
      const beyond = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === beyond) {
        event.preventDefault();
        (event.shiftKey ? items.at(-1) : items[0]).focus();
      }
    }
    return true;
  };

  UP.moveMapCursor = function (direction) {
    let [dx,dy] = direction;
    if (this.battleShell.dataset.rotated === 'true') [dx,dy] = [dy,-dx];
    const origin = this.mapCursor || this.game.getUnit(this.activeId) || this.game.living('player')[0];
    if (!origin) return;
    const cell = { x:clamp(origin.x + dx, 0, this.game.map.cols - 1), y:clamp(origin.y + dy, 0, this.game.map.rows - 1) };
    this.revealCell(cell.x, cell.y);
    this.focusMapCell(cell);
  };

  UP.handleMapKey = function (event) {
    if (this.busy || !this.game.isPlayerPhase() || !['idle','move','warp'].includes(this.mode) ||
        this.dom.battleMenu?.open || (event.target !== this.dom.board && event.target !== document.body)) return false;
    if (directions[event.key]) {
      event.preventDefault();
      this.moveMapCursor(directions[event.key]);
      return true;
    }
    if (event.key === 'Enter' && !event.repeat && this.mapCursor) {
      event.preventDefault();
      this.activateMapCell(this.mapCursor);
      return true;
    }
    return false;
  };

  UP.watchBattleGamepad = function () {
    if (typeof navigator.getGamepads !== 'function') return;
    let prior = [], held = '', nextMove = 0, frame = 0;
    const poll = time => {
      let pad;
      try {
        pad = Array.from(navigator.getGamepads()).find(Boolean);
      } catch (error) {
        if (error.name !== 'SecurityError') throw error;
      }
      if (!pad) {
        prior = [];
        held = '';
        frame = 0;
        return;
      }
      frame = global.requestAnimationFrame(poll);
      const pressed = pad.buttons.map(button => button.pressed);
      const once = index => pressed[index] && !prior[index];
      const nintendo = /nintendo|switch|057e/i.test(pad.id);
      const detail = once(nintendo ? 3 : 2), confirm = once(nintendo ? 1 : 0), cancel = once(nintendo ? 0 : 1);
      const browse = once(4) ? -1 : once(5) ? 1 : 0;
      const [x = 0,y = 0] = pad.axes;
      const horizontal = Math.abs(x) > Math.abs(y);
      const key = [14,15,12,13].map((index,i) => pressed[index] && Object.keys(directions)[i]).find(Boolean) ||
        (horizontal ? x < -.55 ? 'ArrowLeft' : x > .55 ? 'ArrowRight' : '' : y < -.55 ? 'ArrowUp' : y > .55 ? 'ArrowDown' : '');
      const step = key && (key !== held || time >= nextMove) ? key : '';
      if (step) nextMove = time + (key === held ? 115 : 235);
      held = key;
      prior = pressed;
      if (detail || confirm || cancel || step || browse) this.handleBattleGamepad({ detail,confirm,cancel,step,browse });
    };
    const start = () => { if (!frame) frame = global.requestAnimationFrame(poll); };
    global.addEventListener('gamepadconnected', start);
    start();
  };

  UP.handleBattleGamepad = function ({ detail,confirm,cancel,step,browse }) {
    if (!this.battleHasFocus()) return;
    if (!this.unitSheet.hidden && (detail || cancel)) { this.closeUnitSheet(); return; }
    if (detail && this.unitSheet.hidden && this.openUnitSheet()) return;
    if (cancel && this.unitSheet.hidden) {
      if (this.cutinSkip) this.cutinSkip();
      else if (this.dom.battleMenu.open) this.dom.battleMenu.open = false;
      else this.cancelCurrent();
      return;
    }
    const menu = !this.unitSheet.hidden ? this.unitSheet :
      !this.dom.overlayRoot.hidden ? this.dom.overlayCard :
      this.dom.battleMenu.open ? this.dom.battleMenu :
      this.mode === 'action' && !this.commandRoot?.hidden ? this.commandRoot : null;
    if (menu) {
      const items = controls(menu);
      const index = items.indexOf(document.activeElement);
      if (step && items.length) {
        const delta = step === 'ArrowUp' || step === 'ArrowLeft' ? -1 : 1;
        items[index < 0 ? 0 : (index + delta + items.length) % items.length].focus();
      } else if (confirm) {
        (items[index] || menu.querySelector('[data-confirm]') || items[0])?.click();
      }
      return;
    }
    if (this.busy || !this.game.isPlayerPhase()) return;
    if (browse && this.handleHudBrowse(browse)) return;
    if (step) {
      if (this.mode === 'attack') this.cycleAttackTarget(step === 'ArrowLeft' || step === 'ArrowUp' ? -1 : 1);
      else this.moveMapCursor(directions[step]);
    }
    if (confirm) {
      if (this.mode === 'attack') {
        if (this.hoveredTargetId) this.confirmAttackTarget();
        else this.cycleAttackTarget(1);
      } else {
        const unit = this.game.getUnit(this.activeId) || this.game.living('player')[0];
        this.activateMapCell(this.mapCursor || (unit && { x:unit.x, y:unit.y }));
      }
    }
  };
})(window);
