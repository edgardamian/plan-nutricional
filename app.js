// ============================================================================
// Mi Plan Nutricional & Calculadora de Calorías - Lógica Interactiva
// ============================================================================

(function () {
  'use strict';

  const STORAGE_KEY = 'mi_plan_nutricional_v1';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 50; // r=50 -> 314.159

  const EMOJI_CHOICES = ['🍳', '🥗', '🍗', '🥩', '🐟', '🌮', '🌯', '🥪', '🥣', '🥤', '☕', '🍓', '🍌', '🥖', '🍞', '🌽', '🍚', '🧀', '🥞', '🍋', '🍈', '🍷', '🥬', '🍽️'];

  // --------------------------------------------------------------------------
  // State Management
  // --------------------------------------------------------------------------
  let state = loadState();
  let filterText = '';
  let activeView = 'menus'; // 'menus' | 'dishes'
  let libraryFilter = 'all'; // 'all' | 'custom' | 'pdf'
  let librarySearch = '';
  let builderDraft = createEmptyBuilderDraft();

  function createEmptyBuilderDraft() {
    return {
      editingId: null,
      name: '',
      icon: '🍽️',
      category: 'Comida',
      note: '',
      ingredients: []
    };
  }

  function uid(prefix = 'id') {
    return prefix + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.menus) && parsed.menus.length > 0) {
          if (!Array.isArray(parsed.catalog) || parsed.catalog.length === 0) {
            parsed.catalog = clone(window.FOOD_CATALOG);
          } else {
            // Sincronizar cupGrams, pieceGrams y nuevos alimentos base
            parsed.catalog.forEach(item => {
              const def = (window.FOOD_CATALOG || []).find(
                f => f.id === item.id || f.name.trim().toLowerCase() === String(item.name || '').trim().toLowerCase()
              );
              if (def) {
                if (!item.cupGrams && def.cupGrams) item.cupGrams = def.cupGrams;
                if (!item.pieceGrams && def.pieceGrams) item.pieceGrams = def.pieceGrams;
              }
            });
            const hasChipotleIng = parsed.catalog.some(f => f.id === 'aderezo_chipotle_casero');
            if (!hasChipotleIng) {
              const defChipotle = (window.FOOD_CATALOG || []).find(f => f.id === 'aderezo_chipotle_casero');
              if (defChipotle) parsed.catalog.push(clone(defChipotle));
            }
          }
          if (!Array.isArray(parsed.customDishes)) {
            parsed.customDishes = [];
          }
          if (!parsed.dailyLogs || typeof parsed.dailyLogs !== 'object') {
            parsed.dailyLogs = {};
          }
          if (!parsed.macroGoals) {
            parsed.macroGoals = { pPct: 25, cPct: 45, gPct: 30 };
          }
          if (!parsed.menus.some(m => m.id === parsed.activeMenuId)) {
            parsed.activeMenuId = parsed.menus[0].id;
          }
          // Migrar nombres con fechas de la versión inicial a Menú 1..5
          const renamedDefaults = {
            menu_lun_2_nov: { old: 'Lunes 2 de Noviembre', next: 'Menú 1' },
            menu_mar_3_nov: { old: 'Martes 3 de Noviembre', next: 'Menú 2' },
            menu_mie_4_nov: { old: 'Miércoles 4 de Noviembre', next: 'Menú 3' },
            menu_mie_2_dic: { old: 'Miércoles 2 de Diciembre', next: 'Menú 4' },
            menu_jue_3_dic: { old: 'Jueves 3 de Diciembre', next: 'Menú 5' }
          };
          parsed.menus.forEach(m => {
            const rule = renamedDefaults[m.id];
            if (rule && m.title === rule.old) {
              m.title = rule.next;
              m.shortTitle = rule.next;
            }
            // Ajustar automáticamente aderezos de lote a 30 ml consumidos la primera vez
            (m.meals || []).forEach(ml => {
              (ml.dishes || []).forEach(d => {
                if (d.icon === '🫓') d.icon = '🌽';
                if (
                  !d.portionMode &&
                  String(d.name || '').toLowerCase().includes('aderezo')
                ) {
                  d.portionMode = 'amount';
                  d.consumedAmount = 30;
                  d.consumedUnit = 'ml';
                }
                // Convertir platillos individuales de Tortilla de maíz / Bolillo a 1 pieza por defecto
                const dName = String(d.name || '').trim().toLowerCase();
                if (
                  dName === 'tortilla de maíz' &&
                  Array.isArray(d.ingredients) &&
                  d.ingredients.length === 1 &&
                  d.ingredients[0].unit === 'g' &&
                  Number(d.ingredients[0].amount) === 66
                ) {
                  d.ingredients[0].amount = 1;
                  d.ingredients[0].unit = 'pza';
                  d.ingredients[0].baseUnit = 'g';
                  d.ingredients[0].pieceGrams = 30;
                  d.ingredients[0].measure = '1 pieza (~30 g)';
                }
                if (
                  dName === 'bolillo' &&
                  Array.isArray(d.ingredients) &&
                  d.ingredients.length === 1 &&
                  d.ingredients[0].unit === 'g' &&
                  [80, 60, 30.8].includes(Number(d.ingredients[0].amount))
                ) {
                  d.ingredients[0].amount = 1;
                  d.ingredients[0].unit = 'pza';
                  d.ingredients[0].baseUnit = 'g';
                  d.ingredients[0].pieceGrams = 60;
                  d.ingredients[0].measure = '1 pieza (~60 g)';
                }
              });
            });
          });
          return parsed;
        }
      }
    } catch (e) {
      console.warn('No se pudo leer localStorage, usando valores por defecto.', e);
    }
    const defaultMenus = window.createDefaultMenus();
    return {
      menus: defaultMenus,
      catalog: clone(window.FOOD_CATALOG),
      customDishes: [],
      dailyLogs: {},
      activeMenuId: defaultMenus[0].id,
      kcalGoal: 2300,
      macroGoals: { pPct: 25, cPct: 45, gPct: 30 }
    };
  }

  function saveState(opts = {}) {
    try {
      if (!opts.skipTimestamp) {
        state.updatedAt = Date.now();
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!opts.skipCloud && typeof scheduleCloudPush === 'function') {
        scheduleCloudPush();
      }
    } catch (e) {
      console.warn('Error guardando estado:', e);
    }
  }

  function getActiveMenu() {
    return state.menus.find(m => m.id === state.activeMenuId) || state.menus[0];
  }

  function getEffectiveGoal(menu) {
    const custom = menu && Number(menu.customGoal);
    if (Number.isFinite(custom) && custom > 0) return custom;
    return Math.max(1, Number(state.kcalGoal) || 2300);
  }

  function getMacroTargetsGrams(kcalGoal) {
    const mg = state.macroGoals || { pPct: 25, cPct: 45, gPct: 30 };
    const pPct = Math.max(0, Number(mg.pPct) || 0);
    const cPct = Math.max(0, Number(mg.cPct) || 0);
    const gPct = Math.max(0, Number(mg.gPct) || 0);
    return {
      p: (kcalGoal * (pPct / 100)) / 4,
      c: (kcalGoal * (cPct / 100)) / 4,
      g: (kcalGoal * (gPct / 100)) / 9,
      pPct,
      cPct,
      gPct
    };
  }

  // --------------------------------------------------------------------------
  // Unidades de medida y equivalencias de taza (¼, ⅓, ½, ⅔, ¾, 1, 1½, 2, 3 tazas)
  // --------------------------------------------------------------------------
  const CUP_ORDER = [
    '1/4 taza',
    '1/3 taza',
    '1/2 taza',
    '2/3 taza',
    '3/4 taza',
    'taza',
    '1 1/2 tazas',
    '2 tazas',
    '2 1/2 tazas',
    '3 tazas'
  ];

  const CUP_UNIT_FACTORS = {
    '1/4 taza': 0.25,
    '1/3 taza': 1 / 3,
    '1/2 taza': 0.5,
    '2/3 taza': 2 / 3,
    '3/4 taza': 0.75,
    'taza': 1,
    '1 1/2 tazas': 1.5,
    '2 tazas': 2,
    '2 1/2 tazas': 2.5,
    '3 tazas': 3
  };

  const UNIT_OPTIONS = [
    { value: 'g', label: 'g' },
    { value: 'ml', label: 'ml' },
    { value: 'pza', label: 'pza' },
    { value: '1/4 taza', label: '¼ taza' },
    { value: '1/3 taza', label: '⅓ taza' },
    { value: '1/2 taza', label: '½ taza' },
    { value: '2/3 taza', label: '⅔ taza' },
    { value: '3/4 taza', label: '¾ taza' },
    { value: 'taza', label: '1 taza' },
    { value: '1 1/2 tazas', label: '1 ½ tazas' },
    { value: '2 tazas', label: '2 tazas' },
    { value: '2 1/2 tazas', label: '2 ½ tazas' },
    { value: '3 tazas', label: '3 tazas' }
  ];

  function isCupUnit(unit) {
    return Object.prototype.hasOwnProperty.call(CUP_UNIT_FACTORS, unit);
  }

  function stepCupUnit(ing, dir) {
    const idx = CUP_ORDER.indexOf(ing.unit);
    const curr = idx >= 0 ? idx : CUP_ORDER.indexOf('taza');
    const nextIdx = Math.max(0, Math.min(CUP_ORDER.length - 1, curr + dir));
    ing.unit = CUP_ORDER[nextIdx];
    ing.amount = 1;
  }

  function formatCupEquivText(ing) {
    if (!isCupUnit(ing.unit)) return '';
    const grams = Math.round((Number(ing.amount) || 1) * CUP_UNIT_FACTORS[ing.unit] * getCupGrams(ing));
    return `~${grams} ${getIngredientBaseUnit(ing)}`;
  }

  function getUnitLabel(unit) {
    const found = UNIT_OPTIONS.find(u => u.value === unit);
    return found ? found.label : unit;
  }

  function renderUnitOptionsHtml(selectedUnit) {
    return UNIT_OPTIONS.map(
      u => `<option value="${u.value}" ${selectedUnit === u.value ? 'selected' : ''}>${u.label}</option>`
    ).join('');
  }

  function findDefaultCatalogMeta(ing) {
    if (!ing) return null;
    const all = [...(state.catalog || []), ...(window.FOOD_CATALOG || [])];
    if (ing.catalogId) {
      const byId = all.find(f => f.id === ing.catalogId);
      if (byId) return byId;
    }
    const clean = String(ing.name || '').trim().toLowerCase();
    if (!clean) return null;
    return all.find(f => f.name.trim().toLowerCase() === clean) || null;
  }

  function getIngredientBaseUnit(ing) {
    if (ing.baseUnit === 'ml' || ing.baseUnit === 'g') return ing.baseUnit;
    if (ing.unit === 'ml' || ing.unit === 'g') return ing.unit;
    const meta = findDefaultCatalogMeta(ing);
    if (meta && (meta.unit === 'ml' || meta.unit === 'g')) return meta.unit;
    return 'g';
  }

  function getCupGrams(ing) {
    const explicit = Number(ing.cupGrams);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    const clean = String(ing.name || '').trim().toLowerCase();
    const sources = [state.catalog || [], window.FOOD_CATALOG || []];
    for (const list of sources) {
      const hit =
        (ing.catalogId && list.find(f => f.id === ing.catalogId && Number(f.cupGrams) > 0)) ||
        (clean && list.find(f => f.name.trim().toLowerCase() === clean && Number(f.cupGrams) > 0));
      if (hit) return Number(hit.cupGrams);
    }
    return getIngredientBaseUnit(ing) === 'ml' ? 240 : 150;
  }

  function getPieceGrams(ing) {
    if (!ing) return 0;
    if (ing.baseUnit === 'pza') return 0;
    const explicit = Number(ing.pieceGrams);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;
    const clean = String(ing.name || '').trim().toLowerCase();
    const sources = [state.catalog || [], window.FOOD_CATALOG || []];
    for (const list of sources) {
      const hit =
        (ing.catalogId && list.find(f => f.id === ing.catalogId && Number(f.pieceGrams) > 0)) ||
        (clean && list.find(f => f.name.trim().toLowerCase() === clean && Number(f.pieceGrams) > 0));
      if (hit) return Number(hit.pieceGrams);
    }
    return 0;
  }

  function formatIngBaseLabel(ing) {
    if (ing.unit === 'pza') {
      const pg = getPieceGrams(ing);
      if (pg > 0) {
        const pKcal = (Number(ing.kcal100) || 0) * (pg / 100);
        return `${fmt(pKcal)} / pza (${Math.round(pg)}g)`;
      }
      return `${fmt(ing.kcal100)} / pza`;
    }
    if (isCupUnit(ing.unit)) {
      const cupG = getCupGrams(ing);
      const baseU = getIngredientBaseUnit(ing);
      return `1 taza = ${Math.round(cupG)} ${baseU}`;
    }
    return `${fmt(ing.kcal100)} / 100${ing.unit}`;
  }

  function convertIngredientUnit(ing, newUnit) {
    const oldUnit = ing.unit;
    if (oldUnit === newUnit) return;

    // Guardar unidad base g/ml antes de cambiar a taza o pza
    if (oldUnit === 'g' || oldUnit === 'ml') {
      ing.baseUnit = oldUnit;
    }

    const cupG = getCupGrams(ing);
    ing.cupGrams = cupG;
    const pieceG = getPieceGrams(ing);
    if (pieceG > 0) ing.pieceGrams = pieceG;

    // Al elegir una medida de taza (ej. ½ taza, ¼ taza, 1 taza), esa medida ES la cantidad exacta
    if (isCupUnit(newUnit)) {
      ing.unit = newUnit;
      ing.amount = 1;
      return;
    }

    // Al volver de taza o pza a g / ml, convertir a los gramos/ml equivalentes
    if (isCupUnit(oldUnit) && (newUnit === 'g' || newUnit === 'ml')) {
      const grams = (Number(ing.amount) || 1) * CUP_UNIT_FACTORS[oldUnit] * cupG;
      ing.unit = newUnit;
      ing.amount = Math.round(grams);
      return;
    }

    if (oldUnit === 'pza' && (newUnit === 'g' || newUnit === 'ml') && pieceG > 0) {
      ing.unit = newUnit;
      ing.amount = Math.round((Number(ing.amount) || 1) * pieceG);
      return;
    }

    if (newUnit === 'pza' && (oldUnit === 'g' || oldUnit === 'ml' || isCupUnit(oldUnit))) {
      const curGrams = isCupUnit(oldUnit)
        ? (Number(ing.amount) || 1) * CUP_UNIT_FACTORS[oldUnit] * cupG
        : Number(ing.amount) || 0;
      ing.unit = newUnit;
      if (pieceG > 0 && curGrams > 0) {
        ing.amount = Math.max(0.5, Math.round((curGrams / pieceG) * 2) / 2);
      } else {
        ing.amount = 1;
      }
      return;
    }

    ing.unit = newUnit;
  }

  // --------------------------------------------------------------------------
  // Nutrition Calculations
  // --------------------------------------------------------------------------
  function calcIngredient(ing, servings = 1) {
    const amount = Math.max(0, Number(ing.amount) || 0);
    const mult = Number(servings) || 1;
    let factor;
    if (ing.unit === 'pza') {
      const pg = getPieceGrams(ing);
      factor = pg > 0 ? (amount * pg * mult) / 100 : amount * mult;
    } else if (isCupUnit(ing.unit)) {
      const grams = amount * CUP_UNIT_FACTORS[ing.unit] * getCupGrams(ing) * mult;
      factor = grams / 100;
    } else {
      factor = (amount * mult) / 100;
    }
    return {
      kcal: (Number(ing.kcal100) || 0) * factor,
      p: (Number(ing.p100) || 0) * factor,
      c: (Number(ing.c100) || 0) * factor,
      g: (Number(ing.g100) || 0) * factor
    };
  }

  function calcDishTotalWeight(dish) {
    return (dish.ingredients || []).reduce((sum, ing) => {
      const amt = Math.max(0, Number(ing.amount) || 0);
      if (isCupUnit(ing.unit)) {
        return sum + amt * CUP_UNIT_FACTORS[ing.unit] * getCupGrams(ing);
      }
      if (ing.unit === 'pza') {
        const pg = getPieceGrams(ing);
        return sum + amt * (pg > 0 ? pg : 50);
      }
      return sum + amt;
    }, 0);
  }

  function getDishEffectiveYield(dish) {
    const custom = Number(dish.batchYield);
    if (Number.isFinite(custom) && custom > 0) return custom;
    return calcDishTotalWeight(dish);
  }

  function getDishMultiplier(dish) {
    if (dish && dish.portionMode === 'amount') {
      const totalYield = getDishEffectiveYield(dish);
      const consumed = Math.max(0, Number(dish.consumedAmount) || 0);
      return totalYield > 0 ? consumed / totalYield : 0;
    }
    return Number(dish && dish.servings) || 1;
  }

  function inferBatchUnit(dish) {
    const name = String(dish.name || '').toLowerCase();
    if (/aderezo|salsa|licuado|agua|leche|jugo|vinagreta|crema/.test(name)) return 'ml';
    let mlSum = 0;
    let gSum = 0;
    (dish.ingredients || []).forEach(ing => {
      const base = getIngredientBaseUnit(ing);
      const w = isCupUnit(ing.unit) ? (Number(ing.amount) || 1) * CUP_UNIT_FACTORS[ing.unit] * getCupGrams(ing) : Number(ing.amount) || 0;
      if (base === 'ml') mlSum += w;
      else gSum += w;
    });
    return mlSum >= gSum ? 'ml' : 'g';
  }

  function calcDish(dish) {
    const mult = getDishMultiplier(dish);
    return (dish.ingredients || []).reduce(
      (acc, ing) => {
        const v = calcIngredient(ing, mult);
        acc.kcal += v.kcal;
        acc.p += v.p;
        acc.c += v.c;
        acc.g += v.g;
        return acc;
      },
      { kcal: 0, p: 0, c: 0, g: 0 }
    );
  }

  function calcMeal(meal) {
    return meal.dishes.reduce(
      (acc, dish) => {
        if (!dish.enabled) return acc;
        const v = calcDish(dish);
        acc.kcal += v.kcal;
        acc.p += v.p;
        acc.c += v.c;
        acc.g += v.g;
        return acc;
      },
      { kcal: 0, p: 0, c: 0, g: 0 }
    );
  }

  function calcMenu(menu) {
    return menu.meals.reduce(
      (acc, meal) => {
        const v = calcMeal(meal);
        acc.kcal += v.kcal;
        acc.p += v.p;
        acc.c += v.c;
        acc.g += v.g;
        return acc;
      },
      { kcal: 0, p: 0, c: 0, g: 0 }
    );
  }

  function fmt(num, dec = 0) {
    const n = Number(num) || 0;
    return dec === 0 ? Math.round(n).toLocaleString('es-MX') : n.toFixed(dec);
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --------------------------------------------------------------------------
  // Toast Notifications
  // --------------------------------------------------------------------------
  function showToast(msg) {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  // --------------------------------------------------------------------------
  // Datalist & Catalog Lookup
  // --------------------------------------------------------------------------
  function refreshFoodDatalist() {
    const dl = document.getElementById('foodCatalogDatalist');
    dl.innerHTML = state.catalog
      .map(f => `<option value="${escHtml(f.name)}">${escHtml(f.name)} (${f.kcal} kcal/${f.unit === 'pza' ? 'pza' : '100' + f.unit})</option>`)
      .join('');
  }

  function findCatalogByName(name) {
    const clean = String(name || '').trim().toLowerCase();
    if (!clean) return null;
    return state.catalog.find(f => f.name.trim().toLowerCase() === clean) || null;
  }

  // --------------------------------------------------------------------------
  // Render Top Tabs
  // --------------------------------------------------------------------------
  function renderDayTabs() {
    const wrap = document.getElementById('dayTabs');
    const html = state.menus
      .map(menu => {
        const totals = calcMenu(menu);
        const isActive = activeView === 'menus' && menu.id === state.activeMenuId;
        return `
          <button class="day-tab ${isActive ? 'active' : ''}" data-menu-id="${menu.id}">
            <span>${escHtml(menu.shortTitle || menu.title)}</span>
            <span class="day-tab-kcal" data-tab-kcal="${menu.id}">${fmt(totals.kcal)} kcal</span>
          </button>
        `;
      })
      .join('');

    wrap.innerHTML =
      html +
      `<button class="day-tab day-tab-add" id="btnAddMenuTab" title="Crear un nuevo menú personalizado">+ Nuevo menú</button>`;

    wrap.querySelectorAll('.day-tab[data-menu-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeMenuId = btn.dataset.menuId;
        saveState({ skipCloud: true, skipTimestamp: true });
        setActiveView('menus');
      });
    });

    document.getElementById('btnAddMenuTab').addEventListener('click', openNewMenuModal);

    // Sincronizar selector desplegable móvil
    const mobileSel = document.getElementById('mobileMenuSelect');
    if (mobileSel) {
      mobileSel.innerHTML = state.menus
        .map(menu => {
          const totals = calcMenu(menu);
          return `<option value="${menu.id}" ${menu.id === state.activeMenuId ? 'selected' : ''}>${escHtml(menu.title)} — ${fmt(totals.kcal)} kcal</option>`;
        })
        .join('');
    }
  }

  // --------------------------------------------------------------------------
  // Render / Update Dashboard (can be called live without tearing down DOM!)
  // --------------------------------------------------------------------------
  function updateDashboard() {
    const menu = getActiveMenu();
    const totals = calcMenu(menu);
    const goal = getEffectiveGoal(menu);
    const hasCustomGoal = Number(menu.customGoal) > 0;

    document.getElementById('currentMenuTitle').textContent = menu.title;
    document.getElementById('currentMenuSource').textContent = menu.sourcePdf
      ? `Archivo origen: ${menu.sourcePdf}`
      : 'Menú personalizado';
    document.getElementById('btnDeleteMenu').style.display = state.menus.length > 1 ? '' : 'none';
    const goalLabelEl = document.getElementById('goalBoxLabel');
    if (goalLabelEl) {
      goalLabelEl.textContent = hasCustomGoal ? `Meta de ${menu.shortTitle}` : 'Meta diaria';
    }

    const goalInput = document.getElementById('kcalGoalInput');
    if (document.activeElement !== goalInput) {
      goalInput.value = goal;
    }

    // Ring
    document.getElementById('totalKcal').textContent = fmt(totals.kcal);
    const ratio = totals.kcal / goal;
    const clamped = Math.min(ratio, 1);
    const ringFg = document.getElementById('kcalRingFg');
    ringFg.setAttribute('stroke-dashoffset', (RING_CIRCUMFERENCE * (1 - clamped)).toFixed(2));
    ringFg.classList.toggle('over-goal', totals.kcal > goal * 1.03);

    // Diff text
    const diff = Math.round(goal - totals.kcal);
    const diffEl = document.getElementById('kcalGoalDiff');
    if (diff >= 0) {
      diffEl.textContent = `Faltan ${diff.toLocaleString('es-MX')} kcal (${Math.round(ratio * 100)}%)`;
      diffEl.classList.remove('over');
    } else {
      diffEl.textContent = `+${Math.abs(diff).toLocaleString('es-MX')} kcal sobre meta (${Math.round(ratio * 100)}%)`;
      diffEl.classList.add('over');
    }

    // Macros
    const pKcal = totals.p * 4;
    const cKcal = totals.c * 4;
    const gKcal = totals.g * 9;
    const macroKcalSum = pKcal + cKcal + gKcal || 1;

    const pPct = Math.round((pKcal / macroKcalSum) * 100);
    const cPct = Math.round((cKcal / macroKcalSum) * 100);
    const gPct = Math.max(0, 100 - pPct - cPct);

    const targets = getMacroTargetsGrams(goal);

    document.getElementById('macroPGrams').textContent = `${fmt(totals.p, 1)} g`;
    document.getElementById('macroPPct').textContent = `${pPct}%`;
    document.getElementById('macroPKcal').textContent = `${fmt(pKcal)} kcal`;
    document.getElementById('macroPTarget').textContent = `Meta ${fmt(targets.p)} g`;
    document.getElementById('macroPBar').style.width = `${Math.min(100, targets.p > 0 ? (totals.p / targets.p) * 100 : 0).toFixed(1)}%`;

    document.getElementById('macroCGrams').textContent = `${fmt(totals.c, 1)} g`;
    document.getElementById('macroCPct').textContent = `${cPct}%`;
    document.getElementById('macroCKcal').textContent = `${fmt(cKcal)} kcal`;
    document.getElementById('macroCTarget').textContent = `Meta ${fmt(targets.c)} g`;
    document.getElementById('macroCBar').style.width = `${Math.min(100, targets.c > 0 ? (totals.c / targets.c) * 100 : 0).toFixed(1)}%`;

    document.getElementById('macroGGrams').textContent = `${fmt(totals.g, 1)} g`;
    document.getElementById('macroGPct').textContent = `${gPct}%`;
    document.getElementById('macroGKcal').textContent = `${fmt(gKcal)} kcal`;
    document.getElementById('macroGTarget').textContent = `Meta ${fmt(targets.g)} g`;
    document.getElementById('macroGBar').style.width = `${Math.min(100, targets.g > 0 ? (totals.g / targets.g) * 100 : 0).toFixed(1)}%`;

    document.getElementById('barP').style.width = `${pPct}%`;
    document.getElementById('barC').style.width = `${cPct}%`;
    document.getElementById('barG').style.width = `${gPct}%`;

    // Tab pill for active day + mobile select label
    const tabKcalEl = document.querySelector(`[data-tab-kcal="${menu.id}"]`);
    if (tabKcalEl) {
      tabKcalEl.textContent = `${fmt(totals.kcal)} kcal`;
    }
    const mobileOpt = document.querySelector(`#mobileMenuSelect option[value="${menu.id}"]`);
    if (mobileOpt) {
      mobileOpt.textContent = `${menu.title} — ${fmt(totals.kcal)} kcal`;
    }

    // Meal quick pills
    const pillsBar = document.getElementById('mealPillsBar');
    pillsBar.innerHTML = menu.meals
      .map(meal => {
        const mt = calcMeal(meal);
        return `
          <a class="meal-pill" href="#meal-${meal.id}">
            <span>${escHtml(meal.name)}</span>
            <span class="meal-pill-kcal">${fmt(mt.kcal)} kcal</span>
          </a>
        `;
      })
      .join('');
  }

  // Update all live numbers inside meals/dishes/ingredients WITHOUT destroying focus
  function updateLiveTotalsInPlace() {
    const menu = getActiveMenu();

    menu.meals.forEach(meal => {
      const mt = calcMeal(meal);
      const mealKcalEl = document.querySelector(`[data-meal-kcal="${meal.id}"]`);
      const mealMacroEl = document.querySelector(`[data-meal-macros="${meal.id}"]`);
      if (mealKcalEl) mealKcalEl.textContent = `${fmt(mt.kcal)} kcal`;
      if (mealMacroEl) mealMacroEl.textContent = `P ${fmt(mt.p, 0)}g · C ${fmt(mt.c, 0)}g · G ${fmt(mt.g, 0)}g`;

      meal.dishes.forEach(dish => {
        const dt = calcDish(dish);
        const dishKcalEl = document.querySelector(`[data-dish-kcal="${dish.id}"]`);
        const dishMacroEl = document.querySelector(`[data-dish-macros="${dish.id}"]`);
        if (dishKcalEl) dishKcalEl.innerHTML = `${fmt(dt.kcal)} <small>kcal</small>`;
        if (dishMacroEl) {
          dishMacroEl.innerHTML = `
            <span class="mp">P ${fmt(dt.p, 1)}g</span>
            <span class="mc">C ${fmt(dt.c, 1)}g</span>
            <span class="mg">G ${fmt(dt.g, 1)}g</span>
          `;
        }

        const mult = getDishMultiplier(dish);
        const totalYieldEl = document.querySelector(`[data-dish-total-weight="${dish.id}"]`);
        if (totalYieldEl) {
          totalYieldEl.textContent = `de ${Math.round(getDishEffectiveYield(dish))}`;
        }
        dish.ingredients.forEach(ing => {
          const it = calcIngredient(ing, mult);
          const ingKcalEl = document.querySelector(`[data-ing-kcal="${ing.id}"]`);
          const ingMacroEl = document.querySelector(`[data-ing-macros="${ing.id}"]`);
          const ingBaseEl = document.querySelector(`[data-ing-base="${ing.id}"]`);
          if (ingKcalEl) ingKcalEl.textContent = `${fmt(it.kcal)} kcal`;
          if (ingMacroEl) ingMacroEl.textContent = `P ${fmt(it.p, 1)} · C ${fmt(it.c, 1)} · G ${fmt(it.g, 1)}`;
          if (ingBaseEl) {
            ingBaseEl.textContent = formatIngBaseLabel(ing);
          }
          const ingEquivEl = document.querySelector(`[data-ing-equiv="${ing.id}"]`);
          if (ingEquivEl) {
            ingEquivEl.textContent = formatCupEquivText(ing);
          }
        });
      });
    });

    updateDashboard();
    saveState();
  }

  // --------------------------------------------------------------------------
  // Render Meals & Dishes
  // --------------------------------------------------------------------------
  function renderMeals() {
    const menu = getActiveMenu();
    const container = document.getElementById('mealsContainer');
    const q = filterText.trim().toLowerCase();

    if (!menu.meals.length) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Este menú no tiene tiempos de comida todavía.</p>
          <button class="btn btn-primary" onclick="document.getElementById('btnAddMeal').click()">+ Agregar tiempo de comida</button>
        </div>
      `;
      return;
    }

    let anyVisible = false;

    const sectionsHtml = menu.meals
      .map(meal => {
        const visibleDishes = meal.dishes.filter(d => {
          if (!q) return true;
          if (d.name.toLowerCase().includes(q)) return true;
          if (meal.name.toLowerCase().includes(q)) return true;
          return d.ingredients.some(i => i.name.toLowerCase().includes(q));
        });

        if (q && visibleDishes.length === 0) return '';
        anyVisible = true;

        const mt = calcMeal(meal);

        const dishesHtml = visibleDishes.length
          ? visibleDishes.map(dish => renderDishCardHtml(meal.id, dish)).join('')
          : `<div class="empty-state" style="padding:18px;">Sin platillos en este horario. Haz clic en <strong>+ Platillo</strong> para agregar uno.</div>`;

        return `
          <section class="meal-section" id="meal-${meal.id}" data-meal-id="${meal.id}">
            <div class="meal-header">
              <div class="meal-header-left">
                <h3 class="meal-title">${escHtml(meal.name)}</h3>
                ${meal.time ? `<span class="meal-time-badge">🕒 ${escHtml(meal.time)}</span>` : ''}
                <button class="icon-btn-sm" data-action="copy-meal" data-meal-id="${meal.id}" title="Copiar texto de este tiempo de comida">📋</button>
                <button class="icon-btn-sm" data-action="edit-meal" data-meal-id="${meal.id}" title="Editar nombre/horario">✏️</button>
                <button class="icon-btn-sm danger" data-action="delete-meal" data-meal-id="${meal.id}" title="Eliminar tiempo de comida">🗑️</button>
              </div>
              <div class="meal-header-right">
                <div class="meal-subtotal">
                  <span data-meal-kcal="${meal.id}">${fmt(mt.kcal)} kcal</span>
                  <span class="meal-subtotal-macros" data-meal-macros="${meal.id}">P ${fmt(mt.p, 0)}g · C ${fmt(mt.c, 0)}g · G ${fmt(mt.g, 0)}g</span>
                </div>
                <button class="btn btn-soft btn-sm" data-action="add-dish" data-meal-id="${meal.id}">+ Platillo</button>
              </div>
            </div>
            <div class="dishes-list">${dishesHtml}</div>
          </section>
        `;
      })
      .join('');

    if (!anyVisible) {
      container.innerHTML = `<div class="empty-state">No se encontraron platillos ni ingredientes que coincidan con "<strong>${escHtml(filterText)}</strong>".</div>`;
      return;
    }

    container.innerHTML = sectionsHtml;
    bindMealsEvents();
  }

  function renderDishCardHtml(mealId, dish) {
    const dt = calcDish(dish);
    const mult = getDishMultiplier(dish);
    const isAmountMode = dish.portionMode === 'amount';
    const totalYield = Math.round(getDishEffectiveYield(dish));
    const consumedVal = dish.consumedAmount ?? 30;
    const consumedUnit = dish.consumedUnit || inferBatchUnit(dish);
    const servingsOptions = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 5, 6];

    const rowsHtml = dish.ingredients
      .map(ing => {
        const it = calcIngredient(ing, mult);
        const perLabel = ing.unit === 'pza' ? 'pza' : '100' + ing.unit;
        return `
          <tr data-ing-row="${ing.id}">
            <td class="ing-name-cell">
              <input
                type="text"
                class="ing-name-input"
                list="foodCatalogDatalist"
                value="${escHtml(ing.name)}"
                data-action="ing-name"
                data-meal-id="${mealId}"
                data-dish-id="${dish.id}"
                data-ing-id="${ing.id}"
                placeholder="Nombre del ingrediente"
              />
              <input
                type="text"
                class="ing-measure-input"
                value="${escHtml(ing.measure || '')}"
                data-action="ing-measure"
                data-meal-id="${mealId}"
                data-dish-id="${dish.id}"
                data-ing-id="${ing.id}"
                placeholder="Equivalencia (ej. 1 pieza, ½ taza)"
              />
            </td>
            <td style="white-space:nowrap;">
              ${
                isCupUnit(ing.unit)
                  ? `
                    <div class="cup-stepper">
                      <button type="button" class="qty-btn" data-action="qty-dec" data-meal-id="${mealId}" data-dish-id="${dish.id}" data-ing-id="${ing.id}" title="Medida anterior">−</button>
                      <select class="unit-select" data-action="ing-unit" data-meal-id="${mealId}" data-dish-id="${dish.id}" data-ing-id="${ing.id}">
                        ${renderUnitOptionsHtml(ing.unit)}
                      </select>
                      <button type="button" class="qty-btn" data-action="qty-inc" data-meal-id="${mealId}" data-dish-id="${dish.id}" data-ing-id="${ing.id}" title="Siguiente medida">+</button>
                    </div>
                    <span class="cup-equiv-tag" data-ing-equiv="${ing.id}">${formatCupEquivText(ing)}</span>
                  `
                  : `
                    <div class="qty-stepper">
                      <button type="button" class="qty-btn" data-action="qty-dec" data-meal-id="${mealId}" data-dish-id="${dish.id}" data-ing-id="${ing.id}" title="Disminuir cantidad">−</button>
                      <input
                        type="number"
                        class="qty-input"
                        min="0"
                        step="any"
                        value="${ing.amount}"
                        data-action="ing-amount"
                        data-meal-id="${mealId}"
                        data-dish-id="${dish.id}"
                        data-ing-id="${ing.id}"
                      />
                      <button type="button" class="qty-btn" data-action="qty-inc" data-meal-id="${mealId}" data-dish-id="${dish.id}" data-ing-id="${ing.id}" title="Aumentar cantidad">+</button>
                    </div>
                    <select class="unit-select" data-action="ing-unit" data-meal-id="${mealId}" data-dish-id="${dish.id}" data-ing-id="${ing.id}">
                      ${renderUnitOptionsHtml(ing.unit)}
                    </select>
                  `
              }
            </td>
            <td>
              <button
                type="button"
                class="kcal100-btn"
                data-action="edit-ing-nutr"
                data-meal-id="${mealId}"
                data-dish-id="${dish.id}"
                data-ing-id="${ing.id}"
                title="Haz clic para ajustar kcal, macros y peso de 1 taza"
              >
                <span data-ing-base="${ing.id}">${formatIngBaseLabel(ing)}</span> ✎
              </button>
            </td>
            <td style="text-align:right;">
              <div class="ing-kcal-val" data-ing-kcal="${ing.id}">${fmt(it.kcal)} kcal</div>
              <div class="ing-macros-val" data-ing-macros="${ing.id}">P ${fmt(it.p, 1)} · C ${fmt(it.c, 1)} · G ${fmt(it.g, 1)}</div>
            </td>
            <td style="text-align:right; width:36px;">
              <button
                type="button"
                class="icon-btn-sm danger"
                data-action="delete-ing"
                data-meal-id="${mealId}"
                data-dish-id="${dish.id}"
                data-ing-id="${ing.id}"
                title="Quitar ingrediente"
              >×</button>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <article class="dish-card ${dish.enabled ? '' : 'disabled'}" data-dish-id="${dish.id}">
        <div class="dish-header">
          <div class="dish-title-group">
            <input
              type="checkbox"
              class="dish-check"
              ${dish.enabled ? 'checked' : ''}
              data-action="toggle-dish"
              data-meal-id="${mealId}"
              data-dish-id="${dish.id}"
              title="Incluir o excluir platillo del total diario"
            />
            <div class="dish-emoji" title="Platillo">${escHtml(dish.icon || '🍽️')}</div>
            <input
              type="text"
              class="dish-name-input"
              value="${escHtml(dish.name)}"
              data-action="dish-name"
              data-meal-id="${mealId}"
              data-dish-id="${dish.id}"
              aria-label="Nombre del platillo"
            />
          </div>

          <div class="dish-controls">
            <div class="servings-control" title="Multiplicador de porciones o cantidad exacta consumida (ml/g)">
              <span>Porción</span>
              <select data-action="dish-servings" data-meal-id="${mealId}" data-dish-id="${dish.id}">
                ${servingsOptions
                  .map(v => `<option value="${v}" ${!isAmountMode && Number(dish.servings) === v ? 'selected' : ''}>${v}×</option>`)
                  .join('')}
                <option value="amount" ${isAmountMode ? 'selected' : ''}>Por ml/g</option>
              </select>
            </div>

            ${
              isAmountMode
                ? `
                  <div class="portion-amount-wrap" title="Cantidad que consumes de la receta completa (lote)">
                    <input
                      type="number"
                      class="portion-amount-input"
                      min="0"
                      step="any"
                      value="${consumedVal}"
                      data-action="dish-consumed"
                      data-meal-id="${mealId}"
                      data-dish-id="${dish.id}"
                      aria-label="Cantidad consumida"
                    />
                    <select class="portion-unit-select" data-action="dish-consumed-unit" data-meal-id="${mealId}" data-dish-id="${dish.id}">
                      <option value="ml" ${consumedUnit === 'ml' ? 'selected' : ''}>ml</option>
                      <option value="g" ${consumedUnit === 'g' ? 'selected' : ''}>g</option>
                    </select>
                    <span class="portion-total-hint" data-dish-total-weight="${dish.id}">de ${totalYield}</span>
                  </div>
                `
                : ''
            }

            <div class="dish-macro-mini" data-dish-macros="${dish.id}">
              <span class="mp">P ${fmt(dt.p, 1)}g</span>
              <span class="mc">C ${fmt(dt.c, 1)}g</span>
              <span class="mg">G ${fmt(dt.g, 1)}g</span>
            </div>

            <div class="dish-kcal-badge" data-dish-kcal="${dish.id}">${fmt(dt.kcal)} <small>kcal</small></div>

            <button type="button" class="icon-btn-sm" data-action="copy-dish" data-meal-id="${mealId}" data-dish-id="${dish.id}" title="Copiar texto del platillo (para otras apps o consultar)">📋</button>
            <button type="button" class="icon-btn-sm" data-action="swap-dish" data-meal-id="${mealId}" data-dish-id="${dish.id}" title="Cambiar por otro platillo">🔄</button>
            <button type="button" class="icon-btn-sm" data-action="edit-dish-meta" data-meal-id="${mealId}" data-dish-id="${dish.id}" title="Editar ícono, nota o duplicar">⚙️</button>
            <button type="button" class="icon-btn-sm danger" data-action="delete-dish" data-meal-id="${mealId}" data-dish-id="${dish.id}" title="Eliminar platillo">🗑️</button>
          </div>
        </div>

        ${dish.note ? `<div class="dish-note">💡 <strong>Nota:</strong> ${escHtml(dish.note)}</div>` : ''}

        <table class="ingredients-table">
          <thead>
            <tr>
              <th>Ingrediente</th>
              <th>Cantidad</th>
              <th>Referencia kcal</th>
              <th style="text-align:right;">Aporte</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="5" style="text-align:center;color:var(--text-light);padding:12px;">Sin ingredientes aún. Agrega uno abajo.</td></tr>`}
          </tbody>
        </table>

        <div class="dish-footer">
          <form class="quick-add-row" data-action="quick-add-ing" data-meal-id="${mealId}" data-dish-id="${dish.id}">
            <input
              type="text"
              name="ingName"
              list="foodCatalogDatalist"
              placeholder="+ Agregar ingrediente (escribe o elige del catálogo)..."
              required
            />
            <input type="number" name="ingAmount" min="0" step="any" value="50" placeholder="Cant." required />
            <select name="ingUnit" class="unit-select" style="margin-left:0;">
              ${renderUnitOptionsHtml('g')}
            </select>
            <button type="submit" class="btn btn-soft btn-xs">+ Agregar</button>
            <button type="button" class="btn btn-ghost btn-xs" data-action="online-add-ing" data-meal-id="${mealId}" data-dish-id="${dish.id}" title="Buscar calorías de un alimento en internet (Open Food Facts / USDA)">🌐 Buscar en línea</button>
          </form>
        </div>
      </article>
    `;
  }

  // --------------------------------------------------------------------------
  // Helpers to Locate Entities in Active Menu
  // --------------------------------------------------------------------------
  function findMeal(mealId) {
    return getActiveMenu().meals.find(m => m.id === mealId);
  }

  function findDish(mealId, dishId) {
    const meal = findMeal(mealId);
    return meal ? meal.dishes.find(d => d.id === dishId) : null;
  }

  function findIng(mealId, dishId, ingId) {
    const dish = findDish(mealId, dishId);
    return dish ? dish.ingredients.find(i => i.id === ingId) : null;
  }

  function smartStep(amount, unit) {
    if (unit === '1/2 taza' || unit === '1/3 taza' || unit === '1/4 taza') return 1;
    if (unit === 'taza' || unit === 'pza') return 0.5;
    if (amount <= 15) return 1;
    if (amount <= 50) return 5;
    return 10;
  }

  // --------------------------------------------------------------------------
  // Event Binding for Meals Container
  // --------------------------------------------------------------------------
  function bindMealsEvents() {
    const container = document.getElementById('mealsContainer');

    // Real-time input events
    container.querySelectorAll('[data-action="dish-name"]').forEach(input => {
      input.addEventListener('input', () => {
        const dish = findDish(input.dataset.mealId, input.dataset.dishId);
        if (dish) {
          dish.name = input.value;
          saveState();
        }
      });
    });

    container.querySelectorAll('[data-action="ing-amount"]').forEach(input => {
      input.addEventListener('input', () => {
        const ing = findIng(input.dataset.mealId, input.dataset.dishId, input.dataset.ingId);
        if (ing) {
          ing.amount = Math.max(0, Number(input.value) || 0);
          updateLiveTotalsInPlace();
        }
      });
    });

    container.querySelectorAll('[data-action="ing-name"]').forEach(input => {
      input.addEventListener('input', () => {
        const ing = findIng(input.dataset.mealId, input.dataset.dishId, input.dataset.ingId);
        if (!ing) return;
        ing.name = input.value;
        const match = findCatalogByName(input.value);
        if (match) {
          ing.catalogId = match.id;
          ing.kcal100 = match.kcal;
          ing.p100 = match.p;
          ing.c100 = match.c;
          ing.g100 = match.g;
          ing.unit = match.unit;
          const row = input.closest('tr');
          const unitSel = row ? row.querySelector('[data-action="ing-unit"]') : null;
          if (unitSel) unitSel.value = match.unit;
        }
        updateLiveTotalsInPlace();
      });
    });

    container.querySelectorAll('[data-action="ing-measure"]').forEach(input => {
      input.addEventListener('input', () => {
        const ing = findIng(input.dataset.mealId, input.dataset.dishId, input.dataset.ingId);
        if (ing) {
          ing.measure = input.value;
          saveState();
        }
      });
    });

    container.querySelectorAll('[data-action="ing-unit"]').forEach(sel => {
      sel.addEventListener('change', () => {
        const ing = findIng(sel.dataset.mealId, sel.dataset.dishId, sel.dataset.ingId);
        if (ing) {
          const wasCup = isCupUnit(ing.unit);
          convertIngredientUnit(ing, sel.value);
          const nowCup = isCupUnit(ing.unit);
          saveState();
          if (wasCup !== nowCup) {
            renderMeals();
            updateDashboard();
          } else {
            const row = sel.closest('tr');
            const amtInp = row ? row.querySelector('[data-action="ing-amount"]') : null;
            if (amtInp) amtInp.value = ing.amount;
            updateLiveTotalsInPlace();
          }
        }
      });
    });

    container.querySelectorAll('[data-action="toggle-dish"]').forEach(chk => {
      chk.addEventListener('change', () => {
        const dish = findDish(chk.dataset.mealId, chk.dataset.dishId);
        if (dish) {
          dish.enabled = chk.checked;
          const card = chk.closest('.dish-card');
          if (card) card.classList.toggle('disabled', !dish.enabled);
          updateLiveTotalsInPlace();
        }
      });
    });

    container.querySelectorAll('[data-action="dish-servings"]').forEach(sel => {
      sel.addEventListener('change', () => {
        const dish = findDish(sel.dataset.mealId, sel.dataset.dishId);
        if (!dish) return;
        if (sel.value === 'amount') {
          dish.portionMode = 'amount';
          if (!(Number(dish.consumedAmount) > 0)) {
            dish.consumedAmount = 30;
          }
          dish.consumedUnit = dish.consumedUnit || inferBatchUnit(dish);
          saveState();
          renderMeals();
          updateDashboard();
        } else {
          const wasAmount = dish.portionMode === 'amount';
          dish.portionMode = 'servings';
          dish.servings = Number(sel.value) || 1;
          saveState();
          if (wasAmount) {
            renderMeals();
            updateDashboard();
          } else {
            updateLiveTotalsInPlace();
          }
        }
      });
    });

    container.querySelectorAll('[data-action="dish-consumed"]').forEach(inp => {
      inp.addEventListener('input', () => {
        const dish = findDish(inp.dataset.mealId, inp.dataset.dishId);
        if (dish) {
          dish.portionMode = 'amount';
          dish.consumedAmount = Math.max(0, Number(inp.value) || 0);
          updateLiveTotalsInPlace();
        }
      });
    });

    container.querySelectorAll('[data-action="dish-consumed-unit"]').forEach(sel => {
      sel.addEventListener('change', () => {
        const dish = findDish(sel.dataset.mealId, sel.dataset.dishId);
        if (dish) {
          dish.consumedUnit = sel.value;
          saveState();
        }
      });
    });

    // Quick add ingredient form: auto-sync unit when picking catalog item
    container.querySelectorAll('form[data-action="quick-add-ing"]').forEach(form => {
      const nameInput = form.elements.ingName;
      const amtInput = form.elements.ingAmount;
      const unitSel = form.elements.ingUnit;

      nameInput.addEventListener('input', () => {
        const match = findCatalogByName(nameInput.value);
        if (match && !isCupUnit(unitSel.value)) unitSel.value = match.unit;
      });

      unitSel.addEventListener('change', () => {
        const isCup = isCupUnit(unitSel.value);
        amtInput.classList.toggle('hidden', isCup);
        amtInput.required = !isCup;
        if (isCup) {
          amtInput.value = 1;
        } else if (unitSel.value === 'pza' && (Number(amtInput.value) === 50 || Number(amtInput.value) === 100)) {
          amtInput.value = 1;
        } else if ((unitSel.value === 'g' || unitSel.value === 'ml') && Number(amtInput.value) === 1) {
          amtInput.value = 50;
        }
      });

      form.addEventListener('submit', e => {
        e.preventDefault();
        const dish = findDish(form.dataset.mealId, form.dataset.dishId);
        if (!dish) return;
        const name = nameInput.value.trim();
        const amount = Math.max(0, Number(amtInput.value) || 0);
        const unit = unitSel.value;
        if (!name) return;

        const match = findCatalogByName(name);
        if (match) {
          dish.ingredients.push({
            id: uid('ing'),
            catalogId: match.id,
            name: match.name,
            amount,
            unit,
            baseUnit: match.unit,
            cupGrams: match.cupGrams || (match.unit === 'ml' ? 240 : 150),
            pieceGrams: match.pieceGrams || null,
            measure: '',
            kcal100: match.kcal,
            p100: match.p,
            c100: match.c,
            g100: match.g
          });
          saveState();
          renderMeals();
          updateDashboard();
          showToast(`Agregado: ${match.name}`);
        } else {
          // Brand new ingredient -> prompt for kcal/macros so calories are accurate
          openNewIngredientNutrModal(form.dataset.mealId, form.dataset.dishId, name, amount, unit);
        }
      });
    });

    // Click actions (delegated inside container)
    container.querySelectorAll('button[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const { action, mealId, dishId, ingId } = btn.dataset;

        if (action === 'qty-inc' || action === 'qty-dec') {
          const ing = findIng(mealId, dishId, ingId);
          if (!ing) return;
          const row = btn.closest('tr');
          if (isCupUnit(ing.unit)) {
            stepCupUnit(ing, action === 'qty-inc' ? 1 : -1);
            const sel = row ? row.querySelector('[data-action="ing-unit"]') : null;
            if (sel) sel.value = ing.unit;
          } else {
            const step = smartStep(Number(ing.amount) || 0, ing.unit);
            const delta = action === 'qty-inc' ? step : -step;
            const next = Math.max(0, Number(((Number(ing.amount) || 0) + delta).toFixed(2)));
            ing.amount = next;
            const input = row ? row.querySelector('[data-action="ing-amount"]') : null;
            if (input) input.value = next;
          }
          updateLiveTotalsInPlace();
        } else if (action === 'delete-ing') {
          const dish = findDish(mealId, dishId);
          if (!dish) return;
          dish.ingredients = dish.ingredients.filter(i => i.id !== ingId);
          saveState();
          renderMeals();
          updateDashboard();
        } else if (action === 'edit-ing-nutr') {
          openEditIngNutrModal(mealId, dishId, ingId);
        } else if (action === 'online-add-ing') {
          const form = btn.closest('form');
          const initialQuery = form ? form.elements.ingName.value.trim() : '';
          const initialAmount = form ? Math.max(1, Number(form.elements.ingAmount.value) || 100) : 100;
          const initialUnit = form ? form.elements.ingUnit.value : 'g';
          openOnlineFoodSearchModal({
            title: 'Buscar ingrediente en línea',
            initialQuery,
            showQty: true,
            defaultQty: initialAmount,
            defaultUnit: initialUnit,
            onSelect: (food, qty) => {
              const dish = findDish(mealId, dishId);
              if (!dish) return;
              const catItem = upsertCatalogItem({
                name: food.displayName,
                unit: food.unit,
                kcal: food.kcal,
                p: food.p,
                c: food.c,
                g: food.g,
                category: food.sourceLabel
              });
              dish.ingredients.push({
                id: uid('ing'),
                catalogId: catItem.id,
                name: food.displayName,
                amount: qty,
                unit: food.unit,
                measure: food.brand ? food.brand : '',
                kcal100: food.kcal,
                p100: food.p,
                c100: food.c,
                g100: food.g
              });
              saveState();
              renderMeals();
              updateDashboard();
              closeModal();
              showToast(`Agregado desde internet: ${food.displayName}`);
            }
          });
        } else if (action === 'copy-dish') {
          const dish = findDish(mealId, dishId);
          if (!dish) return;
          copyTextToClipboard(formatDishAsText(dish), `Platillo copiado: ${dish.name}`);
        } else if (action === 'copy-meal') {
          const meal = findMeal(mealId);
          if (!meal) return;
          copyTextToClipboard(formatMealAsText(meal, getActiveMenu().title), `Copiado: ${meal.name}`);
        } else if (action === 'delete-dish') {
          const meal = findMeal(mealId);
          if (!meal) return;
          const dish = findDish(mealId, dishId);
          if (confirm(`¿Eliminar el platillo "${dish?.name}"?`)) {
            meal.dishes = meal.dishes.filter(d => d.id !== dishId);
            saveState();
            renderMeals();
            updateDashboard();
            showToast('Platillo eliminado');
          }
        } else if (action === 'edit-dish-meta') {
          openEditDishMetaModal(mealId, dishId);
        } else if (action === 'swap-dish') {
          openSwapDishModal(mealId, dishId);
        } else if (action === 'add-dish') {
          openAddDishModal(mealId);
        } else if (action === 'edit-meal') {
          openEditMealModal(mealId);
        } else if (action === 'delete-meal') {
          const menu = getActiveMenu();
          const meal = findMeal(mealId);
          if (confirm(`¿Eliminar el tiempo de comida "${meal?.name}" y todos sus platillos?`)) {
            menu.meals = menu.meals.filter(m => m.id !== mealId);
            saveState();
            renderMeals();
            updateDashboard();
            showToast('Tiempo de comida eliminado');
          }
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // Modal Engine
  // --------------------------------------------------------------------------
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalDialog = document.getElementById('modalDialog');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalFooter = document.getElementById('modalFooter');

  function openModal({ title, bodyHtml, footerHtml = '', wide = false, onOpen }) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalFooter.innerHTML = footerHtml;
    modalDialog.classList.toggle('wide', Boolean(wide));
    modalBackdrop.classList.remove('hidden');
    if (onOpen) onOpen(modalBody, modalFooter);
  }

  function closeModal() {
    modalBackdrop.classList.add('hidden');
  }

  document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', e => {
    if (e.target === modalBackdrop) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modalBackdrop.classList.contains('hidden')) closeModal();
  });

  // --------------------------------------------------------------------------
  // Modal: Edit Ingredient Base Nutrition (kcal/100g, P, C, G)
  // --------------------------------------------------------------------------
  function openEditIngNutrModal(mealId, dishId, ingId) {
    const ing = findIng(mealId, dishId, ingId);
    if (!ing) return;
    const baseU = getIngredientBaseUnit(ing);
    // Guardar también peso por pieza al editar valores nutricionales si aplica
    const pg = getPieceGrams(ing);
    const baseUnit = ing.unit === 'pza' && pg <= 0 ? 'por pieza' : `por cada 100 ${baseU}`;
    const cupG = getCupGrams(ing);

    openModal({
      title: `Valores nutricionales: ${ing.name}`,
      bodyHtml: `
        <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
          Ajusta el aporte nutricional <strong>${baseUnit}</strong> según la etiqueta de tu producto o tu nutriólogo.
        </p>
        <div class="form-grid">
          <div class="form-field full">
            <label>Nombre del ingrediente</label>
            <input type="text" id="mIngName" value="${escHtml(ing.name)}" />
          </div>
          <div class="form-field">
            <label>Calorías (${baseUnit})</label>
            <input type="number" id="mIngKcal" min="0" step="any" value="${ing.kcal100}" />
          </div>
          <div class="form-field">
            <label>Proteínas g (${baseUnit})</label>
            <input type="number" id="mIngP" min="0" step="any" value="${ing.p100}" />
          </div>
          <div class="form-field">
            <label>Carbohidratos g (${baseUnit})</label>
            <input type="number" id="mIngC" min="0" step="any" value="${ing.c100}" />
          </div>
          <div class="form-field">
            <label>Grasas g (${baseUnit})</label>
            <input type="number" id="mIngG" min="0" step="any" value="${ing.g100}" />
          </div>
          <div class="form-field full">
            <label>Equivalencia de 1 taza (${baseU}) — usado para taza, ½, ⅓ y ¼ taza</label>
            <input type="number" id="mIngCupG" min="1" step="any" value="${cupG}" />
          </div>
          <div class="form-field full">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;color:var(--text);">
              <input type="checkbox" id="mSaveToCatalog" checked />
              Guardar también en el catálogo de alimentos para futuros usos
            </label>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="mOnlineSearch" style="margin-right:auto;">🌐 Buscar en línea</button>
        <button class="btn btn-ghost" id="mCancel">Cancelar</button>
        <button class="btn btn-primary" id="mSave">Guardar cambios</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#mCancel').addEventListener('click', closeModal);
        footer.querySelector('#mOnlineSearch').addEventListener('click', () => {
          const q = body.querySelector('#mIngName').value.trim() || ing.name;
          openOnlineFoodSearchModal({
            title: `Buscar valores nutricionales: ${q}`,
            initialQuery: q,
            showQty: false,
            onSelect: food => {
              ing.name = food.displayName;
              ing.kcal100 = food.kcal;
              ing.p100 = food.p;
              ing.c100 = food.c;
              ing.g100 = food.g;
              ing.unit = food.unit;
              upsertCatalogItem({
                name: food.displayName,
                unit: food.unit,
                kcal: food.kcal,
                p: food.p,
                c: food.c,
                g: food.g,
                category: food.sourceLabel
              });
              saveState();
              renderMeals();
              updateDashboard();
              closeModal();
              showToast(`Actualizado desde internet: ${food.displayName}`);
            }
          });
        });
        footer.querySelector('#mSave').addEventListener('click', () => {
          const name = body.querySelector('#mIngName').value.trim() || ing.name;
          const kcal = Math.max(0, Number(body.querySelector('#mIngKcal').value) || 0);
          const p = Math.max(0, Number(body.querySelector('#mIngP').value) || 0);
          const c = Math.max(0, Number(body.querySelector('#mIngC').value) || 0);
          const g = Math.max(0, Number(body.querySelector('#mIngG').value) || 0);
          const cupGrams = Math.max(1, Number(body.querySelector('#mIngCupG').value) || cupG);
          const toCat = body.querySelector('#mSaveToCatalog').checked;

          ing.name = name;
          ing.kcal100 = kcal;
          ing.p100 = p;
          ing.c100 = c;
          ing.g100 = g;
          ing.cupGrams = cupGrams;

          if (toCat) {
            const savedCat = upsertCatalogItem({ name, unit: ing.unit === 'pza' ? 'pza' : baseU, kcal, p, c, g, category: 'Personalizados' });
            savedCat.cupGrams = cupGrams;
          }

          saveState();
          renderMeals();
          updateDashboard();
          closeModal();
          showToast('Calorías del ingrediente actualizadas');
        });
      }
    });
  }

  function openNewIngredientNutrModal(mealId, dishId, name, amount, unit) {
    const baseUnit = unit === 'pza' ? 'por pieza' : `por cada 100 ${unit}`;
    openModal({
      title: `Nuevo alimento: ${name}`,
      bodyHtml: `
        <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
          "${escHtml(name)}" no está todavía en el catálogo. Ingresa sus calorías y macros <strong>${baseUnit}</strong> para calcularlo automáticamente.
        </p>
        <div class="form-grid">
          <div class="form-field">
            <label>Calorías (${baseUnit})</label>
            <input type="number" id="nKcal" min="0" step="any" value="100" />
          </div>
          <div class="form-field">
            <label>Proteínas g (${baseUnit})</label>
            <input type="number" id="nP" min="0" step="any" value="0" />
          </div>
          <div class="form-field">
            <label>Carbohidratos g (${baseUnit})</label>
            <input type="number" id="nC" min="0" step="any" value="0" />
          </div>
          <div class="form-field">
            <label>Grasas g (${baseUnit})</label>
            <input type="number" id="nG" min="0" step="any" value="0" />
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="nOnlineSearch" style="margin-right:auto;">🌐 Buscar calorías en línea</button>
        <button class="btn btn-ghost" id="nCancel">Cancelar</button>
        <button class="btn btn-primary" id="nSave">Agregar al platillo</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#nCancel').addEventListener('click', closeModal);
        footer.querySelector('#nOnlineSearch').addEventListener('click', () => {
          openOnlineFoodSearchModal({
            title: `Buscar en línea: ${name}`,
            initialQuery: name,
            showQty: true,
            defaultQty: amount || 100,
            defaultUnit: unit === 'ml' ? 'ml' : 'g',
            onSelect: (food, qty) => {
              const dish = findDish(mealId, dishId);
              if (!dish) return;
              const catItem = upsertCatalogItem({
                name: food.displayName,
                unit: food.unit,
                kcal: food.kcal,
                p: food.p,
                c: food.c,
                g: food.g,
                category: food.sourceLabel
              });
              dish.ingredients.push({
                id: uid('ing'),
                catalogId: catItem.id,
                name: food.displayName,
                amount: qty,
                unit: food.unit,
                measure: food.brand ? food.brand : '',
                kcal100: food.kcal,
                p100: food.p,
                c100: food.c,
                g100: food.g
              });
              saveState();
              renderMeals();
              updateDashboard();
              closeModal();
              showToast(`Agregado desde internet: ${food.displayName}`);
            }
          });
        });
        footer.querySelector('#nSave').addEventListener('click', () => {
          const dish = findDish(mealId, dishId);
          if (!dish) return;
          const kcal = Math.max(0, Number(body.querySelector('#nKcal').value) || 0);
          const p = Math.max(0, Number(body.querySelector('#nP').value) || 0);
          const c = Math.max(0, Number(body.querySelector('#nC').value) || 0);
          const g = Math.max(0, Number(body.querySelector('#nG').value) || 0);

          const catItem = upsertCatalogItem({ name, unit, kcal, p, c, g, category: 'Personalizados' });
          dish.ingredients.push({
            id: uid('ing'),
            catalogId: catItem.id,
            name,
            amount,
            unit,
            measure: '',
            kcal100: kcal,
            p100: p,
            c100: c,
            g100: g
          });
          saveState();
          renderMeals();
          updateDashboard();
          closeModal();
          showToast(`Nuevo alimento agregado: ${name}`);
        });
      }
    });
  }

  function upsertCatalogItem({ name, unit, kcal, p, c, g, category = 'Personalizados' }) {
    const existing = findCatalogByName(name);
    if (existing) {
      existing.unit = unit;
      existing.kcal = kcal;
      existing.p = p;
      existing.c = c;
      existing.g = g;
      refreshFoodDatalist();
      return existing;
    }
    const item = { id: uid('food'), name, unit, kcal, p, c, g, category };
    state.catalog.unshift(item);
    refreshFoodDatalist();
    return item;
  }

  // --------------------------------------------------------------------------
  // Modal: Edit Dish Meta (Emoji, Note, Duplicate)
  // --------------------------------------------------------------------------
  function openEditDishMetaModal(mealId, dishId) {
    const meal = findMeal(mealId);
    const dish = findDish(mealId, dishId);
    if (!meal || !dish) return;

    openModal({
      title: `Opciones de platillo`,
      bodyHtml: `
        <div class="form-grid">
          <div class="form-field full">
            <label>Nombre del platillo</label>
            <input type="text" id="edName" value="${escHtml(dish.name)}" />
          </div>
          <div class="form-field full">
            <label>Ícono</label>
            <div style="display:flex;flex-wrap:wrap;gap:6px;" id="emojiPicker">
              ${EMOJI_CHOICES.map(
                em => `<button type="button" class="btn btn-xs ${em === dish.icon ? 'btn-primary' : 'btn-ghost'}" data-em="${em}" style="font-size:1.1rem;">${em}</button>`
              ).join('')}
            </div>
          </div>
          <div class="form-field full">
            <label>Nota o instrucción de preparación (opcional)</label>
            <textarea id="edNote" rows="2" placeholder="Ej. Agregar canela en polvo al gusto">${escHtml(dish.note || '')}</textarea>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="edSaveAsIng" style="margin-right:auto;" title="Calcular calorías por 100 ml/g del lote completo y guardarlo en el catálogo de alimentos">⚖️ Como ingrediente</button>
        <button class="btn btn-soft" id="edSaveLibrary" title="Guardar copia en Mis Platillos para reutilizarlo en otros menús">⭐ En Mis Platillos</button>
        <button class="btn btn-soft" id="edDuplicate">📑 Duplicar</button>
        <button class="btn btn-ghost" id="edCancel">Cancelar</button>
        <button class="btn btn-primary" id="edSave">Guardar</button>
      `,
      onOpen: (body, footer) => {
        let selectedEmoji = dish.icon || '🍽️';
        body.querySelectorAll('#emojiPicker button').forEach(b => {
          b.addEventListener('click', () => {
            selectedEmoji = b.dataset.em;
            body.querySelectorAll('#emojiPicker button').forEach(x => {
              x.classList.toggle('btn-primary', x === b);
              x.classList.toggle('btn-ghost', x !== b);
            });
          });
        });

        footer.querySelector('#edCancel').addEventListener('click', closeModal);
        footer.querySelector('#edSaveAsIng').addEventListener('click', () => {
          openSaveDishAsIngredientModal({
            ...dish,
            name: body.querySelector('#edName').value.trim() || dish.name
          });
        });
        footer.querySelector('#edSaveLibrary').addEventListener('click', () => {
          const savedName = body.querySelector('#edName').value.trim() || dish.name;
          const savedNote = body.querySelector('#edNote').value.trim();
          const newTemplate = {
            id: uid('cdish'),
            name: savedName,
            icon: selectedEmoji,
            category: meal.name || 'Comida',
            note: savedNote,
            ingredients: clone(dish.ingredients).map(i => ({ ...i, id: uid('ing') })),
            createdAt: Date.now()
          };
          state.customDishes.unshift(newTemplate);
          saveState();
          updateCustomDishesBadge();
          closeModal();
          showToast(`Guardado en Mis Platillos: ${savedName}`);
        });
        footer.querySelector('#edDuplicate').addEventListener('click', () => {
          const copy = clone(dish);
          copy.id = uid('dish');
          copy.name = dish.name + ' (copia)';
          copy.ingredients.forEach(i => (i.id = uid('ing')));
          const idx = meal.dishes.findIndex(d => d.id === dishId);
          meal.dishes.splice(idx + 1, 0, copy);
          saveState();
          renderMeals();
          updateDashboard();
          closeModal();
          showToast('Platillo duplicado');
        });
        footer.querySelector('#edSave').addEventListener('click', () => {
          dish.name = body.querySelector('#edName').value.trim() || dish.name;
          dish.icon = selectedEmoji;
          dish.note = body.querySelector('#edNote').value.trim();
          saveState();
          renderMeals();
          updateDashboard();
          closeModal();
          showToast('Platillo actualizado');
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // Recipe Library (custom saved dishes FIRST + unique dishes from menus/PDFs)
  // --------------------------------------------------------------------------
  function getDishLibrary() {
    const customItems = (state.customDishes || []).map(cd => ({
      mealName: cd.category || 'Personalizado',
      isCustom: true,
      customId: cd.id,
      dish: clone(cd)
    }));

    const seen = new Set(customItems.map(c => c.dish.name.trim().toLowerCase()));
    const pdfItems = [];
    const sources = [...state.menus, ...window.createDefaultMenus()];
    sources.forEach(menu => {
      menu.meals.forEach(meal => {
        meal.dishes.forEach(dish => {
          const key = dish.name.trim().toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            pdfItems.push({ mealName: meal.name, isCustom: false, customId: null, dish: clone(dish) });
          }
        });
      });
    });

    pdfItems.sort((a, b) => a.dish.name.localeCompare(b.dish.name, 'es'));
    return [...customItems, ...pdfItems];
  }

  function cloneDishFresh(srcDish) {
    const copy = clone(srcDish);
    copy.id = uid('dish');
    copy.enabled = true;
    copy.servings = 1;
    copy.ingredients.forEach(i => (i.id = uid('ing')));
    return copy;
  }

  // --------------------------------------------------------------------------
  // Modal: Swap Dish OR Add Dish from Library / Custom
  // --------------------------------------------------------------------------
  function openSwapDishModal(mealId, dishId) {
    const meal = findMeal(mealId);
    const current = findDish(mealId, dishId);
    if (!meal || !current) return;
    const library = getDishLibrary();

    openModal({
      title: `Cambiar "${current.name}" por otro platillo`,
      wide: true,
      bodyHtml: `
        <div class="form-field" style="margin-bottom:10px;">
          <input type="text" id="swapSearch" placeholder="Buscar en tu recetario de los 5 menús..." />
        </div>
        <div class="swap-grid" id="swapGrid"></div>
      `,
      footerHtml: `<button class="btn btn-ghost" id="swClose">Cancelar</button>`,
      onOpen: (body, footer) => {
        footer.querySelector('#swClose').addEventListener('click', closeModal);
        const grid = body.querySelector('#swapGrid');
        const search = body.querySelector('#swapSearch');

        function draw(q = '') {
          const ql = q.trim().toLowerCase();
          const filtered = library.filter(item =>
            !ql || item.dish.name.toLowerCase().includes(ql) || item.mealName.toLowerCase().includes(ql)
          );
          grid.innerHTML = filtered
            .map((item, idx) => {
              const dt = calcDish(item.dish);
              return `
                <button type="button" class="swap-card" data-idx="${idx}">
                  <div class="swap-card-title">${escHtml(item.dish.icon || '🍽️')} ${escHtml(item.dish.name)} ${item.isCustom ? '<span class="badge-custom">⭐ Mi platillo</span>' : ''}</div>
                  <div class="swap-card-meta">
                    <strong>${fmt(dt.kcal)} kcal</strong> · P ${fmt(dt.p)}g · C ${fmt(dt.c)}g · G ${fmt(dt.g)}g
                  </div>
                  <div class="swap-card-meta" style="margin-top:3px;">${item.dish.ingredients.length} ingredientes · ${escHtml(item.mealName)}</div>
                </button>
              `;
            })
            .join('');

          grid.querySelectorAll('.swap-card').forEach(btn => {
            btn.addEventListener('click', () => {
              const chosen = filtered[Number(btn.dataset.idx)];
              const idxInMeal = meal.dishes.findIndex(d => d.id === dishId);
              if (idxInMeal >= 0) {
                meal.dishes[idxInMeal] = cloneDishFresh(chosen.dish);
                saveState();
                renderMeals();
                updateDashboard();
                closeModal();
                showToast(`Platillo cambiado a: ${chosen.dish.name}`);
              }
            });
          });
        }

        draw();
        search.addEventListener('input', () => draw(search.value));
        search.focus();
      }
    });
  }

  function openAddDishModal(mealId) {
    const meal = findMeal(mealId);
    if (!meal) return;
    const library = getDishLibrary();

    openModal({
      title: `Agregar platillo a ${meal.name}`,
      wide: true,
      bodyHtml: `
        <div style="padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-subtle);margin-bottom:16px;">
          <strong style="display:block;margin-bottom:8px;font-size:0.88rem;">Crear platillo nuevo desde cero</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="newDishName" placeholder="Ej. Licuado de proteína, Ensalada César..." style="flex:1;min-width:200px;padding:8px 11px;border-radius:9px;border:1px solid var(--border-strong);" />
            <button type="button" class="btn btn-primary" id="btnCreateBlankDish">+ Crear platillo</button>
          </div>
        </div>

        <strong style="display:block;margin-bottom:8px;font-size:0.88rem;">O elegir de Mis Platillos y recetario</strong>
        <div class="form-field" style="margin-bottom:8px;">
          <input type="text" id="libSearch" placeholder="Filtrar tus platillos creados o de los menús..." />
        </div>
        <div class="swap-grid" id="libGrid"></div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="adOpenStudio" style="margin-right:auto;">🍽️ Abrir creador completo</button>
        <button class="btn btn-ghost" id="adClose">Cerrar</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#adClose').addEventListener('click', closeModal);
        footer.querySelector('#adOpenStudio').addEventListener('click', () => {
          closeModal();
          setActiveView('dishes');
        });

        body.querySelector('#btnCreateBlankDish').addEventListener('click', () => {
          const name = body.querySelector('#newDishName').value.trim();
          if (!name) {
            body.querySelector('#newDishName').focus();
            return;
          }
          meal.dishes.push({
            id: uid('dish'),
            name,
            icon: '🍽️',
            enabled: true,
            servings: 1,
            note: '',
            ingredients: []
          });
          saveState();
          renderMeals();
          updateDashboard();
          closeModal();
          showToast(`Platillo creado: ${name}`);
        });

        const grid = body.querySelector('#libGrid');
        const search = body.querySelector('#libSearch');

        function draw(q = '') {
          const ql = q.trim().toLowerCase();
          const filtered = library.filter(item =>
            !ql || item.dish.name.toLowerCase().includes(ql) || item.mealName.toLowerCase().includes(ql)
          );
          grid.innerHTML = filtered
            .map((item, idx) => {
              const dt = calcDish(item.dish);
              return `
                <button type="button" class="swap-card" data-idx="${idx}">
                  <div class="swap-card-title">${escHtml(item.dish.icon || '🍽️')} ${escHtml(item.dish.name)} ${item.isCustom ? '<span class="badge-custom">⭐ Mi platillo</span>' : ''}</div>
                  <div class="swap-card-meta"><strong>${fmt(dt.kcal)} kcal</strong> · P ${fmt(dt.p)}g · C ${fmt(dt.c)}g · G ${fmt(dt.g)}g</div>
                </button>
              `;
            })
            .join('');

          grid.querySelectorAll('.swap-card').forEach(btn => {
            btn.addEventListener('click', () => {
              const chosen = filtered[Number(btn.dataset.idx)];
              meal.dishes.push(cloneDishFresh(chosen.dish));
              saveState();
              renderMeals();
              updateDashboard();
              closeModal();
              showToast(`Agregado: ${chosen.dish.name}`);
            });
          });
        }

        draw();
        search.addEventListener('input', () => draw(search.value));
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: Add / Edit Meal Section
  // --------------------------------------------------------------------------
  function openEditMealModal(mealId) {
    const meal = mealId ? findMeal(mealId) : null;
    openModal({
      title: meal ? 'Editar tiempo de comida' : 'Nuevo tiempo de comida',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-field">
            <label>Nombre</label>
            <input type="text" id="mealNameIn" value="${escHtml(meal ? meal.name : '')}" placeholder="Ej. Colación, Pre-entreno" />
          </div>
          <div class="form-field">
            <label>Horario (opcional)</label>
            <input type="text" id="mealTimeIn" value="${escHtml(meal ? meal.time : '')}" placeholder="Ej. 05:00 PM" />
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="mlCancel">Cancelar</button>
        <button class="btn btn-primary" id="mlSave">${meal ? 'Guardar' : 'Agregar'}</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#mlCancel').addEventListener('click', closeModal);
        footer.querySelector('#mlSave').addEventListener('click', () => {
          const name = body.querySelector('#mealNameIn').value.trim();
          const time = body.querySelector('#mealTimeIn').value.trim();
          if (!name) return;
          if (meal) {
            meal.name = name;
            meal.time = time;
          } else {
            getActiveMenu().meals.push({ id: uid('meal'), name, time, dishes: [] });
          }
          saveState();
          renderMeals();
          updateDashboard();
          closeModal();
          showToast(meal ? 'Horario actualizado' : 'Tiempo de comida agregado');
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: New / Rename Menu
  // --------------------------------------------------------------------------
  function openNewMenuModal() {
    openModal({
      title: 'Crear nuevo menú',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-field full">
            <label>Nombre completo del menú</label>
            <input type="text" id="nmTitle" placeholder="Ej. Menú 6" />
          </div>
          <div class="form-field">
            <label>Nombre corto (pestaña)</label>
            <input type="text" id="nmShort" placeholder="Ej. Menú 6" />
          </div>
          <div class="form-field">
            <label>Base inicial</label>
            <select id="nmBase">
              <option value="empty">Vacío (con 5 tiempos de comida)</option>
              ${state.menus.map(m => `<option value="${m.id}">Copiar de: ${escHtml(m.title)}</option>`).join('')}
            </select>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="nmCancel">Cancelar</button>
        <button class="btn btn-primary" id="nmCreate">Crear menú</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#nmCancel').addEventListener('click', closeModal);
        footer.querySelector('#nmCreate').addEventListener('click', () => {
          const title = body.querySelector('#nmTitle').value.trim();
          if (!title) return;
          const shortTitle = body.querySelector('#nmShort').value.trim() || title.slice(0, 14);
          const baseId = body.querySelector('#nmBase').value;

          let meals;
          if (baseId === 'empty') {
            meals = [
              { id: uid('meal'), name: 'Al Despertar', time: '08:00 AM', dishes: [] },
              { id: uid('meal'), name: 'Desayuno', time: '10:00 AM', dishes: [] },
              { id: uid('meal'), name: 'Comida', time: '03:00 PM', dishes: [] },
              { id: uid('meal'), name: 'Merienda', time: '07:00 PM', dishes: [] },
              { id: uid('meal'), name: 'Cena', time: '10:00 PM', dishes: [] }
            ];
          } else {
            const src = state.menus.find(m => m.id === baseId);
            meals = clone(src.meals);
            meals.forEach(ml => {
              ml.id = uid('meal');
              ml.dishes.forEach(d => {
                d.id = uid('dish');
                d.ingredients.forEach(i => (i.id = uid('ing')));
              });
            });
          }

          const newMenu = { id: uid('menu'), title, shortTitle, sourcePdf: '', meals };
          state.menus.push(newMenu);
          state.activeMenuId = newMenu.id;
          saveState();
          renderAll();
          closeModal();
          showToast(`Menú creado: ${title}`);
        });
      }
    });
  }

  function openRenameMenuModal() {
    const menu = getActiveMenu();
    openModal({
      title: 'Renombrar menú',
      bodyHtml: `
        <div class="form-grid">
          <div class="form-field full">
            <label>Nombre completo</label>
            <input type="text" id="rnTitle" value="${escHtml(menu.title)}" />
          </div>
          <div class="form-field full">
            <label>Etiqueta corta de la pestaña</label>
            <input type="text" id="rnShort" value="${escHtml(menu.shortTitle)}" />
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="rnCancel">Cancelar</button>
        <button class="btn btn-primary" id="rnSave">Guardar</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#rnCancel').addEventListener('click', closeModal);
        footer.querySelector('#rnSave').addEventListener('click', () => {
          menu.title = body.querySelector('#rnTitle').value.trim() || menu.title;
          menu.shortTitle = body.querySelector('#rnShort').value.trim() || menu.shortTitle;
          saveState();
          renderDayTabs();
          updateDashboard();
          closeModal();
          showToast('Nombre actualizado');
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: Comparativa de Días
  // --------------------------------------------------------------------------
  function openCompareModal() {
    const rows = state.menus.map(m => ({ menu: m, totals: calcMenu(m) }));
    const maxKcal = Math.max(...rows.map(r => r.totals.kcal), state.kcalGoal, 1);
    const avgKcal = rows.reduce((s, r) => s + r.totals.kcal, 0) / (rows.length || 1);
    const avgP = rows.reduce((s, r) => s + r.totals.p, 0) / (rows.length || 1);
    const avgC = rows.reduce((s, r) => s + r.totals.c, 0) / (rows.length || 1);
    const avgG = rows.reduce((s, r) => s + r.totals.g, 0) / (rows.length || 1);

    openModal({
      title: 'Comparativa nutricional entre menús',
      wide: true,
      bodyHtml: `
        <div class="compare-bars">
          ${rows
            .map(r => {
              const pct = Math.min(100, (r.totals.kcal / maxKcal) * 100);
              return `
                <div class="compare-row">
                  <strong>${escHtml(r.menu.shortTitle)}</strong>
                  <div class="compare-track">
                    <div class="compare-fill" style="width:${pct.toFixed(1)}%">${fmt(r.totals.kcal)} kcal</div>
                  </div>
                  <span style="text-align:right;font-weight:700;color:var(--text-muted);">${Math.round((r.totals.kcal / getEffectiveGoal(r.menu)) * 100)}% meta</span>
                </div>
              `;
            })
            .join('')}
        </div>

        <table class="compare-table">
          <thead>
            <tr>
              <th>Menú</th>
              <th>Calorías</th>
              <th style="color:var(--p-color);">Proteínas</th>
              <th style="color:var(--c-color);">Carbos</th>
              <th style="color:var(--g-color);">Grasas</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                r => `
              <tr>
                <td><strong>${escHtml(r.menu.title)}</strong></td>
                <td><strong>${fmt(r.totals.kcal)} kcal</strong></td>
                <td>${fmt(r.totals.p, 1)} g</td>
                <td>${fmt(r.totals.c, 1)} g</td>
                <td>${fmt(r.totals.g, 1)} g</td>
              </tr>`
              )
              .join('')}
            <tr style="background:var(--primary-soft);font-weight:800;">
              <td>Promedio diario</td>
              <td>${fmt(avgKcal)} kcal</td>
              <td>${fmt(avgP, 1)} g</td>
              <td>${fmt(avgC, 1)} g</td>
              <td>${fmt(avgG, 1)} g</td>
            </tr>
          </tbody>
        </table>
      `,
      footerHtml: `<button class="btn btn-primary" id="cmpOk">Cerrar</button>`,
      onOpen: (_, footer) => {
        footer.querySelector('#cmpOk').addEventListener('click', closeModal);
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: Catálogo de Alimentos
  // --------------------------------------------------------------------------
  function openCatalogModal() {
    openModal({
      title: `Catálogo de alimentos (${state.catalog.length})`,
      wide: true,
      bodyHtml: `
        <div style="padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--surface-subtle);margin-bottom:14px;">
          <strong style="display:block;margin-bottom:8px;font-size:0.86rem;">Agregar nuevo alimento al catálogo</strong>
          <div class="form-grid">
            <div class="form-field">
              <label>Nombre</label>
              <input type="text" id="catNewName" placeholder="Ej. Yogurt griego Oikos" />
            </div>
            <div class="form-field">
              <label>Unidad base</label>
              <select id="catNewUnit">
                <option value="g">por 100 g</option>
                <option value="ml">por 100 ml</option>
                <option value="pza">por 1 pieza</option>
              </select>
            </div>
            <div class="form-field">
              <label>Calorías (kcal)</label>
              <input type="number" id="catNewKcal" min="0" step="any" placeholder="Ej. 85" />
            </div>
            <div class="form-field">
              <label>P / C / G (gramos)</label>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
                <input type="number" id="catNewP" min="0" step="any" placeholder="P" />
                <input type="number" id="catNewC" min="0" step="any" placeholder="C" />
                <input type="number" id="catNewG" min="0" step="any" placeholder="G" />
              </div>
            </div>
          </div>
          <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-soft btn-sm" id="btnCatalogOnline">🌐 Buscar e importar desde internet</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnAddCatalogFood">+ Guardar en catálogo</button>
          </div>
        </div>

        <div class="form-field">
          <input type="text" id="catSearch" placeholder="Buscar alimento en el catálogo..." />
        </div>
        <div class="catalog-list" id="catList"></div>
        <div class="ref-box" style="margin-top:12px;">
          <strong>Referencias nutricionales utilizadas:</strong>
          <a class="ref-link" href="https://mx.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts México ↗</a> ·
          <a class="ref-link" href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener noreferrer">USDA FoodData Central ↗</a> ·
          <span>SMAE (Sistema Mexicano de Alimentos Equivalentes)</span>
        </div>
      `,
      footerHtml: `<button class="btn btn-ghost" id="catClose">Cerrar</button>`,
      onOpen: (body, footer) => {
        footer.querySelector('#catClose').addEventListener('click', closeModal);
        const list = body.querySelector('#catList');
        const search = body.querySelector('#catSearch');

        function draw(q = '') {
          const ql = q.trim().toLowerCase();
          const items = state.catalog.filter(f => !ql || f.name.toLowerCase().includes(ql) || (f.category || '').toLowerCase().includes(ql));
          list.innerHTML = items
            .map(f => {
              const per = f.unit === 'pza' ? 'pza' : '100' + f.unit;
              return `
                <div class="catalog-item">
                  <div class="catalog-item-main">
                    <strong>${escHtml(f.name)}</strong>
                    <small>${escHtml(f.category || 'General')} · <b>${fmt(f.kcal)} kcal/${per}</b> · P ${f.p}g · C ${f.c}g · G ${f.g}g</small>
                  </div>
                  <button type="button" class="btn btn-ghost btn-xs" data-apply-food="${f.id}" title="Aplicar estos valores a todos los menús">Sincronizar</button>
                </div>
              `;
            })
            .join('');

          list.querySelectorAll('[data-apply-food]').forEach(btn => {
            btn.addEventListener('click', () => {
              const food = state.catalog.find(f => f.id === btn.dataset.applyFood);
              if (!food) return;
              let count = 0;
              state.menus.forEach(m =>
                m.meals.forEach(ml =>
                  ml.dishes.forEach(d =>
                    d.ingredients.forEach(i => {
                      if (i.name.trim().toLowerCase() === food.name.trim().toLowerCase()) {
                        i.kcal100 = food.kcal;
                        i.p100 = food.p;
                        i.c100 = food.c;
                        i.g100 = food.g;
                        count++;
                      }
                    })
                  )
                )
              );
              saveState();
              renderAll();
              showToast(`Sincronizado en ${count} ingrediente(s)`);
            });
          });
        }

        body.querySelector('#btnCatalogOnline').addEventListener('click', () => {
          const initialQuery = body.querySelector('#catNewName').value.trim() || search.value.trim();
          openOnlineFoodSearchModal({
            title: 'Buscar alimentos en internet (Open Food Facts / USDA)',
            initialQuery,
            showQty: false,
            onSelect: food => {
              upsertCatalogItem({
                name: food.displayName,
                unit: food.unit,
                kcal: food.kcal,
                p: food.p,
                c: food.c,
                g: food.g,
                category: food.sourceLabel
              });
              saveState();
              showToast(`Importado al catálogo: ${food.displayName}`);
              openCatalogModal();
            }
          });
        });

        body.querySelector('#btnAddCatalogFood').addEventListener('click', () => {
          const name = body.querySelector('#catNewName').value.trim();
          const unit = body.querySelector('#catNewUnit').value;
          const kcal = Math.max(0, Number(body.querySelector('#catNewKcal').value) || 0);
          const p = Math.max(0, Number(body.querySelector('#catNewP').value) || 0);
          const c = Math.max(0, Number(body.querySelector('#catNewC').value) || 0);
          const g = Math.max(0, Number(body.querySelector('#catNewG').value) || 0);
          if (!name) return;
          upsertCatalogItem({ name, unit, kcal, p, c, g, category: 'Personalizados' });
          saveState();
          body.querySelector('#catNewName').value = '';
          body.querySelector('#catNewKcal').value = '';
          body.querySelector('#catNewP').value = '';
          body.querySelector('#catNewC').value = '';
          body.querySelector('#catNewG').value = '';
          draw(search.value);
          showToast(`Guardado en catálogo: ${name}`);
        });

        search.addEventListener('input', () => draw(search.value));
        draw();
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: Lista del Súper
  // --------------------------------------------------------------------------
  function openShoppingListModal() {
    const selectedIds = new Set(state.menus.map(m => m.id));

    openModal({
      title: 'Lista del Súper (ingredientes acumulados)',
      wide: true,
      bodyHtml: `
        <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
          Selecciona los días que deseas preparar y se sumarán automáticamente las cantidades de cada ingrediente activo.
        </p>
        <div class="shop-days-checks" id="shopDays"></div>
        <div class="shop-list" id="shopList"></div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="btnCopyShop">📋 Copiar lista</button>
        <button class="btn btn-primary" id="shopClose">Cerrar</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#shopClose').addEventListener('click', closeModal);
        const daysWrap = body.querySelector('#shopDays');
        const listWrap = body.querySelector('#shopList');

        let latestSummary = [];

        function drawList() {
          const totals = new Map();
          state.menus.forEach(menu => {
            if (!selectedIds.has(menu.id)) return;
            menu.meals.forEach(meal =>
              meal.dishes.forEach(dish => {
                if (!dish.enabled) return;
                const mult = getDishMultiplier(dish);
                dish.ingredients.forEach(ing => {
                  if (ing.name.trim().toLowerCase() === 'agua') return;
                  let normUnit = ing.unit;
                  let normAmount = (Number(ing.amount) || 0) * mult;
                  if (isCupUnit(ing.unit)) {
                    normUnit = getIngredientBaseUnit(ing);
                    normAmount = normAmount * CUP_UNIT_FACTORS[ing.unit] * getCupGrams(ing);
                  }
                  const key = `${ing.name.trim().toLowerCase()}__${normUnit}`;
                  const curr = totals.get(key) || { name: ing.name.trim(), unit: normUnit, amount: 0 };
                  curr.amount += normAmount;
                  totals.set(key, curr);
                });
              })
            );
          });

          latestSummary = Array.from(totals.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
          listWrap.innerHTML = latestSummary.length
            ? latestSummary
                .map(
                  it => `
                <div class="shop-item">
                  <span>${escHtml(it.name)}</span>
                  <strong>${Number(it.amount.toFixed(1))} ${escHtml(it.unit)}</strong>
                </div>`
                )
                .join('')
            : `<div class="empty-state" style="grid-column:1/-1;">Selecciona al menos un menú.</div>`;
        }

        daysWrap.innerHTML = state.menus
          .map(
            m => `
            <label class="shop-day-chip">
              <input type="checkbox" value="${m.id}" checked />
              <span>${escHtml(m.shortTitle)}</span>
            </label>`
          )
          .join('');

        daysWrap.querySelectorAll('input[type="checkbox"]').forEach(chk => {
          chk.addEventListener('change', () => {
            if (chk.checked) selectedIds.add(chk.value);
            else selectedIds.delete(chk.value);
            drawList();
          });
        });

        footer.querySelector('#btnCopyShop').addEventListener('click', () => {
          const txt = latestSummary.map(i => `• ${i.name}: ${Number(i.amount.toFixed(1))} ${i.unit}`).join('\n');
          navigator.clipboard?.writeText(txt).then(
            () => showToast('Lista copiada al portapapeles'),
            () => showToast('No se pudo copiar automáticamente')
          );
        });

        drawList();
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: Export / Import JSON
  // --------------------------------------------------------------------------
  function openExportImportModal() {
    openModal({
      title: 'Respaldo de menús (Exportar / Importar JSON)',
      bodyHtml: `
        <p style="margin-top:0;font-size:0.85rem;color:var(--text-muted);">
          Tus cambios se guardan automáticamente en este navegador. También puedes descargar un respaldo JSON o cargar uno guardado.
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <button type="button" class="btn btn-primary" id="btnDownloadJson">⬇️ Descargar respaldo (.json)</button>
          <label class="btn btn-ghost" style="cursor:pointer;">
            ⬆️ Importar archivo (.json)
            <input type="file" id="importJsonFile" accept=".json,application/json" style="display:none;" />
          </label>
        </div>
      `,
      footerHtml: `<button class="btn btn-ghost" id="eiClose">Cerrar</button>`,
      onOpen: (body, footer) => {
        footer.querySelector('#eiClose').addEventListener('click', closeModal);
        body.querySelector('#btnDownloadJson').addEventListener('click', () => {
          const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `plan-nutricional-respaldo.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast('Respaldo descargado');
        });
        body.querySelector('#importJsonFile').addEventListener('change', e => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(reader.result);
              if (!parsed || !Array.isArray(parsed.menus) || parsed.menus.length === 0) {
                throw new Error('Formato inválido');
              }
              state = parsed;
              saveState();
              renderAll();
              closeModal();
              showToast('Menús importados correctamente');
            } catch (err) {
              alert('El archivo no tiene un formato JSON válido de menús.');
            }
          };
          reader.readAsText(file);
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // Modal: Reset to Original PDFs
  // --------------------------------------------------------------------------
  function openResetModal() {
    const active = getActiveMenu();
    openModal({
      title: 'Restaurar menús originales de los PDFs',
      bodyHtml: `
        <p style="margin-top:0;font-size:0.86rem;color:var(--text-muted);">
          Elige si deseas restaurar únicamente el menú actual o restablecer todos los menús y el catálogo al estado original extraído de tus 5 PDFs.
        </p>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="rsCancel">Cancelar</button>
        <button class="btn btn-soft" id="rsOne">Restaurar solo "${escHtml(active.shortTitle)}"</button>
        <button class="btn btn-outline-danger" id="rsAll">Restaurar TODOS los menús</button>
      `,
      onOpen: (_, footer) => {
        footer.querySelector('#rsCancel').addEventListener('click', closeModal);
        footer.querySelector('#rsOne').addEventListener('click', () => {
          const defaults = window.createDefaultMenus();
          const match = defaults.find(m => m.id === active.id);
          if (!match) {
            alert('Este menú fue creado manualmente y no tiene PDF original.');
            return;
          }
          const idx = state.menus.findIndex(m => m.id === active.id);
          state.menus[idx] = match;
          saveState();
          renderAll();
          closeModal();
          showToast(`Menú restaurado: ${match.title}`);
        });
        footer.querySelector('#rsAll').addEventListener('click', () => {
          const defaults = window.createDefaultMenus();
          const preservedCustomDishes = state.customDishes || [];
          const preservedDailyLogs = state.dailyLogs || {};
          state = {
            menus: defaults,
            catalog: clone(window.FOOD_CATALOG),
            customDishes: preservedCustomDishes,
            dailyLogs: preservedDailyLogs,
            activeMenuId: defaults[0].id,
            kcalGoal: 2300,
            macroGoals: state.macroGoals || { pPct: 25, cPct: 45, gPct: 30 }
          };
          saveState();
          renderAll();
          closeModal();
          showToast('Los 5 menús fueron restaurados (tus platillos creados se conservaron)');
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // Global Static Controls
  // --------------------------------------------------------------------------
  function openGoalsModal() {
    const activeMenu = getActiveMenu();
    const mg = state.macroGoals || { pPct: 25, cPct: 45, gPct: 30 };
    const hasCustom = Number(activeMenu.customGoal) > 0;
    const kcalPresets = [1500, 1800, 2000, 2200, 2300, 2500, 2800];
    const macroPresets = [
      { label: 'Balanceada (25 / 45 / 30)', p: 25, c: 45, g: 30 },
      { label: 'Alta proteína (30 / 40 / 30)', p: 30, c: 40, g: 30 },
      { label: 'Bajar grasa y mantener músculo (35 / 35 / 30)', p: 35, c: 35, g: 30 },
      { label: 'Deportista (25 / 50 / 25)', p: 25, c: 50, g: 25 },
      { label: 'Baja en carbos (30 / 25 / 45)', p: 30, c: 25, g: 45 }
    ];

    openModal({
      title: '🎯 Configurar metas de calorías y macronutrientes',
      wide: true,
      bodyHtml: `
        <div class="goals-section">
          <div class="goals-section-title">
            <span>1. Meta diaria de calorías</span>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label for="gGlobalKcal">Meta general para todos los menús (kcal)</label>
              <input type="number" id="gGlobalKcal" min="800" max="6000" step="50" value="${state.kcalGoal || 2300}" />
            </div>
            <div class="form-field">
              <label style="display:flex;align-items:center;gap:7px;cursor:pointer;color:var(--text);">
                <input type="checkbox" id="gCustomMenuChk" ${hasCustom ? 'checked' : ''} />
                Meta distinta solo para <strong>${escHtml(activeMenu.shortTitle)}</strong>
              </label>
              <input
                type="number"
                id="gCustomMenuKcal"
                min="800"
                max="6000"
                step="50"
                value="${hasCustom ? activeMenu.customGoal : state.kcalGoal || 2300}"
                ${hasCustom ? '' : 'disabled'}
              />
            </div>
          </div>
          <div class="goal-presets" id="gKcalPresets">
            ${kcalPresets
              .map(v => `<button type="button" class="source-pill ${Number(state.kcalGoal) === v ? 'active' : ''}" data-kp="${v}">${v.toLocaleString('es-MX')} kcal</button>`)
              .join('')}
          </div>
        </div>

        <div class="goals-section">
          <div class="goals-section-title">
            <span>2. Distribución de macronutrientes (%)</span>
            <span class="macro-sum-badge" id="gMacroSumBadge">Suma: ${mg.pPct + mg.cPct + mg.gPct}%</span>
          </div>
          <div class="goal-presets" id="gMacroPresets">
            ${macroPresets
              .map((mp, idx) => `<button type="button" class="source-pill" data-mp="${idx}">${mp.label}</button>`)
              .join('')}
          </div>
          <div class="macro-goal-grid">
            <div class="macro-goal-card">
              <label for="gPPct" style="color:var(--p-color);">Proteínas (%)</label>
              <input type="number" id="gPPct" min="0" max="100" step="1" value="${mg.pPct}" />
              <div class="macro-goal-grams" id="gPGramsPreview">0 g / día</div>
            </div>
            <div class="macro-goal-card">
              <label for="gCPct" style="color:var(--c-color);">Carbohidratos (%)</label>
              <input type="number" id="gCPct" min="0" max="100" step="1" value="${mg.cPct}" />
              <div class="macro-goal-grams" id="gCGramsPreview">0 g / día</div>
            </div>
            <div class="macro-goal-card">
              <label for="gGPct" style="color:var(--g-color);">Grasas (%)</label>
              <input type="number" id="gGPct" min="0" max="100" step="1" value="${mg.gPct}" />
              <div class="macro-goal-grams" id="gGGramsPreview">0 g / día</div>
            </div>
          </div>
        </div>

        <details class="calc-details">
          <summary>🧮 ¿No sabes cuántas calorías elegir? Abrir calculadora estimada (Mifflin-St Jeor) ▾</summary>
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-field">
              <label for="cSex">Sexo</label>
              <select id="cSex">
                <option value="m">Masculino</option>
                <option value="f">Femenino</option>
              </select>
            </div>
            <div class="form-field">
              <label for="cAge">Edad (años)</label>
              <input type="number" id="cAge" min="14" max="95" value="30" />
            </div>
            <div class="form-field">
              <label for="cWeight">Peso (kg)</label>
              <input type="number" id="cWeight" min="35" max="220" step="0.5" value="75" />
            </div>
            <div class="form-field">
              <label for="cHeight">Estatura (cm)</label>
              <input type="number" id="cHeight" min="120" max="220" value="172" />
            </div>
            <div class="form-field">
              <label for="cActivity">Nivel de actividad</label>
              <select id="cActivity">
                <option value="1.2">Sedentario (oficina / poco ejercicio)</option>
                <option value="1.375">Ligero (1–3 días/sem)</option>
                <option value="1.55" selected>Moderado (3–5 días/sem)</option>
                <option value="1.725">Activo (6–7 días/sem)</option>
                <option value="1.9">Muy intenso (atleta / físico diario)</option>
              </select>
            </div>
            <div class="form-field">
              <label for="cObjective">Objetivo</label>
              <select id="cObjective">
                <option value="cut_strong">Bajar de peso (−500 kcal)</option>
                <option value="recomp">Bajar grasa y mantener músculo (−350 kcal · alta proteína)</option>
                <option value="cut_mild">Déficit suave (−300 kcal)</option>
                <option value="maintain" selected>Mantenimiento (0 kcal)</option>
                <option value="bulk">Subir masa muscular (+300 kcal)</option>
              </select>
            </div>
          </div>
          <div class="calc-result-box">
            <div id="cResultText">Estimado diario: <strong>— kcal</strong></div>
            <button type="button" class="btn btn-primary btn-sm" id="btnApplyCalcGoal">Usar esta meta</button>
          </div>
        </details>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="gCancel">Cancelar</button>
        <button class="btn btn-primary" id="gSave">💾 Guardar metas</button>
      `,
      onOpen: (body, footer) => {
        const globalIn = body.querySelector('#gGlobalKcal');
        const customChk = body.querySelector('#gCustomMenuChk');
        const customIn = body.querySelector('#gCustomMenuKcal');
        const pIn = body.querySelector('#gPPct');
        const cIn = body.querySelector('#gCPct');
        const gIn = body.querySelector('#gGPct');
        const sumBadge = body.querySelector('#gMacroSumBadge');

        function activePreviewKcal() {
          return customChk.checked
            ? Math.max(500, Number(customIn.value) || 2300)
            : Math.max(500, Number(globalIn.value) || 2300);
        }

        function refreshMacroPreviews() {
          const kcal = activePreviewKcal();
          const p = Math.max(0, Number(pIn.value) || 0);
          const c = Math.max(0, Number(cIn.value) || 0);
          const g = Math.max(0, Number(gIn.value) || 0);
          const sum = Math.round(p + c + g);
          sumBadge.textContent = `Suma: ${sum}%${sum === 100 ? ' ✓' : ' (debe sumar 100%)'}`;
          sumBadge.classList.toggle('invalid', sum !== 100);

          body.querySelector('#gPGramsPreview').textContent = `${fmt((kcal * p) / 100 / 4)} g / día`;
          body.querySelector('#gCGramsPreview').textContent = `${fmt((kcal * c) / 100 / 4)} g / día`;
          body.querySelector('#gGGramsPreview').textContent = `${fmt((kcal * g) / 100 / 9)} g / día`;

          body.querySelectorAll('#gKcalPresets button').forEach(b => {
            b.classList.toggle('active', Number(b.dataset.kp) === Number(globalIn.value));
          });
        }

        const objectiveProfiles = {
          cut_strong: { adj: -500, macros: null, note: '' },
          recomp: { adj: -350, macros: { p: 35, c: 35, g: 30 }, note: ' · Macros sugeridos: 35% P / 35% C / 30% G' },
          cut_mild: { adj: -300, macros: null, note: '' },
          maintain: { adj: 0, macros: null, note: '' },
          bulk: { adj: 300, macros: { p: 25, c: 50, g: 25 }, note: ' · Macros sugeridos: 25% P / 50% C / 25% G' }
        };

        function refreshCalc() {
          const sex = body.querySelector('#cSex').value;
          const age = Number(body.querySelector('#cAge').value) || 30;
          const w = Number(body.querySelector('#cWeight').value) || 75;
          const h = Number(body.querySelector('#cHeight').value) || 172;
          const act = Number(body.querySelector('#cActivity').value) || 1.55;
          const objKey = body.querySelector('#cObjective').value;
          const profile = objectiveProfiles[objKey] || objectiveProfiles.maintain;
          const bmr = 10 * w + 6.25 * h - 5 * age + (sex === 'm' ? 5 : -161);
          const tdee = Math.round(bmr * act);
          const recommended = Math.max(1200, Math.round((tdee + profile.adj) / 10) * 10);
          body.querySelector('#cResultText').innerHTML = `Mantenimiento: <strong>${tdee.toLocaleString('es-MX')} kcal</strong> · Meta sugerida: <strong style="color:var(--primary-text);">${recommended.toLocaleString('es-MX')} kcal/día</strong><span style="color:var(--text-muted);font-size:0.78rem;">${profile.note}</span>`;
          const applyBtn = body.querySelector('#btnApplyCalcGoal');
          applyBtn.dataset.rec = recommended;
          applyBtn.dataset.obj = objKey;
        }

        customChk.addEventListener('change', () => {
          customIn.disabled = !customChk.checked;
          if (customChk.checked && !customIn.value) customIn.value = globalIn.value;
          refreshMacroPreviews();
        });

        [globalIn, customIn, pIn, cIn, gIn].forEach(el => el.addEventListener('input', refreshMacroPreviews));

        body.querySelectorAll('#gKcalPresets button').forEach(btn => {
          btn.addEventListener('click', () => {
            globalIn.value = btn.dataset.kp;
            refreshMacroPreviews();
          });
        });

        body.querySelectorAll('#gMacroPresets button').forEach(btn => {
          btn.addEventListener('click', () => {
            const mp = macroPresets[Number(btn.dataset.mp)];
            pIn.value = mp.p;
            cIn.value = mp.c;
            gIn.value = mp.g;
            refreshMacroPreviews();
          });
        });

        ['#cSex', '#cAge', '#cWeight', '#cHeight', '#cActivity', '#cObjective'].forEach(sel => {
          body.querySelector(sel).addEventListener('input', refreshCalc);
          body.querySelector(sel).addEventListener('change', refreshCalc);
        });

        body.querySelector('#btnApplyCalcGoal').addEventListener('click', e => {
          const rec = Number(e.currentTarget.dataset.rec) || 2200;
          const objKey = e.currentTarget.dataset.obj;
          const profile = objectiveProfiles[objKey];
          if (customChk.checked) {
            customIn.value = rec;
          } else {
            globalIn.value = rec;
          }
          if (profile && profile.macros) {
            pIn.value = profile.macros.p;
            cIn.value = profile.macros.c;
            gIn.value = profile.macros.g;
          }
          refreshMacroPreviews();
          const extra = profile && profile.macros ? ` y macros ${profile.macros.p}/${profile.macros.c}/${profile.macros.g}` : '';
          showToast(`Meta sugerida aplicada: ${rec.toLocaleString('es-MX')} kcal${extra}`);
        });

        refreshMacroPreviews();
        refreshCalc();

        footer.querySelector('#gCancel').addEventListener('click', closeModal);
        footer.querySelector('#gSave').addEventListener('click', () => {
          const newGlobal = Math.max(800, Number(globalIn.value) || 2300);
          const p = Math.max(0, Number(pIn.value) || 0);
          const c = Math.max(0, Number(cIn.value) || 0);
          const g = Math.max(0, Number(gIn.value) || 0);
          if (Math.round(p + c + g) !== 100) {
            showToast('Los porcentajes de proteínas, carbos y grasas deben sumar 100%');
            return;
          }

          state.kcalGoal = newGlobal;
          state.macroGoals = { pPct: p, cPct: c, gPct: g };
          if (customChk.checked) {
            activeMenu.customGoal = Math.max(800, Number(customIn.value) || newGlobal);
          } else {
            delete activeMenu.customGoal;
          }

          saveState();
          updateDashboard();
          closeModal();
          showToast(`Metas guardadas (${getEffectiveGoal(activeMenu).toLocaleString('es-MX')} kcal)`);
        });
      }
    });
  }

  document.getElementById('btnGoals').addEventListener('click', openGoalsModal);
  document.getElementById('btnGoalBoxConfig').addEventListener('click', openGoalsModal);

  document.getElementById('kcalGoalInput').addEventListener('input', e => {
    const val = Number(e.target.value);
    if (val > 0) {
      const menu = getActiveMenu();
      if (Number(menu.customGoal) > 0) {
        menu.customGoal = val;
      } else {
        state.kcalGoal = val;
      }
      saveState();
      updateDashboard();
    }
  });

  const filterInput = document.getElementById('dishFilterInput');
  const btnClearFilter = document.getElementById('btnClearFilter');

  filterInput.addEventListener('input', () => {
    filterText = filterInput.value;
    btnClearFilter.classList.toggle('hidden', !filterText);
    renderMeals();
  });

  btnClearFilter.addEventListener('click', () => {
    filterText = '';
    filterInput.value = '';
    btnClearFilter.classList.add('hidden');
    renderMeals();
  });

  document.getElementById('btnAddMeal').addEventListener('click', () => openEditMealModal(null));
  document.getElementById('btnRenameMenu').addEventListener('click', openRenameMenuModal);

  document.getElementById('btnDuplicateMenu').addEventListener('click', () => {
    const curr = getActiveMenu();
    const copy = clone(curr);
    copy.id = uid('menu');
    copy.title = curr.title + ' (Copia)';
    copy.shortTitle = curr.shortTitle + ' *';
    copy.sourcePdf = '';
    copy.meals.forEach(ml => {
      ml.id = uid('meal');
      ml.dishes.forEach(d => {
        d.id = uid('dish');
        d.ingredients.forEach(i => (i.id = uid('ing')));
      });
    });
    state.menus.push(copy);
    state.activeMenuId = copy.id;
    saveState();
    renderAll();
    showToast('Menú duplicado');
  });

  document.getElementById('btnDeleteMenu').addEventListener('click', () => {
    if (state.menus.length <= 1) return;
    const curr = getActiveMenu();
    if (confirm(`¿Eliminar el menú "${curr.title}"?`)) {
      state.menus = state.menus.filter(m => m.id !== curr.id);
      state.activeMenuId = state.menus[0].id;
      saveState();
      renderAll();
      showToast('Menú eliminado');
    }
  });

  document.getElementById('btnCompare').addEventListener('click', openCompareModal);
  document.getElementById('btnCatalog').addEventListener('click', openCatalogModal);
  document.getElementById('btnShopping').addEventListener('click', openShoppingListModal);
  document.getElementById('btnExportImport').addEventListener('click', openExportImportModal);
  document.getElementById('btnResetDay').addEventListener('click', openResetModal);

  // --------------------------------------------------------------------------
  // Buscador Nutricional en Línea (Open Food Facts + USDA FoodData Central)
  // --------------------------------------------------------------------------
  function cleanBrandTag(tag) {
    return String(tag || '')
      .replace(/^[a-z]{2}:/i, '')
      .replace(/-/g, ' ')
      .trim();
  }

  async function searchOpenFoodFacts(query) {
    const url =
      'https://search.openfoodfacts.org/search?q=' +
      encodeURIComponent(query) +
      '&page_size=24&fields=product_name,brands,nutriments,countries_tags,code';
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const hits = Array.isArray(data.hits) ? data.hits : [];

    const parsed = hits
      .map(h => {
        const n = h.nutriments || {};
        let kcal = Number(n['energy-kcal_100g']);
        if (!Number.isFinite(kcal) || kcal <= 0) {
          const kj = Number(n['energy-kj_100g']);
          if (Number.isFinite(kj) && kj > 0) kcal = kj / 4.184;
        }
        if (!Number.isFinite(kcal)) return null;

        const p = Number(n['proteins_100g']) || 0;
        const c = Number(n['carbohydrates_100g']) || 0;
        const g = Number(n['fat_100g']) || 0;
        const name = String(h.product_name || '').trim();
        if (!name) return null;

        const brandsArr = Array.isArray(h.brands)
          ? h.brands.map(cleanBrandTag).filter(Boolean)
          : typeof h.brands === 'string'
          ? [cleanBrandTag(h.brands)].filter(Boolean)
          : [];
        const brand = brandsArr.slice(0, 2).join(', ');
        const isMx =
          Array.isArray(h.countries_tags) &&
          h.countries_tags.some(t => String(t).toLowerCase().includes('mexico'));

        const displayName =
          brand && !name.toLowerCase().includes(brand.toLowerCase())
            ? `${name} (${brand})`
            : name;

        return {
          name,
          brand,
          displayName,
          unit: 'g',
          kcal: Math.round(kcal * 10) / 10,
          p: Math.round(p * 10) / 10,
          c: Math.round(c * 10) / 10,
          g: Math.round(g * 10) / 10,
          isMx,
          sourceLabel: 'Open Food Facts',
          sourceUrl: h.code
            ? 'https://mx.openfoodfacts.org/producto/' + encodeURIComponent(h.code)
            : 'https://mx.openfoodfacts.org/'
        };
      })
      .filter(Boolean);

    // Prioritize Mexican products first, then deduplicate by displayName
    parsed.sort((a, b) => Number(b.isMx) - Number(a.isMx));
    const seen = new Set();
    return parsed.filter(item => {
      const k = item.displayName.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  async function searchUSDA(query) {
    const url =
      'https://api.nal.usda.gov/fdc/v1/foods/search?api_key=DEMO_KEY&pageSize=15&query=' +
      encodeURIComponent(query);
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const foods = Array.isArray(data.foods) ? data.foods : [];

    return foods
      .map(f => {
        const list = Array.isArray(f.foodNutrients) ? f.foodNutrients : [];
        const findNut = (nums, namePart) => {
          const hit =
            list.find(n => nums.includes(String(n.nutrientNumber))) ||
            list.find(n => String(n.nutrientName || '').toLowerCase().includes(namePart));
          return hit ? Number(hit.value) || 0 : 0;
        };

        const kcalHit =
          list.find(n => String(n.nutrientNumber) === '208') ||
          list.find(
            n =>
              String(n.nutrientName || '').toLowerCase() === 'energy' &&
              String(n.unitName || '').toUpperCase() === 'KCAL'
          );
        const kcal = kcalHit ? Number(kcalHit.value) : NaN;
        if (!Number.isFinite(kcal)) return null;

        const p = findNut(['203'], 'protein');
        const c = findNut(['205'], 'carbohydrate');
        const g = findNut(['204'], 'total lipid');

        const rawDesc = String(f.description || '').trim();
        if (!rawDesc) return null;
        const name = rawDesc.charAt(0).toUpperCase() + rawDesc.slice(1).toLowerCase();
        const brand = String(f.brandName || f.brandOwner || '').trim();
        const displayName = brand ? `${name} (${brand})` : name;

        return {
          name,
          brand,
          displayName,
          unit: 'g',
          kcal: Math.round(kcal * 10) / 10,
          p: Math.round(p * 10) / 10,
          c: Math.round(c * 10) / 10,
          g: Math.round(g * 10) / 10,
          isMx: false,
          sourceLabel: 'USDA',
          sourceUrl: f.fdcId
            ? 'https://fdc.nal.usda.gov/food-details/' + encodeURIComponent(f.fdcId) + '/nutrients'
            : 'https://fdc.nal.usda.gov/'
        };
      })
      .filter(Boolean);
  }

  async function searchOnlineFoods(query, source = 'auto') {
    if (source === 'off') {
      return await searchOpenFoodFacts(query);
    }
    if (source === 'usda') {
      return await searchUSDA(query);
    }

    // Auto: try Open Food Facts first (great for Spanish & Mexican brands), fallback/supplement with USDA
    let offResults = [];
    let offError = null;
    try {
      offResults = await searchOpenFoodFacts(query);
    } catch (e) {
      offError = e;
    }

    if (offResults.length >= 6) {
      return offResults;
    }

    let usdaResults = [];
    try {
      usdaResults = await searchUSDA(query);
    } catch (e) {
      if (offError) throw offError;
    }

    return [...offResults, ...usdaResults];
  }

  function openOnlineFoodSearchModal({
    title = 'Buscar alimento en línea',
    initialQuery = '',
    showQty = true,
    defaultQty = 100,
    onSelect
  }) {
    let activeSource = 'auto';

    openModal({
      title,
      wide: true,
      bodyHtml: `
        <p style="margin-top:0;font-size:0.83rem;color:var(--text-muted);">
          Consulta en tiempo real calorías y macronutrientes (por cada 100 g) desde
          <a class="ref-link" href="https://mx.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts México ↗</a>
          (productos en español y marcas comerciales) y
          <a class="ref-link" href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener noreferrer">USDA FoodData Central ↗</a>
          (base oficial del Depto. de Agricultura de EE. UU.).
        </p>

        <form class="online-search-bar" id="onlineSearchForm">
          <input
            type="text"
            id="onlineSearchInput"
            value="${escHtml(initialQuery)}"
            placeholder="Ej. yogurt griego Oikos, pan Bimbo cero, pechuga de pavo, chía..."
            required
          />
          <button type="submit" class="btn btn-primary" id="btnRunOnlineSearch">🔍 Buscar</button>
        </form>

        <div class="online-source-tabs">
          <div class="source-pills" id="sourcePills">
            <button type="button" class="source-pill active" data-src="auto">✨ Automático</button>
            <button type="button" class="source-pill" data-src="off">🇲🇽 Open Food Facts</button>
            <button type="button" class="source-pill" data-src="usda">🇺🇸 USDA Genéricos</button>
          </div>
          <span style="font-size:0.75rem;color:var(--text-light);" id="onlineCountLabel"></span>
        </div>

        <div class="online-results" id="onlineResults">
          <div class="online-status">Escribe un alimento o marca comercial y presiona <strong>Buscar</strong>.</div>
        </div>
      `,
      footerHtml: `
        <div class="ref-footer-inline" style="margin-right:auto;">
          <span>Fuentes:</span>
          <a class="ref-link" href="https://mx.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">mx.openfoodfacts.org ↗</a>
          <span>·</span>
          <a class="ref-link" href="https://fdc.nal.usda.gov/" target="_blank" rel="noopener noreferrer">fdc.nal.usda.gov ↗</a>
        </div>
        <button class="btn btn-ghost" id="onlineClose">Cerrar</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#onlineClose').addEventListener('click', closeModal);
        const input = body.querySelector('#onlineSearchInput');
        const form = body.querySelector('#onlineSearchForm');
        const resultsEl = body.querySelector('#onlineResults');
        const countLabel = body.querySelector('#onlineCountLabel');

        async function runSearch() {
          const q = input.value.trim();
          if (!q) return;

          countLabel.textContent = '';
          resultsEl.innerHTML = `<div class="online-status"><span class="spinner"></span>Buscando "<strong>${escHtml(q)}</strong>" en bases nutricionales...</div>`;

          try {
            const items = await searchOnlineFoods(q, activeSource);
            if (!items.length) {
              resultsEl.innerHTML = `
                <div class="online-status">
                  No se encontraron resultados con información nutricional para "<strong>${escHtml(q)}</strong>".
                  <br><small>Prueba con un término más corto o cambia a la pestaña <b>USDA Genéricos</b> (en inglés o español).</small>
                </div>`;
              return;
            }

            countLabel.textContent = `${items.length} resultados encontrados`;
            resultsEl.innerHTML = items
              .map(
                (item, idx) => `
              <div class="online-card" data-res-idx="${idx}">
                <div class="online-card-info">
                  <div class="online-card-title">
                    <span>${escHtml(item.name)}</span>
                    ${item.isMx ? `<span class="online-badge-mx">🇲🇽 México</span>` : ''}
                    <span class="online-badge-src">${escHtml(item.sourceLabel)}</span>
                    ${
                      item.sourceUrl
                        ? `<a class="ref-link-xs" href="${escHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir ficha nutricional original">Ver ficha ↗</a>`
                        : ''
                    }
                  </div>
                  ${item.brand ? `<div class="online-card-brand">Marca: ${escHtml(item.brand)}</div>` : ''}
                  <div class="online-card-macros">
                    <span class="okcal">${fmt(item.kcal)} kcal / 100g</span>
                    <span style="color:var(--p-color);">P ${item.p}g</span>
                    <span style="color:var(--c-color);">C ${item.c}g</span>
                    <span style="color:var(--g-color);">G ${item.g}g</span>
                  </div>
                </div>
                <div class="online-card-actions">
                  ${
                    showQty
                      ? `<input type="number" class="online-qty-input" min="1" step="any" value="${defaultQty}" title="Cantidad en gramos" /><span style="font-size:0.78rem;color:var(--text-muted);font-weight:700;">g</span>`
                      : ''
                  }
                  <button type="button" class="btn btn-primary btn-sm" data-pick-idx="${idx}">
                    ${showQty ? '+ Agregar' : 'Usar datos'}
                  </button>
                </div>
              </div>
            `
              )
              .join('');

            resultsEl.querySelectorAll('[data-pick-idx]').forEach(btn => {
              btn.addEventListener('click', () => {
                const chosen = items[Number(btn.dataset.pickIdx)];
                const card = btn.closest('.online-card');
                const qtyInput = card ? card.querySelector('.online-qty-input') : null;
                const qty = qtyInput ? Math.max(1, Number(qtyInput.value) || 100) : defaultQty;
                if (onSelect) onSelect(chosen, qty);
              });
            });
          } catch (err) {
            resultsEl.innerHTML = `
              <div class="online-status">
                No se pudo conectar con la base de datos en línea (${escHtml(err.message || 'error de red')}).
                <br><small>Verifica tu conexión a internet o prueba cambiando la pestaña de fuente arriba.</small>
              </div>`;
          }
        }

        body.querySelectorAll('#sourcePills .source-pill').forEach(pill => {
          pill.addEventListener('click', () => {
            activeSource = pill.dataset.src;
            body.querySelectorAll('#sourcePills .source-pill').forEach(p =>
              p.classList.toggle('active', p === pill)
            );
            if (input.value.trim()) runSearch();
          });
        });

        form.addEventListener('submit', e => {
          e.preventDefault();
          runSearch();
        });

        input.focus();
        if (initialQuery) {
          runSearch();
        }
      }
    });
  }

  // --------------------------------------------------------------------------
  // Theme Switcher (Claro / Oscuro / Automático según sistema)
  // --------------------------------------------------------------------------
  const THEME_KEY = 'mi_plan_nutricional_theme';
  const darkMediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function getThemePreference() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
    } catch (e) {}
    return 'auto';
  }

  function applyTheme(pref) {
    const resolvedDark = pref === 'dark' || (pref === 'auto' && darkMediaQuery && darkMediaQuery.matches);
    if (resolvedDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    document.querySelectorAll('#themeSwitcher .theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.themePref === pref);
    });
  }

  function setThemePreference(pref) {
    try {
      localStorage.setItem(THEME_KEY, pref);
    } catch (e) {}
    applyTheme(pref);
    const labels = { light: 'Modo claro activado', dark: 'Modo oscuro activado', auto: 'Modo automático (según sistema)' };
    showToast(labels[pref] || 'Tema actualizado');
  }

  document.querySelectorAll('#themeSwitcher .theme-btn').forEach(btn => {
    btn.addEventListener('click', () => setThemePreference(btn.dataset.themePref));
  });

  if (darkMediaQuery) {
    const onSysChange = () => {
      if (getThemePreference() === 'auto') applyTheme('auto');
    };
    if (darkMediaQuery.addEventListener) {
      darkMediaQuery.addEventListener('change', onSysChange);
    } else if (darkMediaQuery.addListener) {
      darkMediaQuery.addListener(onSysChange);
    }
  }

  applyTheme(getThemePreference());

  // --------------------------------------------------------------------------
  // Apartado: Mis Platillos (Creador de platillos + Recetario + Agregar a Menú)
  // --------------------------------------------------------------------------
  function updateCustomDishesBadge() {
    const badge = document.getElementById('customDishesCountBadge');
    const count = (state.customDishes || []).length;
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
  }

  function setActiveView(view) {
    activeView = view;
    const isDishes = view === 'dishes';
    const isTracker = view === 'tracker';
    document.getElementById('menusView').classList.toggle('hidden', view !== 'menus');
    document.getElementById('dishesView').classList.toggle('hidden', !isDishes);
    document.getElementById('trackerView').classList.toggle('hidden', !isTracker);
    document.getElementById('btnDishesStudio').classList.toggle('studio-active', isDishes);
    document.getElementById('btnDailyTracker').classList.toggle('studio-active', isTracker);
    renderDayTabs();
    if (isDishes) {
      renderDishBuilder();
      renderDishesLibrary();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (isTracker) {
      renderDailyTracker();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      updateDashboard();
      renderMeals();
    }
  }

  function updateBuilderLiveTotals() {
    const dt = calcDish({ servings: 1, ingredients: builderDraft.ingredients });
    document.getElementById('builderTotalKcal').textContent = `${fmt(dt.kcal)} kcal`;
    document.getElementById('builderTotalMacros').innerHTML = `
      <span class="mp">P ${fmt(dt.p, 1)}g</span>
      <span class="mc">C ${fmt(dt.c, 1)}g</span>
      <span class="mg">G ${fmt(dt.g, 1)}g</span>
    `;

    const pKcal = dt.p * 4;
    const cKcal = dt.c * 4;
    const gKcal = dt.g * 9;
    const totalMacroKcal = pKcal + cKcal + gKcal;
    const pPct = totalMacroKcal > 0 ? Math.round((pKcal / totalMacroKcal) * 100) : 0;
    const cPct = totalMacroKcal > 0 ? Math.round((cKcal / totalMacroKcal) * 100) : 0;
    const gPct = totalMacroKcal > 0 ? Math.max(0, 100 - pPct - cPct) : 0;
    document.getElementById('bBarP').style.width = `${pPct}%`;
    document.getElementById('bBarC').style.width = `${cPct}%`;
    document.getElementById('bBarG').style.width = `${gPct}%`;

    builderDraft.ingredients.forEach(ing => {
      const it = calcIngredient(ing, 1);
      const kcalEl = document.querySelector(`[data-bing-kcal="${ing.id}"]`);
      const macroEl = document.querySelector(`[data-bing-macros="${ing.id}"]`);
      const baseEl = document.querySelector(`[data-bing-base="${ing.id}"]`);
      if (kcalEl) kcalEl.textContent = `${fmt(it.kcal)} kcal`;
      if (macroEl) macroEl.textContent = `P ${fmt(it.p, 1)} · C ${fmt(it.c, 1)} · G ${fmt(it.g, 1)}`;
      if (baseEl) {
        baseEl.textContent = formatIngBaseLabel(ing);
      }
      const equivEl = document.querySelector(`[data-bing-equiv="${ing.id}"]`);
      if (equivEl) {
        equivEl.textContent = formatCupEquivText(ing);
      }
    });
  }

  function renderDishBuilder() {
    const isEditing = Boolean(builderDraft.editingId);
    document.getElementById('builderModeBadge').textContent = isEditing ? 'Editando platillo' : 'Nuevo platillo';
    document.getElementById('builderHeading').textContent = isEditing
      ? `Editando: ${builderDraft.name || 'Platillo'}`
      : 'Crear un platillo nuevo';
    document.getElementById('btnBuilderSave').textContent = isEditing ? '💾 Actualizar platillo' : '💾 Guardar platillo';

    const nameIn = document.getElementById('bDishName');
    const catIn = document.getElementById('bDishCategory');
    const noteIn = document.getElementById('bDishNote');
    if (document.activeElement !== nameIn) nameIn.value = builderDraft.name;
    catIn.value = builderDraft.category || 'Comida';
    if (document.activeElement !== noteIn) noteIn.value = builderDraft.note || '';

    // Emoji selector
    const emojiRow = document.getElementById('builderEmojiRow');
    emojiRow.innerHTML = EMOJI_CHOICES.map(
      em => `<button type="button" class="btn btn-xs ${em === builderDraft.icon ? 'btn-primary' : 'btn-ghost'}" data-bem="${em}" style="font-size:1.1rem;">${em}</button>`
    ).join('');
    emojiRow.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        builderDraft.icon = b.dataset.bem;
        emojiRow.querySelectorAll('button').forEach(x => {
          x.classList.toggle('btn-primary', x === b);
          x.classList.toggle('btn-ghost', x !== b);
        });
      });
    });

    // Ingredients table
    const tbody = document.getElementById('builderIngTbody');
    if (!builderDraft.ingredients.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-light);padding:16px;">Agrega ingredientes abajo desde el catálogo o usando <strong>🌐 Buscar en línea</strong> para calcular las calorías del platillo.</td></tr>`;
    } else {
      tbody.innerHTML = builderDraft.ingredients
        .map(ing => {
          const it = calcIngredient(ing, 1);
          const perLabel = ing.unit === 'pza' ? 'pza' : '100' + ing.unit;
          return `
            <tr>
              <td class="ing-name-cell">
                <input type="text" class="ing-name-input" list="foodCatalogDatalist" value="${escHtml(ing.name)}" data-bact="name" data-bid="${ing.id}" />
                <input type="text" class="ing-measure-input" value="${escHtml(ing.measure || '')}" data-bact="measure" data-bid="${ing.id}" placeholder="Equivalencia (opcional)" />
              </td>
              <td style="white-space:nowrap;">
                ${
                  isCupUnit(ing.unit)
                    ? `
                      <div class="cup-stepper">
                        <button type="button" class="qty-btn" data-bact="dec" data-bid="${ing.id}" title="Medida anterior">−</button>
                        <select class="unit-select" data-bact="unit" data-bid="${ing.id}">
                          ${renderUnitOptionsHtml(ing.unit)}
                        </select>
                        <button type="button" class="qty-btn" data-bact="inc" data-bid="${ing.id}" title="Siguiente medida">+</button>
                      </div>
                      <span class="cup-equiv-tag" data-bing-equiv="${ing.id}">${formatCupEquivText(ing)}</span>
                    `
                    : `
                      <div class="qty-stepper">
                        <button type="button" class="qty-btn" data-bact="dec" data-bid="${ing.id}">−</button>
                        <input type="number" class="qty-input" min="0" step="any" value="${ing.amount}" data-bact="amount" data-bid="${ing.id}" />
                        <button type="button" class="qty-btn" data-bact="inc" data-bid="${ing.id}">+</button>
                      </div>
                      <select class="unit-select" data-bact="unit" data-bid="${ing.id}">
                        ${renderUnitOptionsHtml(ing.unit)}
                      </select>
                    `
                }
              </td>
              <td>
                <button type="button" class="kcal100-btn" data-bact="nutr" data-bid="${ing.id}" title="Ajustar calorías, macros y peso de 1 taza">
                  <span data-bing-base="${ing.id}">${formatIngBaseLabel(ing)}</span> ✎
                </button>
              </td>
              <td style="text-align:right;">
                <div class="ing-kcal-val" data-bing-kcal="${ing.id}">${fmt(it.kcal)} kcal</div>
                <div class="ing-macros-val" data-bing-macros="${ing.id}">P ${fmt(it.p, 1)} · C ${fmt(it.c, 1)} · G ${fmt(it.g, 1)}</div>
              </td>
              <td style="text-align:right;width:36px;">
                <button type="button" class="icon-btn-sm danger" data-bact="del" data-bid="${ing.id}" title="Quitar ingrediente">×</button>
              </td>
            </tr>
          `;
        })
        .join('');

      // Bind ingredient row events
      tbody.querySelectorAll('[data-bact="amount"]').forEach(inp => {
        inp.addEventListener('input', () => {
          const item = builderDraft.ingredients.find(i => i.id === inp.dataset.bid);
          if (item) {
            item.amount = Math.max(0, Number(inp.value) || 0);
            updateBuilderLiveTotals();
          }
        });
      });

      tbody.querySelectorAll('[data-bact="name"]').forEach(inp => {
        inp.addEventListener('input', () => {
          const item = builderDraft.ingredients.find(i => i.id === inp.dataset.bid);
          if (!item) return;
          item.name = inp.value;
          const match = findCatalogByName(inp.value);
          if (match) {
            item.catalogId = match.id;
            item.kcal100 = match.kcal;
            item.p100 = match.p;
            item.c100 = match.c;
            item.g100 = match.g;
            item.unit = match.unit;
            const row = inp.closest('tr');
            const sel = row ? row.querySelector('[data-bact="unit"]') : null;
            if (sel) sel.value = match.unit;
          }
          updateBuilderLiveTotals();
        });
      });

      tbody.querySelectorAll('[data-bact="measure"]').forEach(inp => {
        inp.addEventListener('input', () => {
          const item = builderDraft.ingredients.find(i => i.id === inp.dataset.bid);
          if (item) item.measure = inp.value;
        });
      });

      tbody.querySelectorAll('[data-bact="unit"]').forEach(sel => {
        sel.addEventListener('change', () => {
          const item = builderDraft.ingredients.find(i => i.id === sel.dataset.bid);
          if (item) {
            const wasCup = isCupUnit(item.unit);
            convertIngredientUnit(item, sel.value);
            const nowCup = isCupUnit(item.unit);
            if (wasCup !== nowCup) {
              renderDishBuilder();
            } else {
              const row = sel.closest('tr');
              const amtInp = row ? row.querySelector('[data-bact="amount"]') : null;
              if (amtInp) amtInp.value = item.amount;
              updateBuilderLiveTotals();
            }
          }
        });
      });

      tbody.querySelectorAll('button[data-bact]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.bid;
          const act = btn.dataset.bact;
          const item = builderDraft.ingredients.find(i => i.id === id);
          if (!item) return;

          if (act === 'inc' || act === 'dec') {
            const row = btn.closest('tr');
            if (isCupUnit(item.unit)) {
              stepCupUnit(item, act === 'inc' ? 1 : -1);
              const sel = row ? row.querySelector('[data-bact="unit"]') : null;
              if (sel) sel.value = item.unit;
            } else {
              const step = smartStep(Number(item.amount) || 0, item.unit);
              const delta = act === 'inc' ? step : -step;
              item.amount = Math.max(0, Number(((Number(item.amount) || 0) + delta).toFixed(2)));
              const inp = row ? row.querySelector('[data-bact="amount"]') : null;
              if (inp) inp.value = item.amount;
            }
            updateBuilderLiveTotals();
          } else if (act === 'del') {
            builderDraft.ingredients = builderDraft.ingredients.filter(i => i.id !== id);
            renderDishBuilder();
          } else if (act === 'nutr') {
            openBuilderIngNutrModal(item);
          }
        });
      });
    }

    updateBuilderLiveTotals();
  }

  function openBuilderIngNutrModal(ing) {
    const baseU = getIngredientBaseUnit(ing);
    // Guardar también peso por pieza al editar valores nutricionales si aplica
    const pg = getPieceGrams(ing);
    const baseUnit = ing.unit === 'pza' && pg <= 0 ? 'por pieza' : `por cada 100 ${baseU}`;
    const cupG = getCupGrams(ing);
    openModal({
      title: `Valores nutricionales: ${ing.name}`,
      bodyHtml: `
        <div class="form-grid">
          <div class="form-field full">
            <label>Nombre</label>
            <input type="text" id="bmName" value="${escHtml(ing.name)}" />
          </div>
          <div class="form-field">
            <label>Calorías (${baseUnit})</label>
            <input type="number" id="bmKcal" min="0" step="any" value="${ing.kcal100}" />
          </div>
          <div class="form-field">
            <label>Proteínas g (${baseUnit})</label>
            <input type="number" id="bmP" min="0" step="any" value="${ing.p100}" />
          </div>
          <div class="form-field">
            <label>Carbohidratos g (${baseUnit})</label>
            <input type="number" id="bmC" min="0" step="any" value="${ing.c100}" />
          </div>
          <div class="form-field">
            <label>Grasas g (${baseUnit})</label>
            <input type="number" id="bmG" min="0" step="any" value="${ing.g100}" />
          </div>
          <div class="form-field full">
            <label>Equivalencia de 1 taza (${baseU}) — usado para taza, ½, ⅓ y ¼ taza</label>
            <input type="number" id="bmCupG" min="1" step="any" value="${cupG}" />
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="bmOnline" style="margin-right:auto;">🌐 Buscar en línea</button>
        <button class="btn btn-ghost" id="bmCancel">Cancelar</button>
        <button class="btn btn-primary" id="bmSave">Guardar</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#bmCancel').addEventListener('click', closeModal);
        footer.querySelector('#bmOnline').addEventListener('click', () => {
          const q = body.querySelector('#bmName').value.trim() || ing.name;
          openOnlineFoodSearchModal({
            title: `Buscar en línea: ${q}`,
            initialQuery: q,
            showQty: false,
            onSelect: food => {
              ing.name = food.displayName;
              ing.kcal100 = food.kcal;
              ing.p100 = food.p;
              ing.c100 = food.c;
              ing.g100 = food.g;
              ing.unit = food.unit;
              upsertCatalogItem({ name: food.displayName, unit: food.unit, kcal: food.kcal, p: food.p, c: food.c, g: food.g, category: food.sourceLabel });
              saveState();
              renderDishBuilder();
              closeModal();
            }
          });
        });
        footer.querySelector('#bmSave').addEventListener('click', () => {
          ing.name = body.querySelector('#bmName').value.trim() || ing.name;
          ing.kcal100 = Math.max(0, Number(body.querySelector('#bmKcal').value) || 0);
          ing.p100 = Math.max(0, Number(body.querySelector('#bmP').value) || 0);
          ing.c100 = Math.max(0, Number(body.querySelector('#bmC').value) || 0);
          ing.g100 = Math.max(0, Number(body.querySelector('#bmG').value) || 0);
          ing.cupGrams = Math.max(1, Number(body.querySelector('#bmCupG').value) || cupG);
          const savedCat = upsertCatalogItem({ name: ing.name, unit: ing.unit === 'pza' ? 'pza' : baseU, kcal: ing.kcal100, p: ing.p100, c: ing.c100, g: ing.g100, category: 'Personalizados' });
          savedCat.cupGrams = ing.cupGrams;
          saveState();
          renderDishBuilder();
          closeModal();
        });
      }
    });
  }

  function saveBuilderDish() {
    const name = document.getElementById('bDishName').value.trim();
    const category = document.getElementById('bDishCategory').value;
    const note = document.getElementById('bDishNote').value.trim();

    if (!name) {
      showToast('Escribe un nombre para el platillo');
      document.getElementById('bDishName').focus();
      return null;
    }

    const cleanIngredients = clone(builderDraft.ingredients).map(i => ({ ...i, id: uid('ing') }));
    let savedDish;

    if (builderDraft.editingId) {
      const idx = state.customDishes.findIndex(d => d.id === builderDraft.editingId);
      if (idx >= 0) {
        state.customDishes[idx] = {
          ...state.customDishes[idx],
          name,
          icon: builderDraft.icon || '🍽️',
          category,
          note,
          ingredients: cleanIngredients
        };
        savedDish = state.customDishes[idx];
      }
    }

    if (!savedDish) {
      savedDish = {
        id: uid('cdish'),
        name,
        icon: builderDraft.icon || '🍽️',
        category,
        note,
        ingredients: cleanIngredients,
        createdAt: Date.now()
      };
      state.customDishes.unshift(savedDish);
    }

    saveState();
    updateCustomDishesBadge();
    builderDraft = createEmptyBuilderDraft();
    renderDishBuilder();
    renderDishesLibrary();
    showToast(`Platillo guardado: ${savedDish.name}`);
    return savedDish;
  }

  // Modal: Elegir a qué Menú y Tiempo de Comida agregar un platillo
  function openAddDishToMenuModal(dishObj, suggestedCategory = '') {
    const dt = calcDish({ servings: 1, ingredients: dishObj.ingredients || [] });

    openModal({
      title: `Agregar "${dishObj.name}" a un menú`,
      bodyHtml: `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 13px;border-radius:11px;background:var(--surface-subtle);border:1px solid var(--border);margin-bottom:14px;">
          <div>
            <strong>${escHtml(dishObj.icon || '🍽️')} ${escHtml(dishObj.name)}</strong>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">
              ${(dishObj.ingredients || []).length} ingredientes · P ${fmt(dt.p, 1)}g · C ${fmt(dt.c, 1)}g · G ${fmt(dt.g, 1)}g
            </div>
          </div>
          <div class="dish-kcal-badge">${fmt(dt.kcal)} <small>kcal</small></div>
        </div>

        <div class="form-grid">
          <div class="form-field">
            <label for="addToMenuSel">Menú destino</label>
            <select id="addToMenuSel">
              ${state.menus
                .map(m => `<option value="${m.id}" ${m.id === state.activeMenuId ? 'selected' : ''}>${escHtml(m.title)} (${fmt(calcMenu(m).kcal)} kcal)</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="addToMealSel">Tiempo de comida</label>
            <select id="addToMealSel"></select>
          </div>
          <div class="form-field">
            <label for="addToServingsSel">Porción inicial</label>
            <select id="addToServingsSel">
              <option value="0.5">0.5×</option>
              <option value="1" selected>1×</option>
              <option value="1.5">1.5×</option>
              <option value="2">2×</option>
            </select>
          </div>
          <div class="form-field" style="justify-content:flex-end;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;color:var(--text);padding-bottom:8px;">
              <input type="checkbox" id="addAndJumpChk" />
              Ir a ver ese menú al agregar
            </label>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="atmCancel">Cancelar</button>
        <button class="btn btn-primary" id="atmConfirm">+ Agregar al menú</button>
      `,
      onOpen: (body, footer) => {
        const menuSel = body.querySelector('#addToMenuSel');
        const mealSel = body.querySelector('#addToMealSel');

        function populateMeals() {
          const targetMenu = state.menus.find(m => m.id === menuSel.value) || state.menus[0];
          const meals = targetMenu ? targetMenu.meals : [];
          mealSel.innerHTML = meals
            .map(ml => `<option value="${ml.id}">${escHtml(ml.name)}${ml.time ? ' (' + escHtml(ml.time) + ')' : ''}</option>`)
            .join('');
          // Preselect meal matching dish category if present
          const catLower = (suggestedCategory || dishObj.category || '').toLowerCase();
          const matchedMeal = meals.find(ml => ml.name.toLowerCase() === catLower);
          if (matchedMeal) mealSel.value = matchedMeal.id;
        }

        populateMeals();
        menuSel.addEventListener('change', populateMeals);

        footer.querySelector('#atmCancel').addEventListener('click', closeModal);
        footer.querySelector('#atmConfirm').addEventListener('click', () => {
          const targetMenu = state.menus.find(m => m.id === menuSel.value);
          if (!targetMenu) return;
          const targetMeal = targetMenu.meals.find(ml => ml.id === mealSel.value);
          if (!targetMeal) {
            showToast('Ese menú no tiene tiempos de comida');
            return;
          }
          const servings = Number(body.querySelector('#addToServingsSel').value) || 1;
          const jump = body.querySelector('#addAndJumpChk').checked;

          const freshDish = cloneDishFresh(dishObj);
          freshDish.servings = servings;
          targetMeal.dishes.push(freshDish);

          saveState();
          renderDayTabs();
          closeModal();
          showToast(`"${dishObj.name}" agregado a ${targetMenu.shortTitle} → ${targetMeal.name}`);

          if (jump) {
            state.activeMenuId = targetMenu.id;
            saveState();
            setActiveView('menus');
            setTimeout(() => {
              const sec = document.getElementById('meal-' + targetMeal.id);
              if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
          }
        });
      }
    });
  }

  function renderDishesLibrary() {
    const grid = document.getElementById('recipeLibraryGrid');
    const allItems = getDishLibrary();
    const q = librarySearch.trim().toLowerCase();

    const filtered = allItems.filter(item => {
      if (libraryFilter === 'custom' && !item.isCustom) return false;
      if (libraryFilter === 'pdf' && item.isCustom) return false;
      if (!q) return true;
      if (item.dish.name.toLowerCase().includes(q)) return true;
      if ((item.mealName || '').toLowerCase().includes(q)) return true;
      return (item.dish.ingredients || []).some(i => i.name.toLowerCase().includes(q));
    });

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          ${
            libraryFilter === 'custom'
              ? 'Todavía no has creado platillos propios. Usa el formulario de arriba para crear tu primer platillo.'
              : 'No se encontraron platillos con ese filtro.'
          }
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered
      .map((item, idx) => {
        const dt = calcDish(item.dish);
        const ings = item.dish.ingredients || [];
        const previewIngs = ings.slice(0, 5);
        const extraCount = Math.max(0, ings.length - previewIngs.length);
        return `
          <article class="recipe-card" data-lib-idx="${idx}">
            <div class="recipe-card-head">
              <div class="recipe-card-title-wrap">
                <div class="dish-emoji">${escHtml(item.dish.icon || '🍽️')}</div>
                <div>
                  <h4 class="recipe-card-title">${escHtml(item.dish.name)}</h4>
                  <div class="recipe-card-badges">
                    ${item.isCustom ? '<span class="badge-custom">⭐ Mi platillo</span>' : '<span class="badge-cat">📄 PDF</span>'}
                    <span class="badge-cat">${escHtml(item.mealName)}</span>
                  </div>
                </div>
              </div>
              <div class="dish-kcal-badge">${fmt(dt.kcal)} <small>kcal</small></div>
            </div>

            <div class="dish-macro-mini">
              <span class="mp">P ${fmt(dt.p, 1)}g</span>
              <span class="mc">C ${fmt(dt.c, 1)}g</span>
              <span class="mg">G ${fmt(dt.g, 1)}g</span>
            </div>

            <ul class="recipe-card-ing-list">
              ${previewIngs
                .map(i => `<li><span>${escHtml(i.name)}</span><span>${isCupUnit(i.unit) ? escHtml(getUnitLabel(i.unit)) : `${i.amount} ${escHtml(getUnitLabel(i.unit))}`}</span></li>`)
                .join('')}
              ${extraCount > 0 ? `<li style="color:var(--text-light);font-style:italic;">+ ${extraCount} ingrediente(s) más...</li>` : ''}
            </ul>

            <div class="recipe-card-footer">
              <button type="button" class="btn btn-primary btn-sm" data-lib-act="add-to-menu" data-lib-idx="${idx}">➕ Agregar a un menú</button>
              <div class="recipe-card-actions">
                <button type="button" class="icon-btn-sm" data-lib-act="as-ing" data-lib-idx="${idx}" title="Convertir receta/lote a ingrediente del catálogo (por 100 ml/g)">⚖️</button>
                <button type="button" class="icon-btn-sm" data-lib-act="copy" data-lib-idx="${idx}" title="Copiar texto del platillo">📋</button>
                <button type="button" class="icon-btn-sm" data-lib-act="edit" data-lib-idx="${idx}" title="${item.isCustom ? 'Editar platillo' : 'Cargar como base para editar y guardar copia'}">✏️</button>
                <button type="button" class="icon-btn-sm" data-lib-act="dup" data-lib-idx="${idx}" title="Duplicar en Mis Platillos">📑</button>
                ${
                  item.isCustom
                    ? `<button type="button" class="icon-btn-sm danger" data-lib-act="del" data-lib-idx="${idx}" title="Eliminar de Mis Platillos">🗑️</button>`
                    : ''
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('button[data-lib-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = filtered[Number(btn.dataset.libIdx)];
        if (!item) return;
        const act = btn.dataset.libAct;

        if (act === 'add-to-menu') {
          openAddDishToMenuModal(item.dish, item.mealName);
        } else if (act === 'as-ing') {
          openSaveDishAsIngredientModal(item.dish);
        } else if (act === 'copy') {
          copyTextToClipboard(formatDishAsText(item.dish), `Platillo copiado: ${item.dish.name}`);
        } else if (act === 'edit') {
          builderDraft = {
            editingId: item.isCustom ? item.customId : null,
            name: item.isCustom ? item.dish.name : item.dish.name + ' (Mi versión)',
            icon: item.dish.icon || '🍽️',
            category: item.mealName || 'Comida',
            note: item.dish.note || '',
            ingredients: clone(item.dish.ingredients || []).map(i => ({ ...i, id: uid('ing') }))
          };
          renderDishBuilder();
          document.getElementById('dishBuilderCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
          showToast(item.isCustom ? `Editando "${item.dish.name}"` : 'Cargado en el creador como nueva versión');
        } else if (act === 'dup') {
          const copy = {
            id: uid('cdish'),
            name: item.dish.name + ' (Copia)',
            icon: item.dish.icon || '🍽️',
            category: item.mealName || 'Comida',
            note: item.dish.note || '',
            ingredients: clone(item.dish.ingredients || []).map(i => ({ ...i, id: uid('ing') })),
            createdAt: Date.now()
          };
          state.customDishes.unshift(copy);
          saveState();
          updateCustomDishesBadge();
          renderDishesLibrary();
          showToast(`Copiado a Mis Platillos: ${copy.name}`);
        } else if (act === 'del' && item.isCustom) {
          if (confirm(`¿Eliminar "${item.dish.name}" de Mis Platillos? (No borrará los que ya agregaste a tus menús).`)) {
            state.customDishes = state.customDishes.filter(d => d.id !== item.customId);
            if (builderDraft.editingId === item.customId) {
              builderDraft = createEmptyBuilderDraft();
              renderDishBuilder();
            }
            saveState();
            updateCustomDishesBadge();
            renderDishesLibrary();
            showToast('Platillo eliminado de Mis Platillos');
          }
        }
      });
    });
  }

  // Static bindings for Dish Studio
  document.getElementById('btnDishesStudio').addEventListener('click', () => {
    setActiveView(activeView === 'dishes' ? 'menus' : 'dishes');
  });
  document.getElementById('btnBackToMenus').addEventListener('click', () => setActiveView('menus'));

  document.getElementById('bDishName').addEventListener('input', e => {
    builderDraft.name = e.target.value;
  });
  document.getElementById('bDishCategory').addEventListener('change', e => {
    builderDraft.category = e.target.value;
  });
  document.getElementById('bDishNote').addEventListener('input', e => {
    builderDraft.note = e.target.value;
  });

  const builderForm = document.getElementById('builderAddIngForm');
  builderForm.elements.bIngName.addEventListener('input', () => {
    const match = findCatalogByName(builderForm.elements.bIngName.value);
    if (match && !isCupUnit(builderForm.elements.bIngUnit.value)) {
      builderForm.elements.bIngUnit.value = match.unit;
    }
  });
  builderForm.elements.bIngUnit.addEventListener('change', () => {
    const u = builderForm.elements.bIngUnit.value;
    const isCup = isCupUnit(u);
    const amtEl = builderForm.elements.bIngAmount;
    amtEl.classList.toggle('hidden', isCup);
    amtEl.required = !isCup;
    if (isCup) {
      amtEl.value = 1;
    } else if (u === 'pza' && (Number(amtEl.value) === 50 || Number(amtEl.value) === 100)) {
      amtEl.value = 1;
    } else if ((u === 'g' || u === 'ml') && Number(amtEl.value) === 1) {
      amtEl.value = 100;
    }
  });

  builderForm.addEventListener('submit', e => {
    e.preventDefault();
    const name = builderForm.elements.bIngName.value.trim();
    const amount = Math.max(0, Number(builderForm.elements.bIngAmount.value) || 0);
    const unit = builderForm.elements.bIngUnit.value;
    if (!name) return;

    const match = findCatalogByName(name);
    if (match) {
      builderDraft.ingredients.push({
        id: uid('ing'),
        catalogId: match.id,
        name: match.name,
        amount,
        unit,
        baseUnit: match.unit,
        cupGrams: match.cupGrams || (match.unit === 'ml' ? 240 : 150),
        measure: '',
        kcal100: match.kcal,
        p100: match.p,
        c100: match.c,
        g100: match.g
      });
      builderForm.elements.bIngName.value = '';
      renderDishBuilder();
    } else {
      const baseUnit = unit === 'pza' ? 'por pieza' : `por cada 100 ${unit}`;
      openModal({
        title: `Nuevo alimento: ${name}`,
        bodyHtml: `
          <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
            "${escHtml(name)}" no está en el catálogo. Ingresa sus calorías y macros <strong>${baseUnit}</strong> o búscalo en línea.
          </p>
          <div class="form-grid">
            <div class="form-field"><label>Calorías (${baseUnit})</label><input type="number" id="bnKcal" min="0" step="any" value="100" /></div>
            <div class="form-field"><label>Proteínas g (${baseUnit})</label><input type="number" id="bnP" min="0" step="any" value="0" /></div>
            <div class="form-field"><label>Carbohidratos g (${baseUnit})</label><input type="number" id="bnC" min="0" step="any" value="0" /></div>
            <div class="form-field"><label>Grasas g (${baseUnit})</label><input type="number" id="bnG" min="0" step="any" value="0" /></div>
          </div>
        `,
        footerHtml: `
          <button class="btn btn-soft" id="bnOnline" style="margin-right:auto;">🌐 Buscar en línea</button>
          <button class="btn btn-ghost" id="bnCancel">Cancelar</button>
          <button class="btn btn-primary" id="bnSave">Agregar</button>
        `,
        onOpen: (body, footer) => {
          footer.querySelector('#bnCancel').addEventListener('click', closeModal);
          footer.querySelector('#bnOnline').addEventListener('click', () => {
            openOnlineFoodSearchModal({
              title: `Buscar en línea: ${name}`,
              initialQuery: name,
              showQty: true,
              defaultQty: amount || 100,
              onSelect: (food, qty) => {
                const catItem = upsertCatalogItem({ name: food.displayName, unit: food.unit, kcal: food.kcal, p: food.p, c: food.c, g: food.g, category: food.sourceLabel });
                builderDraft.ingredients.push({
                  id: uid('ing'),
                  catalogId: catItem.id,
                  name: food.displayName,
                  amount: qty,
                  unit: food.unit,
                  measure: food.brand || '',
                  kcal100: food.kcal,
                  p100: food.p,
                  c100: food.c,
                  g100: food.g
                });
                saveState();
                builderForm.elements.bIngName.value = '';
                renderDishBuilder();
                closeModal();
              }
            });
          });
          footer.querySelector('#bnSave').addEventListener('click', () => {
            const kcal = Math.max(0, Number(body.querySelector('#bnKcal').value) || 0);
            const p = Math.max(0, Number(body.querySelector('#bnP').value) || 0);
            const c = Math.max(0, Number(body.querySelector('#bnC').value) || 0);
            const g = Math.max(0, Number(body.querySelector('#bnG').value) || 0);
            const catItem = upsertCatalogItem({ name, unit, kcal, p, c, g, category: 'Personalizados' });
            builderDraft.ingredients.push({
              id: uid('ing'),
              catalogId: catItem.id,
              name,
              amount,
              unit,
              measure: '',
              kcal100: kcal,
              p100: p,
              c100: c,
              g100: g
            });
            saveState();
            builderForm.elements.bIngName.value = '';
            renderDishBuilder();
            closeModal();
          });
        }
      });
    }
  });

  document.getElementById('btnBuilderOnlineIng').addEventListener('click', () => {
    const q = builderForm.elements.bIngName.value.trim();
    const qtyDef = Math.max(1, Number(builderForm.elements.bIngAmount.value) || 100);
    openOnlineFoodSearchModal({
      title: 'Buscar ingrediente en línea para tu platillo',
      initialQuery: q,
      showQty: true,
      defaultQty: qtyDef,
      onSelect: (food, qty) => {
        const catItem = upsertCatalogItem({
          name: food.displayName,
          unit: food.unit,
          kcal: food.kcal,
          p: food.p,
          c: food.c,
          g: food.g,
          category: food.sourceLabel
        });
        builderDraft.ingredients.push({
          id: uid('ing'),
          catalogId: catItem.id,
          name: food.displayName,
          amount: qty,
          unit: food.unit,
          measure: food.brand || '',
          kcal100: food.kcal,
          p100: food.p,
          c100: food.c,
          g100: food.g
        });
        saveState();
        builderForm.elements.bIngName.value = '';
        renderDishBuilder();
        closeModal();
        showToast(`Ingrediente agregado: ${food.displayName}`);
      }
    });
  });

  document.getElementById('btnBuilderClear').addEventListener('click', () => {
    builderDraft = createEmptyBuilderDraft();
    renderDishBuilder();
  });

  document.getElementById('btnBuilderCopyText').addEventListener('click', () => {
    const tempDish = {
      name: document.getElementById('bDishName').value.trim() || 'Platillo sin título',
      servings: 1,
      note: document.getElementById('bDishNote').value.trim(),
      ingredients: builderDraft.ingredients
    };
    copyTextToClipboard(formatDishAsText(tempDish), `Platillo copiado: ${tempDish.name}`);
  });

  function openSaveDishAsIngredientModal(dishObj) {
    const ings = dishObj.ingredients || [];
    if (!ings.length) {
      showToast('Agrega al menos un ingrediente primero');
      return;
    }
    const fullBatch = calcDish({ servings: 1, portionMode: 'servings', ingredients: ings });
    const estYield = Math.max(1, Math.round(calcDishTotalWeight(dishObj)));
    const defaultUnit = inferBatchUnit(dishObj);
    const defaultName = `${dishObj.name.trim()} (casero)`;

    openModal({
      title: '⚖️ Guardar receta/lote como ingrediente (por 100 ml/g)',
      bodyHtml: `
        <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
          Ideal para <strong>aderezos, salsas o lotes grandes</strong>: calculamos sus calorías por cada <strong>100 ml/g</strong> para que luego solo agregues los <strong>30 ml</strong> (o la porción que consumas) en cualquier ensalada o platillo.
        </p>

        <div class="form-grid">
          <div class="form-field full">
            <label for="biName">Nombre en tu catálogo de alimentos</label>
            <input type="text" id="biName" value="${escHtml(defaultName)}" />
          </div>
          <div class="form-field">
            <label for="biYield">Rendimiento total del lote</label>
            <input type="number" id="biYield" min="1" step="any" value="${estYield}" />
          </div>
          <div class="form-field">
            <label for="biUnit">Unidad de medida</label>
            <select id="biUnit">
              <option value="ml" ${defaultUnit === 'ml' ? 'selected' : ''}>ml (líquidos / aderezos)</option>
              <option value="g" ${defaultUnit === 'g' ? 'selected' : ''}>g (sólidos / guisados)</option>
            </select>
          </div>
        </div>

        <div class="calc-result-box" style="margin-top:14px;" id="biPreviewBox"></div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="biCancel">Cancelar</button>
        <button class="btn btn-primary" id="biSave">💾 Guardar en catálogo</button>
      `,
      onOpen: (body, footer) => {
        const nameIn = body.querySelector('#biName');
        const yieldIn = body.querySelector('#biYield');
        const unitSel = body.querySelector('#biUnit');
        const previewBox = body.querySelector('#biPreviewBox');

        function calcPer100() {
          const y = Math.max(1, Number(yieldIn.value) || estYield);
          const factor = 100 / y;
          return {
            y,
            unit: unitSel.value,
            kcal: Math.round(fullBatch.kcal * factor * 10) / 10,
            p: Math.round(fullBatch.p * factor * 10) / 10,
            c: Math.round(fullBatch.c * factor * 10) / 10,
            g: Math.round(fullBatch.g * factor * 10) / 10
          };
        }

        function drawPreview() {
          const v = calcPer100();
          const ex30 = Math.round((v.kcal * 30) / 100);
          previewBox.innerHTML = `
            <div>
              <div><strong>Lote completo (${v.y} ${v.unit}):</strong> ${fmt(fullBatch.kcal)} kcal</div>
              <div style="margin-top:3px;"><strong>Por cada 100 ${v.unit}:</strong> <span style="color:var(--primary-text);font-weight:800;">${fmt(v.kcal)} kcal</span> · P ${v.p}g · C ${v.c}g · G ${v.g}g</div>
              <div style="margin-top:3px;font-size:0.78rem;color:var(--text-muted);">Ejemplo si consumes <strong>30 ${v.unit}</strong>: <strong>${ex30} kcal</strong></div>
            </div>
          `;
        }

        yieldIn.addEventListener('input', drawPreview);
        unitSel.addEventListener('change', drawPreview);
        drawPreview();

        footer.querySelector('#biCancel').addEventListener('click', closeModal);
        footer.querySelector('#biSave').addEventListener('click', () => {
          const name = nameIn.value.trim();
          if (!name) {
            nameIn.focus();
            return;
          }
          const v = calcPer100();
          const item = upsertCatalogItem({
            name,
            unit: v.unit,
            kcal: v.kcal,
            p: v.p,
            c: v.c,
            g: v.g,
            category: 'Recetas / Aderezos'
          });
          item.cupGrams = v.unit === 'ml' ? 240 : 150;
          saveState();
          closeModal();
          showToast(`⚖️ Guardado en catálogo: ${name} (${fmt(v.kcal)} kcal/100${v.unit})`);
        });
      }
    });
  }

  document.getElementById('btnBuilderSaveAsIng').addEventListener('click', () => {
    openSaveDishAsIngredientModal({
      name: document.getElementById('bDishName').value.trim() || 'Aderezo / Receta',
      ingredients: builderDraft.ingredients
    });
  });

  // --------------------------------------------------------------------------
  // Copiar Texto de Platillos, Tiempos de Comida y Menús (para otras apps / IA)
  // --------------------------------------------------------------------------
  function copyTextToClipboard(text, successMsg = 'Texto copiado al portapapeles') {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch (e) {
        showToast('No se pudo copiar automáticamente');
      }
      ta.remove();
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg), fallback);
    } else {
      fallback();
    }
  }

  function formatDishAsText(dish, indent = '') {
    const dt = calcDish(dish);
    const mult = getDishMultiplier(dish);
    const servTxt =
      dish.portionMode === 'amount'
        ? ` (consumidos ${dish.consumedAmount ?? 30} ${dish.consumedUnit || 'ml'} de ${Math.round(getDishEffectiveYield(dish))} ${dish.consumedUnit || 'ml'})`
        : mult !== 1
        ? ` (${mult}×)`
        : '';
    const lines = [
      `${indent}${dish.name}${servTxt} — ${fmt(dt.kcal)} kcal (P: ${fmt(dt.p, 1)} g | C: ${fmt(dt.c, 1)} g | G: ${fmt(dt.g, 1)} g)`
    ];
    if (dish.note) {
      lines.push(`${indent}  Nota: ${dish.note}`);
    }
    (dish.ingredients || []).forEach(ing => {
      const it = calcIngredient(ing, mult);
      const qtyTotal = Number(((Number(ing.amount) || 0) * mult).toFixed(1));
      const unitLbl = getUnitLabel(ing.unit);
      const meas = ing.measure ? `, ${ing.measure}` : '';
      if (isCupUnit(ing.unit)) {
        const grams = Math.round(qtyTotal * CUP_UNIT_FACTORS[ing.unit] * getCupGrams(ing));
        const cupText = mult === 1 ? unitLbl : `${mult} × ${unitLbl}`;
        lines.push(`${indent}  - ${ing.name}: ${cupText} (~${grams} ${getIngredientBaseUnit(ing)})${meas} (${fmt(it.kcal)} kcal)`);
      } else if (ing.unit === 'pza' && getPieceGrams(ing) > 0) {
        const grams = Math.round(qtyTotal * getPieceGrams(ing));
        lines.push(`${indent}  - ${ing.name}: ${qtyTotal} ${unitLbl} (~${grams} g)${meas} (${fmt(it.kcal)} kcal)`);
      } else {
        lines.push(`${indent}  - ${ing.name}: ${qtyTotal} ${unitLbl}${meas} (${fmt(it.kcal)} kcal)`);
      }
    });
    return lines.join('\n');
  }

  function formatMealAsText(meal, menuTitle = '') {
    const mt = calcMeal(meal);
    const headerPrefix = menuTitle ? `${menuTitle} — ` : '';
    const timeTxt = meal.time ? ` (${meal.time})` : '';
    const lines = [
      `${headerPrefix}${meal.name}${timeTxt}: ${fmt(mt.kcal)} kcal (P: ${fmt(mt.p, 1)} g | C: ${fmt(mt.c, 1)} g | G: ${fmt(mt.g, 1)} g)`
    ];
    const activeDishes = meal.dishes.filter(d => d.enabled);
    if (!activeDishes.length) {
      lines.push('  (Sin platillos activos)');
    } else {
      activeDishes.forEach(d => {
        lines.push(formatDishAsText(d, '  • '));
      });
    }
    return lines.join('\n');
  }

  function formatMenuAsText(menu) {
    const totals = calcMenu(menu);
    const pKcal = totals.p * 4;
    const cKcal = totals.c * 4;
    const gKcal = totals.g * 9;
    const sum = pKcal + cKcal + gKcal || 1;
    const pPct = Math.round((pKcal / sum) * 100);
    const cPct = Math.round((cKcal / sum) * 100);
    const gPct = Math.max(0, 100 - pPct - cPct);

    const lines = [
      `=== ${menu.title.toUpperCase()} ===`,
      `Total diario: ${fmt(totals.kcal)} kcal (Meta: ${fmt(state.kcalGoal)} kcal)`,
      `Macros: Proteínas ${fmt(totals.p, 1)} g (${pPct}%) | Carbohidratos ${fmt(totals.c, 1)} g (${cPct}%) | Grasas ${fmt(totals.g, 1)} g (${gPct}%)`,
      ''
    ];
    menu.meals.forEach(meal => {
      lines.push(formatMealAsText(meal));
      lines.push('');
    });
    return lines.join('\n').trim();
  }

  function openCopyPromptModal() {
    const activeMenu = getActiveMenu();
    const presets = [
      { label: 'Solo el texto (sin pregunta)', text: '' },
      { label: 'Analizar y mejorar', text: 'Analiza este plan alimenticio y dime cómo puedo mejorarlo (calorías, proteína y saciedad):' },
      { label: 'Bajar ~250 kcal', text: '¿Qué sustituciones prácticas puedo hacer en este menú para reducir unas 250 kcal sin perder proteína?' },
      { label: 'Más proteína', text: '¿Cómo puedo aumentar la proteína de este menú con opciones fáciles de conseguir en México?' },
      { label: 'Alternativas equivalentes', text: 'Dame opciones equivalentes en calorías para sustituir algunos de estos platillos:' }
    ];

    openModal({
      title: 'Copiar menú / platillos para otras apps o consultar',
      wide: true,
      bodyHtml: `
        <div class="form-grid" style="margin-bottom:12px;">
          <div class="form-field">
            <label for="cpScope">¿Qué deseas copiar?</label>
            <select id="cpScope">
              <option value="active_menu">Menú actual (${escHtml(activeMenu.title)})</option>
              <option value="all_menus">Todos mis menús (${state.menus.length})</option>
              ${activeMenu.meals
                .map(ml => `<option value="meal:${ml.id}">Solo ${escHtml(ml.name)} (${escHtml(activeMenu.shortTitle)})</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="cpQuestion">Pregunta opcional arriba del texto</label>
            <input type="text" id="cpQuestion" placeholder="Escribe tu pregunta o deja vacío..." />
          </div>
        </div>

        <div class="copy-presets" id="cpPresets">
          ${presets
            .map((p, idx) => `<button type="button" class="source-pill ${idx === 0 ? 'active' : ''}" data-preset-idx="${idx}">${escHtml(p.label)}</button>`)
            .join('')}
        </div>

        <div class="form-field">
          <label for="cpPreview">Vista previa (editable antes de copiar)</label>
          <textarea id="cpPreview" class="copy-preview-box"></textarea>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="cpClose">Cerrar</button>
        <button class="btn btn-primary" id="cpCopyBtn">📋 Copiar texto al portapapeles</button>
      `,
      onOpen: (body, footer) => {
        const scopeSel = body.querySelector('#cpScope');
        const qInput = body.querySelector('#cpQuestion');
        const preview = body.querySelector('#cpPreview');

        function buildText() {
          const scope = scopeSel.value;
          let content = '';
          if (scope === 'active_menu') {
            content = formatMenuAsText(activeMenu);
          } else if (scope === 'all_menus') {
            content = state.menus.map(m => formatMenuAsText(m)).join('\n\n------------------------------\n\n');
          } else if (scope.startsWith('meal:')) {
            const mealId = scope.slice(5);
            const meal = activeMenu.meals.find(m => m.id === mealId);
            if (meal) content = formatMealAsText(meal, activeMenu.title);
          }
          const q = qInput.value.trim();
          preview.value = q ? `${q}\n\n${content}` : content;
        }

        body.querySelectorAll('#cpPresets button').forEach(btn => {
          btn.addEventListener('click', () => {
            const preset = presets[Number(btn.dataset.presetIdx)];
            qInput.value = preset.text;
            body.querySelectorAll('#cpPresets button').forEach(b => b.classList.toggle('active', b === btn));
            buildText();
          });
        });

        scopeSel.addEventListener('change', buildText);
        qInput.addEventListener('input', buildText);
        buildText();

        footer.querySelector('#cpClose').addEventListener('click', closeModal);
        footer.querySelector('#cpCopyBtn').addEventListener('click', () => {
          copyTextToClipboard(preview.value, 'Texto copiado — listo para pegar en cualquier app');
        });
      }
    });
  }

  document.getElementById('btnCopyMenuQuick').addEventListener('click', () => {
    const menu = getActiveMenu();
    copyTextToClipboard(formatMenuAsText(menu), `${menu.title} copiado al portapapeles`);
  });

  document.getElementById('btnCopyPromptModal').addEventListener('click', openCopyPromptModal);

  document.getElementById('btnBuilderSave').addEventListener('click', () => {
    saveBuilderDish();
  });

  document.getElementById('btnBuilderSaveAndAdd').addEventListener('click', () => {
    const saved = saveBuilderDish();
    if (saved) openAddDishToMenuModal(saved, saved.category);
  });

  document.getElementById('librarySearchInput').addEventListener('input', e => {
    librarySearch = e.target.value;
    renderDishesLibrary();
  });

  document.querySelectorAll('#libraryFilterPills .source-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      libraryFilter = pill.dataset.libFilter;
      document.querySelectorAll('#libraryFilterPills .source-pill').forEach(p =>
        p.classList.toggle('active', p === pill)
      );
      renderDishesLibrary();
    });
  });

  // --------------------------------------------------------------------------
  // Sincronización en la Nube (GitHub Gist privado)
  // --------------------------------------------------------------------------
  const CLOUD_KEY = 'mi_plan_nutricional_cloud_v1';
  const GIST_FILENAME = 'plan-nutricional-sync.json';
  const GIST_DESCRIPTION = 'Mi Plan Nutricional - Respaldo sincronizado (privado)';

  let cloudConfig = loadCloudConfig();
  let cloudPushTimer = null;
  let cloudState = cloudConfig.token && cloudConfig.gistId ? 'synced' : 'idle'; // idle | syncing | synced | error
  let cloudLastError = '';

  function loadCloudConfig() {
    try {
      const raw = localStorage.getItem(CLOUD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            token: String(parsed.token || ''),
            gistId: String(parsed.gistId || ''),
            username: String(parsed.username || ''),
            autoSync: parsed.autoSync !== false,
            lastSyncAt: Number(parsed.lastSyncAt) || 0,
            lastKnownRemoteAt: Number(parsed.lastKnownRemoteAt) || 0
          };
        }
      }
    } catch (e) {}
    return { token: '', gistId: '', username: '', autoSync: true, lastSyncAt: 0, lastKnownRemoteAt: 0 };
  }

  function saveCloudConfig() {
    try {
      localStorage.setItem(CLOUD_KEY, JSON.stringify(cloudConfig));
    } catch (e) {}
  }

  function updateCloudUiIndicator() {
    const dot = document.getElementById('cloudStatusDot');
    const dotMobile = document.getElementById('cloudStatusDotMobile');
    const lbl = document.getElementById('cloudBtnLabel');
    const btn = document.getElementById('btnCloudSync');
    if (!dot || !lbl || !btn) return;

    const setDotClass = cls => {
      dot.className = cls;
      if (dotMobile) dotMobile.className = cls;
    };

    setDotClass('cloud-dot');
    if (!cloudConfig.token || !cloudConfig.gistId) {
      lbl.textContent = 'Nube';
      btn.title = 'Conectar sincronización automática con GitHub Gist privado';
      return;
    }

    if (cloudState === 'syncing') {
      setDotClass('cloud-dot syncing');
      lbl.textContent = 'Sincronizando...';
      btn.title = 'Sincronizando con tu GitHub Gist privado...';
    } else if (cloudState === 'error') {
      setDotClass('cloud-dot error');
      lbl.textContent = 'Nube (!)';
      btn.title = `Error de sincronización: ${cloudLastError || 'sin conexión'}`;
    } else {
      setDotClass('cloud-dot synced');
      lbl.textContent = 'Nube';
      const when = cloudConfig.lastSyncAt
        ? new Date(cloudConfig.lastSyncAt).toLocaleString('es-MX')
        : 'conectado';
      btn.title = `Sincronizado con @${cloudConfig.username || 'GitHub'} (${when})`;
    }
  }

  async function githubApi(path, { method = 'GET', token, body } = {}) {
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`https://api.github.com${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
      if (res.status === 401) throw new Error('Token inválido o expirado (401)');
      if (res.status === 403) throw new Error('Permiso insuficiente: tu token debe incluir el permiso "gist" (403)');
      if (res.status === 404) throw new Error('No se encontró el Gist en tu cuenta (404)');
      throw new Error(`Error de GitHub (HTTP ${res.status})`);
    }
    return await res.json();
  }

  async function findExistingSyncGist(token) {
    const gists = await githubApi('/gists?per_page=100', { token });
    if (!Array.isArray(gists)) return null;
    return gists.find(g => g.files && g.files[GIST_FILENAME]) || null;
  }

  async function fetchRemoteGistState(token, gistId, revisionSha = '') {
    const path = revisionSha
      ? `/gists/${encodeURIComponent(gistId)}/${encodeURIComponent(revisionSha)}`
      : `/gists/${encodeURIComponent(gistId)}`;
    const gist = await githubApi(path, { token });
    const file = gist.files && gist.files[GIST_FILENAME];
    if (!file) throw new Error(`El Gist no contiene ${GIST_FILENAME}`);

    let rawContent = file.content;
    if (file.truncated && file.raw_url) {
      const rawRes = await fetch(file.raw_url);
      rawContent = await rawRes.text();
    }
    const parsed = JSON.parse(rawContent);
    const remoteState = parsed && parsed.state ? parsed.state : parsed;
    if (!remoteState || !Array.isArray(remoteState.menus) || remoteState.menus.length === 0) {
      throw new Error('El respaldo en la nube no tiene menús válidos');
    }
    return {
      updatedAt: Number(parsed.updatedAt || remoteState.updatedAt || Date.parse(gist.updated_at) || 0),
      state: remoteState
    };
  }

  async function pushStateToGist(token, gistId) {
    const now = state.updatedAt || Date.now();
    state.updatedAt = now;
    const payload = {
      app: 'mi-plan-nutricional',
      version: 1,
      updatedAt: now,
      state
    };
    const content = JSON.stringify(payload, null, 2);

    if (gistId) {
      const updated = await githubApi(`/gists/${encodeURIComponent(gistId)}`, {
        method: 'PATCH',
        token,
        body: {
          description: GIST_DESCRIPTION,
          files: {
            [GIST_FILENAME]: { content }
          }
        }
      });
      return updated.id;
    }

    const created = await githubApi('/gists', {
      method: 'POST',
      token,
      body: {
        description: GIST_DESCRIPTION,
        public: false,
        files: {
          [GIST_FILENAME]: { content }
        }
      }
    });
    return created.id;
  }

  function applyRemoteState(remoteState, remoteUpdatedAt) {
    if (!Array.isArray(remoteState.customDishes)) remoteState.customDishes = [];
    if (!remoteState.dailyLogs || typeof remoteState.dailyLogs !== 'object') remoteState.dailyLogs = {};
    if (!remoteState.macroGoals) remoteState.macroGoals = { pPct: 25, cPct: 45, gPct: 30 };
    if (!Array.isArray(remoteState.catalog) || remoteState.catalog.length === 0) {
      remoteState.catalog = clone(window.FOOD_CATALOG);
    }
    if (!remoteState.menus.some(m => m.id === remoteState.activeMenuId)) {
      remoteState.activeMenuId = remoteState.menus[0].id;
    }
    remoteState.updatedAt = remoteUpdatedAt || Date.now();
    state = remoteState;
    saveState({ skipCloud: true, skipTimestamp: true });
    renderAll();
  }

  function mergeStates(localSt, remoteSt) {
    const merged = clone(localSt);
    const localMenuIds = new Set((merged.menus || []).map(m => m.id));
    (remoteSt.menus || []).forEach(rm => {
      if (!localMenuIds.has(rm.id)) {
        merged.menus.push(clone(rm));
      }
    });

    const localDishIds = new Set((merged.customDishes || []).map(d => d.id));
    if (!Array.isArray(merged.customDishes)) merged.customDishes = [];
    (remoteSt.customDishes || []).forEach(rd => {
      if (!localDishIds.has(rd.id)) {
        merged.customDishes.push(clone(rd));
      }
    });

    const localFoodNames = new Set(
      (merged.catalog || []).map(f => String(f.name || '').trim().toLowerCase())
    );
    if (!Array.isArray(merged.catalog)) merged.catalog = clone(window.FOOD_CATALOG);
    (remoteSt.catalog || []).forEach(rf => {
      const k = String(rf.name || '').trim().toLowerCase();
      if (k && !localFoodNames.has(k)) {
        merged.catalog.push(clone(rf));
      }
    });

    if (!merged.dailyLogs || typeof merged.dailyLogs !== 'object') merged.dailyLogs = {};
    const remoteLogs = (remoteSt && remoteSt.dailyLogs && typeof remoteSt.dailyLogs === 'object') ? remoteSt.dailyLogs : {};
    Object.keys(remoteLogs).forEach(dateKey => {
      const localDay = merged.dailyLogs[dateKey];
      const remoteDay = remoteLogs[dateKey];
      if (!localDay || (Number(remoteDay.updatedAt) || 0) > (Number(localDay.updatedAt) || 0)) {
        merged.dailyLogs[dateKey] = clone(remoteDay);
      }
    });

    merged.updatedAt = Date.now();
    return merged;
  }

  function scheduleCloudPush() {
    if (!cloudConfig.token || !cloudConfig.gistId || !cloudConfig.autoSync) return;
    if (cloudPushTimer) clearTimeout(cloudPushTimer);
    cloudState = 'syncing';
    updateCloudUiIndicator();
    cloudPushTimer = setTimeout(async () => {
      cloudPushTimer = null;
      try {
        // Protección anti-sobrescritura: si otro dispositivo subió algo más reciente, combinar antes de subir
        try {
          const remote = await fetchRemoteGistState(cloudConfig.token, cloudConfig.gistId);
          if (
            remote.updatedAt > 0 &&
            cloudConfig.lastKnownRemoteAt > 0 &&
            remote.updatedAt > cloudConfig.lastKnownRemoteAt + 1000
          ) {
            const merged = mergeStates(state, remote.state);
            applyRemoteState(merged, merged.updatedAt);
          }
        } catch (checkErr) {
          // Continuar con push si el Gist es nuevo
        }
        await pushStateToGist(cloudConfig.token, cloudConfig.gistId);
        cloudConfig.lastSyncAt = Date.now();
        cloudConfig.lastKnownRemoteAt = state.updatedAt || cloudConfig.lastSyncAt;
        cloudState = 'synced';
        cloudLastError = '';
        saveCloudConfig();
        updateCloudUiIndicator();
      } catch (err) {
        cloudState = 'error';
        cloudLastError = err.message || 'Error al subir cambios';
        updateCloudUiIndicator();
      }
    }, 800);
  }

  async function syncCloudSmart({ silent = false } = {}) {
    if (!cloudConfig.token || !cloudConfig.gistId) return;
    if (cloudPushTimer) {
      clearTimeout(cloudPushTimer);
      cloudPushTimer = null;
    }
    cloudState = 'syncing';
    updateCloudUiIndicator();
    try {
      const remote = await fetchRemoteGistState(cloudConfig.token, cloudConfig.gistId);
      const localTs = Number(state.updatedAt) || 0;
      const remoteTs = Number(remote.updatedAt) || 0;

      if (remoteTs > localTs + 1000) {
        applyRemoteState(remote.state, remoteTs);
        cloudConfig.lastSyncAt = Date.now();
        cloudConfig.lastKnownRemoteAt = remoteTs;
        cloudState = 'synced';
        cloudLastError = '';
        saveCloudConfig();
        updateCloudUiIndicator();
        showToast('☁️ Menús y platillos actualizados desde la nube');
      } else if (localTs > remoteTs + 1000) {
        await pushStateToGist(cloudConfig.token, cloudConfig.gistId);
        cloudConfig.lastSyncAt = Date.now();
        cloudConfig.lastKnownRemoteAt = state.updatedAt || Date.now();
        cloudState = 'synced';
        cloudLastError = '';
        saveCloudConfig();
        updateCloudUiIndicator();
        if (!silent) showToast('☁️ Cambios locales subidos a la nube');
      } else {
        cloudConfig.lastSyncAt = Date.now();
        cloudConfig.lastKnownRemoteAt = remoteTs || localTs;
        cloudState = 'synced';
        cloudLastError = '';
        saveCloudConfig();
        updateCloudUiIndicator();
        if (!silent) showToast('☁️ Ya está todo sincronizado');
      }
    } catch (err) {
      cloudState = 'error';
      cloudLastError = err.message || 'Error de conexión';
      updateCloudUiIndicator();
      if (!silent) showToast(`Error de nube: ${cloudLastError}`);
    }
  }

  async function openGistHistoryModal() {
    if (!cloudConfig.token || !cloudConfig.gistId) return;
    const revWebUrl = `https://gist.github.com/${encodeURIComponent(cloudConfig.username || 'me')}/${encodeURIComponent(cloudConfig.gistId)}/revisions`;
    const allSecretUrl = `https://gist.github.com/${encodeURIComponent(cloudConfig.username || 'me')}/secret`;

    openModal({
      title: '🕰️ Historial y recuperación de respaldos en GitHub',
      wide: true,
      bodyHtml: `
        <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
          Buscando en todas las versiones anteriores y Gists privados de tu cuenta
          (<a class="ref-link" href="${escHtml(revWebUrl)}" target="_blank" rel="noopener noreferrer">Ver revisiones ↗</a> ·
          <a class="ref-link" href="${escHtml(allSecretUrl)}" target="_blank" rel="noopener noreferrer">Ver todos mis Gists privados ↗</a>).
        </p>
        <div id="gistFoundBanner" class="hidden" style="margin-bottom:12px;"></div>
        <div id="gistHistoryList" class="online-results">
          <div class="online-status"><span class="spinner"></span>Buscando versiones anteriores y otros Gists en tu cuenta...</div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-soft" id="ghBack" style="margin-right:auto;">← Volver a Nube</button>
        <button class="btn btn-ghost" id="ghClose">Cerrar</button>
      `,
      onOpen: async (body, footer) => {
        footer.querySelector('#ghClose').addEventListener('click', closeModal);
        footer.querySelector('#ghBack').addEventListener('click', openCloudSyncModal);
        const listEl = body.querySelector('#gistHistoryList');
        const bannerEl = body.querySelector('#gistFoundBanner');

        async function restoreSnapshot(snapState, sourceGistId) {
          const menuNames = (snapState.menus || []).map(m => m.shortTitle || m.title).join(', ');
          if (
            !confirm(
              `¿Recuperar esta versión con ${snapState.menus.length} menús (${menuNames}) y ${(snapState.customDishes || []).length} platillos creados, y sincronizarla en todos tus dispositivos?`
            )
          ) {
            return false;
          }
          const restored = clone(snapState);
          restored.updatedAt = Date.now();
          applyRemoteState(restored, restored.updatedAt);
          if (sourceGistId && sourceGistId !== cloudConfig.gistId) {
            cloudConfig.gistId = sourceGistId;
          }
          await pushStateToGist(cloudConfig.token, cloudConfig.gistId);
          cloudConfig.lastSyncAt = Date.now();
          cloudConfig.lastKnownRemoteAt = restored.updatedAt;
          cloudState = 'synced';
          saveCloudConfig();
          updateCloudUiIndicator();
          closeModal();
          showToast(`🕰️ Versión recuperada (${restored.menus.length} menús) y subida a la nube`);
          return true;
        }

        try {
          // 1. Buscar TODOS los Gists de la cuenta que contengan plan-nutricional-sync.json
          const allGists = await githubApi('/gists?per_page=100', { token: cloudConfig.token });
          const matchingGists = (Array.isArray(allGists) ? allGists : []).filter(
            g => g.files && g.files[GIST_FILENAME]
          );
          if (!matchingGists.some(g => g.id === cloudConfig.gistId)) {
            matchingGists.unshift({ id: cloudConfig.gistId });
          }

          // 2. Traer hasta 50 commits por cada Gist encontrado
          const entries = [];
          for (const g of matchingGists) {
            try {
              const commits = await githubApi(
                `/gists/${encodeURIComponent(g.id)}/commits?per_page=50`,
                { token: cloudConfig.token }
              );
              if (Array.isArray(commits)) {
                commits.forEach((c, i) => {
                  entries.push({
                    gistId: g.id,
                    isOtherGist: g.id !== cloudConfig.gistId,
                    sha: c.version,
                    committedAt: c.committed_at,
                    idxInGist: i
                  });
                });
              }
            } catch (e) {}
          }

          entries.sort((a, b) => Date.parse(b.committedAt || 0) - Date.parse(a.committedAt || 0));

          if (!entries.length) {
            listEl.innerHTML = `<div class="online-status">No se encontraron versiones anteriores en tu GitHub Gist.</div>`;
            return;
          }

          const snapshotsCache = new Map();

          listEl.innerHTML = entries
            .map((e, idx) => {
              const key = `${e.gistId}_${e.sha}`;
              const dt = e.committedAt ? new Date(e.committedAt).toLocaleString('es-MX') : 'Fecha desconocida';
              const shaShort = String(e.sha || '').slice(0, 7);
              return `
                <div class="online-card" data-rev-card="${escHtml(key)}">
                  <div class="online-card-info">
                    <div class="online-card-title">
                      <span>${idx === 0 && !e.isOtherGist ? 'Versión actual' : `Respaldo #${idx + 1}`}</span>
                      <span class="badge-cat">${escHtml(dt)}</span>
                      ${e.isOtherGist ? `<span class="badge-custom">Otro Gist (${escHtml(e.gistId.slice(0, 6))})</span>` : ''}
                      <span class="badge-cat"><code>${escHtml(shaShort)}</code></span>
                    </div>
                    <div class="online-card-brand" data-rev-preview="${escHtml(key)}">Analizando...</div>
                  </div>
                  <div class="online-card-actions">
                    <button type="button" class="btn btn-primary btn-xs" data-rev-restore="${escHtml(key)}">↺ Recuperar</button>
                  </div>
                </div>
              `;
            })
            .join('');

          const loadPreview = async e => {
            const key = `${e.gistId}_${e.sha}`;
            const prevEl = listEl.querySelector(`[data-rev-preview="${key}"]`);
            try {
              const snap = await fetchRemoteGistState(cloudConfig.token, e.gistId, e.sha);
              snapshotsCache.set(key, { snap, entry: e });
              const menuNames = (snap.state.menus || []).map(m => m.shortTitle || m.title).join(', ');
              const dishesCount = (snap.state.customDishes || []).length;
              const hasExtra = (snap.state.menus || []).length > 5 || dishesCount > 0;
              if (prevEl) {
                prevEl.innerHTML = `<strong style="color:${hasExtra ? 'var(--primary-text)' : 'var(--text)'};">${snap.state.menus.length} menús:</strong> ${escHtml(menuNames)} · <strong>${dishesCount}</strong> platillos creados`;
              }
              return { key, snap, entry: e, hasExtra };
            } catch (err) {
              if (prevEl) prevEl.textContent = `No se pudo leer (${err.message})`;
              return null;
            }
          };

          listEl.querySelectorAll('[data-rev-restore]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const key = btn.dataset.revRestore;
              const cached = snapshotsCache.get(key);
              btn.disabled = true;
              try {
                let snap = cached && cached.snap;
                let entry = cached && cached.entry;
                if (!snap) {
                  entry = entries.find(x => `${x.gistId}_${x.sha}` === key);
                  snap = await fetchRemoteGistState(cloudConfig.token, entry.gistId, entry.sha);
                }
                const ok = await restoreSnapshot(snap.state, entry.gistId);
                if (!ok) btn.disabled = false;
              } catch (err) {
                btn.disabled = false;
                showToast(`Error: ${err.message}`);
              }
            });
          });

          // Escanear automáticamente las versiones en lotes de 5 para encontrar menús extra / platillos
          let bestExtra = null;
          for (let i = 0; i < entries.length; i += 5) {
            const batch = entries.slice(i, i + 5);
            const results = await Promise.all(batch.map(loadPreview));
            if (!bestExtra) {
              bestExtra = results.find(r => r && r.hasExtra) || null;
              if (bestExtra) {
                const st = bestExtra.snap.state;
                const names = st.menus.map(m => m.shortTitle || m.title).join(', ');
                const dt = bestExtra.entry.committedAt
                  ? new Date(bestExtra.entry.committedAt).toLocaleString('es-MX')
                  : '';
                bannerEl.classList.remove('hidden');
                bannerEl.innerHTML = `
                  <div class="calc-result-box" style="margin-top:0;">
                    <div>
                      <strong>✅ ¡Respaldo encontrado! (${escHtml(dt)})</strong>
                      <div style="margin-top:2px;"><b>${st.menus.length} menús:</b> ${escHtml(names)} · <b>${(st.customDishes || []).length}</b> platillos</div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" id="btnQuickRecoverBest">↺ Recuperar este respaldo</button>
                  </div>
                `;
                bannerEl.querySelector('#btnQuickRecoverBest').addEventListener('click', async bEv => {
                  bEv.currentTarget.disabled = true;
                  try {
                    const ok = await restoreSnapshot(st, bestExtra.entry.gistId);
                    if (!ok) bEv.currentTarget.disabled = false;
                  } catch (err) {
                    bEv.currentTarget.disabled = false;
                    showToast(`Error: ${err.message}`);
                  }
                });
              }
            }
          }

          if (!bestExtra) {
            bannerEl.classList.remove('hidden');
            bannerEl.innerHTML = `
              <div class="ref-box">
                <span>ℹ️ Ninguna de las ${entries.length} versiones encontradas en tu cuenta de GitHub tiene más de 5 menús. Si creaste el menú en otro navegador (ej. Safari vs Chrome o en <code>localhost</code>), entra a ese navegador y dale <b>☁️ Nube → ⬆️ Subir esta PC</b>.</span>
              </div>
            `;
          }
        } catch (err) {
          listEl.innerHTML = `<div class="online-status">No se pudo cargar el historial (${escHtml(err.message)}).</div>`;
        }
      }
    });
  }

  function openCloudSyncModal() {
    const isConnected = Boolean(cloudConfig.token && cloudConfig.gistId);
    const createTokenUrl =
      'https://github.com/settings/tokens/new?scopes=gist&description=Plan%20Nutricional%20Sync';
    const gistUrl = cloudConfig.gistId
      ? `https://gist.github.com/${encodeURIComponent(cloudConfig.username || 'me')}/${encodeURIComponent(cloudConfig.gistId)}`
      : '';
    const lastSyncText = cloudConfig.lastSyncAt
      ? new Date(cloudConfig.lastSyncAt).toLocaleString('es-MX')
      : 'Sin sincronizar aún';

    openModal({
      title: '☁️ Sincronización en la nube (GitHub Gist privado)',
      wide: true,
      bodyHtml: isConnected
        ? `
          <div class="cloud-status-card">
            <div>
              <strong style="display:block;font-size:0.95rem;">✅ Conectado con @${escHtml(cloudConfig.username || 'GitHub')}</strong>
              <small style="color:var(--text-muted);">
                Última sincronización: <strong>${escHtml(lastSyncText)}</strong> ·
                <a class="ref-link" href="${escHtml(gistUrl)}" target="_blank" rel="noopener noreferrer">Ver Gist privado ↗</a>
              </small>
              ${cloudLastError ? `<div style="color:var(--danger);font-size:0.78rem;margin-top:4px;">⚠️ ${escHtml(cloudLastError)}</div>` : ''}
            </div>
            <label style="display:flex;align-items:center;gap:7px;font-size:0.83rem;font-weight:700;cursor:pointer;">
              <input type="checkbox" id="clAutoSyncChk" ${cloudConfig.autoSync ? 'checked' : ''} />
              Auto-sincronizar
            </label>
          </div>

          <p style="margin-top:0;font-size:0.84rem;color:var(--text-muted);">
            Todos tus cambios (menús, <strong>Mis Platillos</strong>, catálogo de alimentos y metas) se guardan en tu <strong>Gist privado</strong> (nadie más puede verlo). En otra PC o en tu celular solo abre este enlace, entra a <strong>☁️ Nube</strong> y pega el mismo token.
          </p>

          <div class="cloud-actions-row">
            <button type="button" class="btn btn-primary" id="clSyncSmart">🔄 Sincronizar ahora</button>
            <button type="button" class="btn btn-soft" id="clMergeBoth" title="Conserva todos los menús y platillos de esta PC más los de la nube">🔀 Combinar ambos</button>
            <button type="button" class="btn btn-soft" id="clHistory" title="Ver y recuperar versiones anteriores guardadas en tu GitHub Gist">🕰️ Historial / Recuperar</button>
            <button type="button" class="btn btn-ghost" id="clForcePush">⬆️ Subir esta PC</button>
            <button type="button" class="btn btn-ghost" id="clForcePull">⬇️ Descargar de la nube</button>
          </div>

          <div class="ref-box" style="margin-top:16px;justify-content:space-between;">
            <span>ID del Gist: <code>${escHtml(cloudConfig.gistId)}</code></span>
            <button type="button" class="btn btn-outline-danger btn-xs" id="clDisconnect">🔌 Desconectar este dispositivo</button>
          </div>
        `
        : `
          <p style="margin-top:0;font-size:0.85rem;color:var(--text-muted);">
            Guarda automáticamente tus menús, platillos creados, catálogo y metas en un <strong>Gist privado</strong> de tu propia cuenta de GitHub para verlos iguales en cualquier PC o celular.
          </p>

          <ol class="cloud-steps">
            <li>
              Haz clic aquí para crear tu token (ya viene marcado solo el permiso <strong>gist</strong>):
              <a class="ref-link" href="${createTokenUrl}" target="_blank" rel="noopener noreferrer">🔑 Crear token de GitHub ↗</a>
            </li>
            <li>En GitHub baja al final, haz clic en <strong>Generate token</strong> y copia el código (empieza con <code>ghp_...</code>).</li>
            <li>Pégalo abajo y haz clic en <strong>Conectar y sincronizar</strong>. <em>(En otra PC o celular solo pega el mismo token y encontrará tu respaldo automáticamente.)</em></li>
          </ol>

          <div class="form-grid">
            <div class="form-field full">
              <label for="clTokenInput">Personal Access Token de GitHub (solo permiso <code>gist</code>)</label>
              <input type="password" id="clTokenInput" placeholder="ghp_xxxxxxxxxxxxxxxxxxxx" autocomplete="off" />
            </div>
          </div>

          <div id="clConnectMsg" style="margin-top:10px;font-size:0.82rem;color:var(--text-muted);"></div>
        `,
      footerHtml: isConnected
        ? `<button class="btn btn-ghost" id="clClose">Cerrar</button>`
        : `
          <button class="btn btn-ghost" id="clClose">Cancelar</button>
          <button class="btn btn-primary" id="clConnectBtn">🔗 Conectar y sincronizar</button>
        `,
      onOpen: (body, footer) => {
        footer.querySelector('#clClose').addEventListener('click', closeModal);

        if (isConnected) {
          body.querySelector('#clAutoSyncChk').addEventListener('change', e => {
            cloudConfig.autoSync = e.target.checked;
            saveCloudConfig();
            showToast(cloudConfig.autoSync ? 'Auto-sincronización activada' : 'Auto-sincronización pausada');
          });

          body.querySelector('#clSyncSmart').addEventListener('click', async () => {
            await syncCloudSmart({ silent: false });
            openCloudSyncModal();
          });

          body.querySelector('#clHistory').addEventListener('click', openGistHistoryModal);

          body.querySelector('#clMergeBoth').addEventListener('click', async () => {
            if (cloudPushTimer) {
              clearTimeout(cloudPushTimer);
              cloudPushTimer = null;
            }
            cloudState = 'syncing';
            updateCloudUiIndicator();
            try {
              const remote = await fetchRemoteGistState(cloudConfig.token, cloudConfig.gistId);
              const merged = mergeStates(state, remote.state);
              applyRemoteState(merged, merged.updatedAt);
              await pushStateToGist(cloudConfig.token, cloudConfig.gistId);
              cloudConfig.lastSyncAt = Date.now();
              cloudState = 'synced';
              cloudLastError = '';
              saveCloudConfig();
              updateCloudUiIndicator();
              showToast('🔀 Menús y platillos combinados y subidos a la nube');
              openCloudSyncModal();
            } catch (err) {
              cloudState = 'error';
              cloudLastError = err.message;
              updateCloudUiIndicator();
              showToast(`Error: ${err.message}`);
            }
          });

          body.querySelector('#clForcePush').addEventListener('click', async () => {
            if (!confirm('¿Sobrescribir el respaldo de la nube con los datos actuales de este navegador?')) return;
            if (cloudPushTimer) {
              clearTimeout(cloudPushTimer);
              cloudPushTimer = null;
            }
            cloudState = 'syncing';
            updateCloudUiIndicator();
            try {
              state.updatedAt = Date.now();
              saveState({ skipCloud: true, skipTimestamp: true });
              await pushStateToGist(cloudConfig.token, cloudConfig.gistId);
              cloudConfig.lastSyncAt = Date.now();
              cloudState = 'synced';
              cloudLastError = '';
              saveCloudConfig();
              updateCloudUiIndicator();
              showToast('⬆️ Datos subidos a tu GitHub Gist privado');
              openCloudSyncModal();
            } catch (err) {
              cloudState = 'error';
              cloudLastError = err.message;
              updateCloudUiIndicator();
              showToast(`Error: ${err.message}`);
            }
          });

          body.querySelector('#clForcePull').addEventListener('click', async () => {
            if (!confirm('¿Reemplazar los datos de este navegador con los que están guardados en la nube?')) return;
            if (cloudPushTimer) {
              clearTimeout(cloudPushTimer);
              cloudPushTimer = null;
            }
            cloudState = 'syncing';
            updateCloudUiIndicator();
            try {
              const remote = await fetchRemoteGistState(cloudConfig.token, cloudConfig.gistId);
              applyRemoteState(remote.state, remote.updatedAt);
              cloudConfig.lastSyncAt = Date.now();
              cloudState = 'synced';
              cloudLastError = '';
              saveCloudConfig();
              updateCloudUiIndicator();
              showToast('⬇️ Datos descargados desde la nube');
              closeModal();
            } catch (err) {
              cloudState = 'error';
              cloudLastError = err.message;
              updateCloudUiIndicator();
              showToast(`Error: ${err.message}`);
            }
          });

          body.querySelector('#clDisconnect').addEventListener('click', () => {
            if (!confirm('¿Desconectar la nube en este dispositivo? (Tu Gist privado en GitHub NO se borrará).')) return;
            cloudConfig = { token: '', gistId: '', username: '', autoSync: true, lastSyncAt: 0 };
            cloudState = 'idle';
            cloudLastError = '';
            saveCloudConfig();
            updateCloudUiIndicator();
            closeModal();
            showToast('Dispositivo desconectado de la nube');
          });
        } else {
          const tokenIn = body.querySelector('#clTokenInput');
          const msgEl = body.querySelector('#clConnectMsg');
          const connectBtn = footer.querySelector('#clConnectBtn');

          connectBtn.addEventListener('click', async () => {
            const token = tokenIn.value.trim();
            if (!token) {
              tokenIn.focus();
              return;
            }
            connectBtn.disabled = true;
            msgEl.innerHTML = '<span class="spinner"></span>Verificando token y buscando tu respaldo privado en GitHub...';

            try {
              const user = await githubApi('/user', { token });
              const username = user.login || '';
              const existing = await findExistingSyncGist(token);

              let gistId = '';
              let statusMsg = '';

              if (existing) {
                gistId = existing.id;
                const remote = await fetchRemoteGistState(token, gistId);
                const localNames = (state.menus || []).map(m => m.shortTitle || m.title).join(', ');
                const remoteNames = (remote.state.menus || []).map(m => m.shortTitle || m.title).join(', ');
                const localCustomCount = (state.customDishes || []).length;
                const remoteCustomCount = (remote.state.customDishes || []).length;

                // Mostrar selector seguro para no sobrescribir nunca menús nuevos por accidente
                openModal({
                  title: `☁️ Respaldo encontrado en @${username}`,
                  wide: true,
                  bodyHtml: `
                    <p style="margin-top:0;font-size:0.85rem;color:var(--text-muted);">
                      Ya existe un respaldo privado en tu cuenta de GitHub. Elige cómo quieres sincronizar sin perder datos:
                    </p>
                    <div class="form-grid" style="margin-bottom:14px;">
                      <div class="goals-section" style="margin-bottom:0;">
                        <strong style="display:block;margin-bottom:5px;">💻 En este navegador</strong>
                        <div style="font-size:0.82rem;color:var(--text-muted);">
                          <div><b>${state.menus.length} menús:</b> ${escHtml(localNames)}</div>
                          <div><b>${localCustomCount}</b> platillos en Mis Platillos</div>
                        </div>
                      </div>
                      <div class="goals-section" style="margin-bottom:0;">
                        <strong style="display:block;margin-bottom:5px;">☁️ En tu GitHub Gist</strong>
                        <div style="font-size:0.82rem;color:var(--text-muted);">
                          <div><b>${remote.state.menus.length} menús:</b> ${escHtml(remoteNames)}</div>
                          <div><b>${remoteCustomCount}</b> platillos en Mis Platillos</div>
                        </div>
                      </div>
                    </div>
                  `,
                  footerHtml: `
                    <button class="btn btn-ghost" id="chPull">⬇️ Usar solo la nube</button>
                    <button class="btn btn-soft" id="chPush">⬆️ Subir solo esta PC</button>
                    <button class="btn btn-primary" id="chMerge">🔀 Combinar ambos (Recomendado)</button>
                  `,
                  onOpen: (_, ftr) => {
                    const finalize = async mode => {
                      try {
                        if (mode === 'pull') {
                          applyRemoteState(remote.state, remote.updatedAt);
                          statusMsg = `⬇️ Conectado (@${username}) — datos descargados de la nube`;
                        } else if (mode === 'push') {
                          state.updatedAt = Date.now();
                          saveState({ skipCloud: true, skipTimestamp: true });
                          await pushStateToGist(token, gistId);
                          statusMsg = `⬆️ Conectado (@${username}) — datos de esta PC subidos`;
                        } else {
                          const merged = mergeStates(state, remote.state);
                          applyRemoteState(merged, merged.updatedAt);
                          await pushStateToGist(token, gistId);
                          statusMsg = `🔀 Conectado (@${username}) — menús combinados y sincronizados`;
                        }
                        cloudConfig = { token, gistId, username, autoSync: true, lastSyncAt: Date.now() };
                        cloudState = 'synced';
                        cloudLastError = '';
                        saveCloudConfig();
                        updateCloudUiIndicator();
                        closeModal();
                        showToast(statusMsg);
                      } catch (e) {
                        showToast(`Error: ${e.message}`);
                      }
                    };
                    ftr.querySelector('#chPull').addEventListener('click', () => finalize('pull'));
                    ftr.querySelector('#chPush').addEventListener('click', () => finalize('push'));
                    ftr.querySelector('#chMerge').addEventListener('click', () => finalize('merge'));
                  }
                });
                return;
              } else {
                gistId = await pushStateToGist(token, '');
                statusMsg = `☁️ Respaldo privado creado en @${username}`;
              }

              cloudConfig = {
                token,
                gistId,
                username,
                autoSync: true,
                lastSyncAt: Date.now()
              };
              cloudState = 'synced';
              cloudLastError = '';
              saveCloudConfig();
              updateCloudUiIndicator();
              closeModal();
              showToast(statusMsg);
            } catch (err) {
              connectBtn.disabled = false;
              msgEl.innerHTML = `<span style="color:var(--danger);font-weight:700;">❌ ${escHtml(err.message || 'No se pudo conectar')}</span>`;
            }
          });
        }
      }
    });
  }

  document.getElementById('btnCloudSync').addEventListener('click', openCloudSyncModal);

  // Mobile Menu Dropdown & Collapsible Options Drawer
  const btnMobileToggle = document.getElementById('btnMobileMenuToggle');
  const topbarActionsEl = document.getElementById('topbarActions');
  const mobileMenuIcon = document.getElementById('mobileMenuIcon');

  function closeMobileDrawer() {
    if (!topbarActionsEl || !btnMobileToggle) return;
    topbarActionsEl.classList.remove('mobile-open');
    btnMobileToggle.classList.remove('open');
    btnMobileToggle.setAttribute('aria-expanded', 'false');
    if (mobileMenuIcon) mobileMenuIcon.textContent = '☰';
  }

  if (btnMobileToggle && topbarActionsEl) {
    btnMobileToggle.addEventListener('click', () => {
      const isOpen = topbarActionsEl.classList.toggle('mobile-open');
      btnMobileToggle.classList.toggle('open', isOpen);
      btnMobileToggle.setAttribute('aria-expanded', String(isOpen));
      if (mobileMenuIcon) mobileMenuIcon.textContent = isOpen ? '✕' : '☰';
    });

    // Cerrar el menú desplegable automáticamente al elegir cualquier opción en móvil
    topbarActionsEl.querySelectorAll('button.btn').forEach(b => {
      b.addEventListener('click', closeMobileDrawer);
    });
  }

  const mobileMenuSelect = document.getElementById('mobileMenuSelect');
  if (mobileMenuSelect) {
    mobileMenuSelect.addEventListener('change', () => {
      state.activeMenuId = mobileMenuSelect.value;
      saveState({ skipCloud: true, skipTimestamp: true });
      setActiveView('menus');
    });
  }

  const btnMobileAddMenu = document.getElementById('btnMobileAddMenu');
  if (btnMobileAddMenu) {
    btnMobileAddMenu.addEventListener('click', openNewMenuModal);
  }

  // --------------------------------------------------------------------------
  // Apartado: Seguimiento Diario de Calorías (Diario)
  // --------------------------------------------------------------------------
  const TRACKER_MEAL_ORDER = ['Al Despertar', 'Desayuno', 'Comida', 'Merienda', 'Cena', 'Snack / Extra'];

  function getLocalDateKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseLocalDateKey(key) {
    const parts = String(key || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function shiftDateKey(key, deltaDays) {
    const d = parseLocalDateKey(key);
    d.setDate(d.getDate() + deltaDays);
    return getLocalDateKey(d);
  }

  function formatPrettyDate(key) {
    const todayKey = getLocalDateKey();
    const yesterdayKey = shiftDateKey(todayKey, -1);
    const tomorrowKey = shiftDateKey(todayKey, 1);
    const d = parseLocalDateKey(key);
    const shortStr = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
    if (key === todayKey) return `Hoy · ${shortStr}`;
    if (key === yesterdayKey) return `Ayer · ${shortStr}`;
    if (key === tomorrowKey) return `Mañana · ${shortStr}`;
    return shortStr;
  }

  let trackerDateKey = getLocalDateKey();
  let trackerChartRange = 7;

  function getDayLogReadonly(dateKey) {
    const existing = state.dailyLogs && state.dailyLogs[dateKey];
    if (existing) return existing;
    return {
      date: dateKey,
      goal: null,
      waterGlasses: 0,
      weightKg: '',
      note: '',
      items: [],
      updatedAt: 0
    };
  }

  function ensureDayLog(dateKey) {
    if (!state.dailyLogs || typeof state.dailyLogs !== 'object') state.dailyLogs = {};
    if (!state.dailyLogs[dateKey]) {
      state.dailyLogs[dateKey] = {
        date: dateKey,
        goal: null,
        waterGlasses: 0,
        weightKg: '',
        note: '',
        items: [],
        updatedAt: Date.now()
      };
    }
    return state.dailyLogs[dateKey];
  }

  function calcTrackerItem(item) {
    const mult = Number(item.servings) || 1;
    return {
      kcal: (Number(item.baseKcal) || 0) * mult,
      p: (Number(item.baseP) || 0) * mult,
      c: (Number(item.baseC) || 0) * mult,
      g: (Number(item.baseG) || 0) * mult
    };
  }

  function calcDayLogTotals(log) {
    return (log.items || []).reduce(
      (acc, item) => {
        if (!item.eaten) return acc;
        const v = calcTrackerItem(item);
        acc.kcal += v.kcal;
        acc.p += v.p;
        acc.c += v.c;
        acc.g += v.g;
        acc.eatenCount += 1;
        return acc;
      },
      { kcal: 0, p: 0, c: 0, g: 0, eatenCount: 0 }
    );
  }

  function getTrackerDayGoal(log) {
    const custom = Number(log && log.goal);
    if (Number.isFinite(custom) && custom > 0) return custom;
    return Math.max(1, Number(state.kcalGoal) || 2300);
  }

  function loadMenuIntoDayLog(menu, dateKey, { replace = false, markEaten = true } = {}) {
    const log = ensureDayLog(dateKey);
    if (replace) log.items = [];
    const newItems = [];
    (menu.meals || []).forEach(meal => {
      (meal.dishes || []).forEach(dish => {
        if (!dish.enabled) return;
        const dt = calcDish(dish);
        const detailPart =
          dish.portionMode === 'amount'
            ? `${dish.consumedAmount ?? 30} ${dish.consumedUnit || 'ml'}`
            : `${(dish.ingredients || []).length} ing.`;
        newItems.push({
          id: uid('tlog'),
          mealName: meal.name || 'Comida',
          name: dish.name,
          icon: dish.icon || '🍽️',
          eaten: markEaten,
          servings: 1,
          baseKcal: Math.round(dt.kcal * 10) / 10,
          baseP: Math.round(dt.p * 10) / 10,
          baseC: Math.round(dt.c * 10) / 10,
          baseG: Math.round(dt.g * 10) / 10,
          detail: `${menu.shortTitle || menu.title} · ${detailPart}`
        });
      });
    });
    log.items.push(...newItems);
    if (Number(menu.customGoal) > 0 && !log.goal) {
      log.goal = Number(menu.customGoal);
    }
    log.updatedAt = Date.now();
    saveState();
    return newItems.length;
  }

  function renderTrackerSummary() {
    const log = getDayLogReadonly(trackerDateKey);
    const totals = calcDayLogTotals(log);
    const goal = getTrackerDayGoal(log);
    const targets = getMacroTargetsGrams(goal);

    document.getElementById('trackerDatePretty').textContent = formatPrettyDate(trackerDateKey);
    const dateIn = document.getElementById('trackerDateInput');
    if (dateIn.value !== trackerDateKey) dateIn.value = trackerDateKey;

    const totalItems = (log.items || []).length;
    document.getElementById('trackerSummaryTitle').textContent =
      trackerDateKey === getLocalDateKey() ? 'Consumo de hoy' : `Consumo del ${formatPrettyDate(trackerDateKey)}`;
    document.getElementById('trackerEatenCount').textContent = totalItems
      ? `${totals.eatenCount} de ${totalItems} platillos/alimentos marcados como comidos`
      : 'Sin registros todavía — carga un menú o agrega alimentos arriba';

    const goalIn = document.getElementById('trackerDayGoalInput');
    if (document.activeElement !== goalIn) goalIn.value = goal;

    document.getElementById('trackerTotalKcal').textContent = fmt(totals.kcal);
    const ratio = totals.kcal / goal;
    const clamped = Math.min(ratio, 1);
    const ringFg = document.getElementById('trackerRingFg');
    ringFg.setAttribute('stroke-dashoffset', (RING_CIRCUMFERENCE * (1 - clamped)).toFixed(2));
    ringFg.classList.toggle('over-goal', totals.kcal > goal * 1.03);

    const diff = Math.round(goal - totals.kcal);
    const diffEl = document.getElementById('trackerGoalDiff');
    if (diff >= 0) {
      diffEl.textContent = `Faltan ${diff.toLocaleString('es-MX')} kcal (${Math.round(ratio * 100)}%)`;
      diffEl.classList.remove('over');
    } else {
      diffEl.textContent = `+${Math.abs(diff).toLocaleString('es-MX')} kcal sobre meta (${Math.round(ratio * 100)}%)`;
      diffEl.classList.add('over');
    }

    const pKcal = totals.p * 4;
    const cKcal = totals.c * 4;
    const gKcal = totals.g * 9;
    const mSum = pKcal + cKcal + gKcal;
    const pPct = mSum > 0 ? Math.round((pKcal / mSum) * 100) : 0;
    const cPct = mSum > 0 ? Math.round((cKcal / mSum) * 100) : 0;
    const gPct = mSum > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

    document.getElementById('trMacroPGrams').textContent = `${fmt(totals.p, 1)} g`;
    document.getElementById('trMacroPPct').textContent = `${pPct}%`;
    document.getElementById('trMacroPTarget').textContent = `Meta ${fmt(targets.p)} g`;
    document.getElementById('trMacroPBar').style.width = `${Math.min(100, targets.p > 0 ? (totals.p / targets.p) * 100 : 0).toFixed(1)}%`;

    document.getElementById('trMacroCGrams').textContent = `${fmt(totals.c, 1)} g`;
    document.getElementById('trMacroCPct').textContent = `${cPct}%`;
    document.getElementById('trMacroCTarget').textContent = `Meta ${fmt(targets.c)} g`;
    document.getElementById('trMacroCBar').style.width = `${Math.min(100, targets.c > 0 ? (totals.c / targets.c) * 100 : 0).toFixed(1)}%`;

    document.getElementById('trMacroGGrams').textContent = `${fmt(totals.g, 1)} g`;
    document.getElementById('trMacroGPct').textContent = `${gPct}%`;
    document.getElementById('trMacroGTarget').textContent = `Meta ${fmt(targets.g)} g`;
    document.getElementById('trMacroGBar').style.width = `${Math.min(100, targets.g > 0 ? (totals.g / targets.g) * 100 : 0).toFixed(1)}%`;

    document.getElementById('trBarP').style.width = `${pPct}%`;
    document.getElementById('trBarC').style.width = `${cPct}%`;
    document.getElementById('trBarG').style.width = `${gPct}%`;

    // Agua, peso, nota
    const glasses = Math.max(0, Number(log.waterGlasses) || 0);
    document.getElementById('trackerWaterVal').textContent = glasses;
    document.getElementById('trackerWaterLiters').textContent = `${((glasses * 250) / 1000).toFixed(2)} L (vasos de 250 ml)`;

    const wIn = document.getElementById('trackerWeightInput');
    if (document.activeElement !== wIn) wIn.value = log.weightKg ?? '';
    const nIn = document.getElementById('trackerNoteInput');
    if (document.activeElement !== nIn) nIn.value = log.note || '';
  }

  function renderTrackerLogList() {
    const container = document.getElementById('trackerLogContainer');
    const log = getDayLogReadonly(trackerDateKey);
    const items = log.items || [];

    if (!items.length) {
      container.innerHTML = `
        <div class="empty-state">
          <p style="margin:0 0 12px;">Aún no registras comidas para <strong>${escHtml(formatPrettyDate(trackerDateKey))}</strong>.</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="btnEmptyLoadMenu">📋 Cargar un menú completo</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnEmptyAddDish">🍽️ Agregar un platillo</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btnEmptyAddQuick">⚡ Registrar alimento / kcal</button>
          </div>
        </div>
      `;
      container.querySelector('#btnEmptyLoadMenu').addEventListener('click', openTrackerLoadMenuModal);
      container.querySelector('#btnEmptyAddDish').addEventListener('click', openTrackerAddDishModal);
      container.querySelector('#btnEmptyAddQuick').addEventListener('click', openTrackerQuickFoodModal);
      return;
    }

    // Agrupar por horario respetando el orden estándar
    const groups = new Map();
    items.forEach(item => {
      const mName = item.mealName || 'Snack / Extra';
      if (!groups.has(mName)) groups.set(mName, []);
      groups.get(mName).push(item);
    });

    const orderedNames = Array.from(groups.keys()).sort((a, b) => {
      const ia = TRACKER_MEAL_ORDER.indexOf(a);
      const ib = TRACKER_MEAL_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    const servChoices = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6];

    container.innerHTML = orderedNames
      .map(mealName => {
        const mealItems = groups.get(mealName);
        const mealSum = mealItems.reduce(
          (acc, it) => {
            if (!it.eaten) return acc;
            const v = calcTrackerItem(it);
            acc.kcal += v.kcal;
            acc.p += v.p;
            acc.c += v.c;
            acc.g += v.g;
            return acc;
          },
          { kcal: 0, p: 0, c: 0, g: 0 }
        );

        const rowsHtml = mealItems
          .map(item => {
            const v = calcTrackerItem(item);
            return `
              <div class="tracker-entry-row ${item.eaten ? '' : 'uneaten'}" data-tr-item="${item.id}">
                <div class="tracker-entry-left">
                  <input type="checkbox" class="dish-check" ${item.eaten ? 'checked' : ''} data-tr-act="toggle" data-tr-id="${item.id}" title="Marcar como comido" />
                  <div class="dish-emoji" style="width:32px;height:32px;font-size:1.05rem;">${escHtml(item.icon || '🍽️')}</div>
                  <div class="tracker-entry-info">
                    <div class="tracker-entry-name">${escHtml(item.name)}</div>
                    ${item.detail ? `<div class="tracker-entry-sub">${escHtml(item.detail)}</div>` : ''}
                  </div>
                </div>
                <div class="tracker-entry-right">
                  <div class="servings-control" title="Ajustar porción consumida">
                    <select data-tr-act="servings" data-tr-id="${item.id}">
                      ${servChoices
                        .map(s => `<option value="${s}" ${Number(item.servings) === s ? 'selected' : ''}>${s}×</option>`)
                        .join('')}
                    </select>
                  </div>
                  <div class="tracker-entry-kcal">
                    <strong>${fmt(v.kcal)} kcal</strong>
                    <small>P ${fmt(v.p, 0)} · C ${fmt(v.c, 0)} · G ${fmt(v.g, 0)}</small>
                  </div>
                  <button type="button" class="icon-btn-sm danger" data-tr-act="del" data-tr-id="${item.id}" title="Quitar del registro">×</button>
                </div>
              </div>
            `;
          })
          .join('');

        return `
          <div class="tracker-meal-card">
            <div class="tracker-meal-head">
              <h4>${escHtml(mealName)}</h4>
              <span class="meal-subtotal" style="padding:3px 10px;font-size:0.78rem;">
                ${fmt(mealSum.kcal)} kcal
                <span class="meal-subtotal-macros">P ${fmt(mealSum.p, 0)}g · C ${fmt(mealSum.c, 0)}g · G ${fmt(mealSum.g, 0)}g</span>
              </span>
            </div>
            <div>${rowsHtml}</div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-tr-act="toggle"]').forEach(chk => {
      chk.addEventListener('change', () => {
        const dayLog = ensureDayLog(trackerDateKey);
        const item = dayLog.items.find(i => i.id === chk.dataset.trId);
        if (!item) return;
        item.eaten = chk.checked;
        dayLog.updatedAt = Date.now();
        saveState();
        renderDailyTracker();
      });
    });

    container.querySelectorAll('[data-tr-act="servings"]').forEach(sel => {
      sel.addEventListener('change', () => {
        const dayLog = ensureDayLog(trackerDateKey);
        const item = dayLog.items.find(i => i.id === sel.dataset.trId);
        if (!item) return;
        item.servings = Number(sel.value) || 1;
        dayLog.updatedAt = Date.now();
        saveState();
        renderDailyTracker();
      });
    });

    container.querySelectorAll('[data-tr-act="del"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dayLog = ensureDayLog(trackerDateKey);
        dayLog.items = dayLog.items.filter(i => i.id !== btn.dataset.trId);
        dayLog.updatedAt = Date.now();
        saveState();
        renderDailyTracker();
      });
    });
  }

  function renderTrackerChartAndStats() {
    const todayKey = getLocalDateKey();
    const days = [];
    for (let i = trackerChartRange - 1; i >= 0; i--) {
      const k = shiftDateKey(todayKey, -i);
      const log = getDayLogReadonly(k);
      const totals = calcDayLogTotals(log);
      const goal = getTrackerDayGoal(log);
      const d = parseLocalDateKey(k);
      const label = d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' }).replace('.', '');
      days.push({ key: k, label, kcal: totals.kcal, goal, weightKg: log.weightKg, hasLog: totals.kcal > 0 });
    }

    const loggedDays = days.filter(d => d.hasLog);
    const avgKcal = loggedDays.length ? loggedDays.reduce((s, d) => s + d.kcal, 0) / loggedDays.length : 0;
    const onGoalDays = loggedDays.filter(d => d.kcal <= d.goal * 1.05).length;

    // Último peso registrado en cualquier fecha
    const allLogs = Object.values(state.dailyLogs || {})
      .filter(l => l && Number(l.weightKg) > 0)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const latestWeight = allLogs.length ? `${Number(allLogs[0].weightKg).toFixed(1)} kg` : '—';

    document.getElementById('trackerStatsGrid').innerHTML = `
      <div class="tracker-stat-box">
        <small>Promedio (${trackerChartRange} d)</small>
        <strong>${avgKcal > 0 ? fmt(avgKcal) + ' kcal' : '—'}</strong>
      </div>
      <div class="tracker-stat-box">
        <small>Días registrados</small>
        <strong>${loggedDays.length} / ${trackerChartRange}</strong>
      </div>
      <div class="tracker-stat-box">
        <small>Dentro de meta</small>
        <strong style="color:var(--primary-text);">${onGoalDays} día(s)</strong>
      </div>
      <div class="tracker-stat-box">
        <small>Último peso</small>
        <strong>${escHtml(latestWeight)}</strong>
      </div>
    `;

    const refGoal = Math.max(1, Number(state.kcalGoal) || 2300);
    const maxKcal = Math.max(refGoal * 1.15, ...days.map(d => d.kcal), 1500);
    const goalLineBottomPct = Math.min(95, (refGoal / maxKcal) * 100);

    const chartEl = document.getElementById('trackerChartWrap');
    chartEl.innerHTML =
      `<div class="tracker-goal-line" style="bottom: calc(26px + ${goalLineBottomPct.toFixed(1)}% * 0.72);"><span class="tracker-goal-line-lbl">Meta ${fmt(refGoal)}</span></div>` +
      days
        .map(d => {
          const pct = Math.min(100, (d.kcal / maxKcal) * 100);
          const stickClass = !d.hasLog ? '' : d.kcal > d.goal * 1.03 ? 'over' : 'ok';
          const isSelected = d.key === trackerDateKey;
          return `
            <button type="button" class="tracker-bar-col ${isSelected ? 'selected' : ''}" data-tr-jump="${d.key}" title="${escHtml(d.label)}: ${fmt(d.kcal)} kcal">
              <span class="tracker-bar-val">${d.hasLog ? fmt(d.kcal) : ''}</span>
              <div class="tracker-bar-stick ${stickClass}" style="height:${Math.max(4, pct * 0.85).toFixed(1)}%;"></div>
              <span class="tracker-bar-day">${escHtml(d.label)}</span>
            </button>
          `;
        })
        .join('');

    chartEl.querySelectorAll('[data-tr-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        trackerDateKey = btn.dataset.trJump;
        renderDailyTracker();
      });
    });
  }

  function renderDailyTracker() {
    renderTrackerSummary();
    renderTrackerLogList();
    renderTrackerChartAndStats();
  }

  // Modal: Cargar un menú completo al día
  function openTrackerLoadMenuModal(preselectedMenuId = '') {
    const defMenuId = preselectedMenuId || state.activeMenuId;
    const existingCount = (getDayLogReadonly(trackerDateKey).items || []).length;

    openModal({
      title: `📋 Cargar menú en ${formatPrettyDate(trackerDateKey)}`,
      bodyHtml: `
        <div class="form-grid">
          <div class="form-field full">
            <label for="tlmMenuSel">Elige qué menú vas a seguir este día</label>
            <select id="tlmMenuSel">
              ${state.menus
                .map(m => `<option value="${m.id}" ${m.id === defMenuId ? 'selected' : ''}>${escHtml(m.title)} (${fmt(calcMenu(m).kcal)} kcal)</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field full">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--text);">
              <input type="checkbox" id="tlmMarkEaten" checked />
              Marcar platillos como ya comidos (puedes desmarcar los que te saltes o ir marcando uno por uno)
            </label>
          </div>
          ${
            existingCount > 0
              ? `
                <div class="form-field full">
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--text);">
                    <input type="checkbox" id="tlmReplace" checked />
                    Reemplazar los ${existingCount} registros actuales de este día
                  </label>
                </div>
              `
              : ''
          }
        </div>
      `,
      footerHtml: `
        <button class="btn btn-ghost" id="tlmCancel">Cancelar</button>
        <button class="btn btn-primary" id="tlmConfirm">📋 Cargar al día</button>
      `,
      onOpen: (body, footer) => {
        footer.querySelector('#tlmCancel').addEventListener('click', closeModal);
        footer.querySelector('#tlmConfirm').addEventListener('click', () => {
          const menu = state.menus.find(m => m.id === body.querySelector('#tlmMenuSel').value);
          if (!menu) return;
          const markEaten = body.querySelector('#tlmMarkEaten').checked;
          const replaceEl = body.querySelector('#tlmReplace');
          const replace = replaceEl ? replaceEl.checked : false;
          const count = loadMenuIntoDayLog(menu, trackerDateKey, { replace, markEaten });
          closeModal();
          setActiveView('tracker');
          showToast(`📅 ${menu.title} cargado (${count} platillos)`);
        });
      }
    });
  }

  // Modal: Agregar platillo individual del recetario al día
  function openTrackerAddDishModal() {
    const library = getDishLibrary();
    openModal({
      title: `🍽️ Agregar platillo a ${formatPrettyDate(trackerDateKey)}`,
      wide: true,
      bodyHtml: `
        <div class="form-grid" style="margin-bottom:10px;">
          <div class="form-field">
            <label for="tadMealSel">Horario</label>
            <select id="tadMealSel">
              ${TRACKER_MEAL_ORDER.map(m => `<option value="${m}" ${m === 'Comida' ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="tadSearch">Buscar platillo</label>
            <input type="text" id="tadSearch" placeholder="Buscar en Mis Platillos o PDFs..." />
          </div>
        </div>
        <div class="swap-grid" id="tadGrid"></div>
      `,
      footerHtml: `<button class="btn btn-ghost" id="tadClose">Cerrar</button>`,
      onOpen: (body, footer) => {
        footer.querySelector('#tadClose').addEventListener('click', closeModal);
        const grid = body.querySelector('#tadGrid');
        const search = body.querySelector('#tadSearch');
        const mealSel = body.querySelector('#tadMealSel');

        function draw(q = '') {
          const ql = q.trim().toLowerCase();
          const filtered = library.filter(item =>
            !ql || item.dish.name.toLowerCase().includes(ql) || (item.mealName || '').toLowerCase().includes(ql)
          );
          grid.innerHTML = filtered
            .map((item, idx) => {
              const dt = calcDish(item.dish);
              return `
                <button type="button" class="swap-card" data-tad-idx="${idx}">
                  <div class="swap-card-title">${escHtml(item.dish.icon || '🍽️')} ${escHtml(item.dish.name)} ${item.isCustom ? '<span class="badge-custom">⭐ Mi platillo</span>' : ''}</div>
                  <div class="swap-card-meta"><strong>${fmt(dt.kcal)} kcal</strong> · P ${fmt(dt.p)}g · C ${fmt(dt.c)}g · G ${fmt(dt.g)}g</div>
                </button>
              `;
            })
            .join('');

          grid.querySelectorAll('[data-tad-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
              const chosen = filtered[Number(btn.dataset.tadIdx)];
              const dt = calcDish(chosen.dish);
              const log = ensureDayLog(trackerDateKey);
              log.items.push({
                id: uid('tlog'),
                mealName: mealSel.value,
                name: chosen.dish.name,
                icon: chosen.dish.icon || '🍽️',
                eaten: true,
                servings: 1,
                baseKcal: Math.round(dt.kcal * 10) / 10,
                baseP: Math.round(dt.p * 10) / 10,
                baseC: Math.round(dt.c * 10) / 10,
                baseG: Math.round(dt.g * 10) / 10,
                detail: `${(chosen.dish.ingredients || []).length} ingredientes`
              });
              log.updatedAt = Date.now();
              saveState();
              closeModal();
              renderDailyTracker();
              showToast(`Registrado: ${chosen.dish.name}`);
            });
          });
        }

        draw();
        search.addEventListener('input', () => draw(search.value));
        search.focus();
      }
    });
  }

  // Modal: Registro rápido de un alimento (catálogo / en línea) o calorías manuales
  function openTrackerQuickFoodModal() {
    openModal({
      title: `⚡ Registrar alimento o calorías en ${formatPrettyDate(trackerDateKey)}`,
      wide: true,
      bodyHtml: `
        <div class="goals-section">
          <div class="goals-section-title">
            <span>1. Desde tu catálogo o buscando en internet</span>
            <button type="button" class="btn btn-soft btn-xs" id="tqfOnlineBtn">🌐 Buscar en línea</button>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label for="tqfMeal">Horario</label>
              <select id="tqfMeal">
                ${TRACKER_MEAL_ORDER.map(m => `<option value="${m}" ${m === 'Snack / Extra' ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label for="tqfFoodName">Alimento del catálogo</label>
              <input type="text" id="tqfFoodName" list="foodCatalogDatalist" placeholder="Ej. Plátano, Pechuga de pollo, Aderezo..." />
            </div>
            <div class="form-field">
              <label for="tqfAmount">Cantidad</label>
              <input type="number" id="tqfAmount" min="0" step="any" value="100" />
            </div>
            <div class="form-field">
              <label for="tqfUnit">Unidad</label>
              <select id="tqfUnit">${renderUnitOptionsHtml('g')}</select>
            </div>
          </div>
          <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span id="tqfCatalogPreview" style="font-size:0.82rem;color:var(--text-muted);">Elige un alimento para ver sus calorías</span>
            <button type="button" class="btn btn-primary btn-sm" id="btnTqfAddCatalog">+ Registrar alimento</button>
          </div>
        </div>

        <div class="goals-section" style="margin-bottom:0;">
          <div class="goals-section-title"><span>2. O captura rápida manual (ej. comida fuera de casa)</span></div>
          <div class="form-grid">
            <div class="form-field full">
              <label for="tqmName">Descripción</label>
              <input type="text" id="tqmName" placeholder="Ej. 2 tacos de barbacoa, café latte..." />
            </div>
            <div class="form-field">
              <label for="tqmKcal">Calorías totales (kcal) *</label>
              <input type="number" id="tqmKcal" min="0" step="any" placeholder="Ej. 320" />
            </div>
            <div class="form-field">
              <label>Macros opcionales (P / C / G en g)</label>
              <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
                <input type="number" id="tqmP" min="0" step="any" placeholder="P" style="width:100%;min-width:0;" />
                <input type="number" id="tqmC" min="0" step="any" placeholder="C" style="width:100%;min-width:0;" />
                <input type="number" id="tqmG" min="0" step="any" placeholder="G" style="width:100%;min-width:0;" />
              </div>
            </div>
          </div>
          <div style="margin-top:10px;text-align:right;">
            <button type="button" class="btn btn-soft btn-sm" id="btnTqfAddManual">+ Registrar calorías</button>
          </div>
        </div>
      `,
      footerHtml: `<button class="btn btn-ghost" id="tqfClose">Cerrar</button>`,
      onOpen: (body, footer) => {
        footer.querySelector('#tqfClose').addEventListener('click', closeModal);
        const mealSel = body.querySelector('#tqfMeal');
        const foodIn = body.querySelector('#tqfFoodName');
        const amtIn = body.querySelector('#tqfAmount');
        const unitSel = body.querySelector('#tqfUnit');
        const prevEl = body.querySelector('#tqfCatalogPreview');

        function buildTempIng() {
          const match = findCatalogByName(foodIn.value);
          if (!match) return null;
          const u = unitSel.value;
          return {
            catalogId: match.id,
            name: match.name,
            amount: isCupUnit(u) ? 1 : Math.max(0, Number(amtIn.value) || 0),
            unit: u,
            baseUnit: match.unit,
            cupGrams: match.cupGrams || (match.unit === 'ml' ? 240 : 150),
            kcal100: match.kcal,
            p100: match.p,
            c100: match.c,
            g100: match.g
          };
        }

        function updatePreview() {
          const temp = buildTempIng();
          if (!temp) {
            prevEl.textContent = 'Elige un alimento del catálogo o usa 🌐 Buscar en línea';
            return;
          }
          const v = calcIngredient(temp, 1);
          prevEl.innerHTML = `<strong style="color:var(--primary-text);">${fmt(v.kcal)} kcal</strong> · P ${fmt(v.p, 1)}g · C ${fmt(v.c, 1)}g · G ${fmt(v.g, 1)}g`;
        }

        foodIn.addEventListener('input', () => {
          const m = findCatalogByName(foodIn.value);
          if (m && !isCupUnit(unitSel.value)) unitSel.value = m.unit;
          updatePreview();
        });
        amtIn.addEventListener('input', updatePreview);
        unitSel.addEventListener('change', () => {
          const isCup = isCupUnit(unitSel.value);
          amtIn.disabled = isCup;
          if (isCup) amtIn.value = 1;
          updatePreview();
        });

        body.querySelector('#btnTqfAddCatalog').addEventListener('click', () => {
          const temp = buildTempIng();
          if (!temp) {
            showToast('Selecciona un alimento válido del catálogo o búscalo en línea');
            foodIn.focus();
            return;
          }
          const v = calcIngredient(temp, 1);
          const qtyDesc = isCupUnit(temp.unit) ? getUnitLabel(temp.unit) : `${temp.amount} ${getUnitLabel(temp.unit)}`;
          const log = ensureDayLog(trackerDateKey);
          log.items.push({
            id: uid('tlog'),
            mealName: mealSel.value,
            name: temp.name,
            icon: '🥗',
            eaten: true,
            servings: 1,
            baseKcal: Math.round(v.kcal * 10) / 10,
            baseP: Math.round(v.p * 10) / 10,
            baseC: Math.round(v.c * 10) / 10,
            baseG: Math.round(v.g * 10) / 10,
            detail: qtyDesc
          });
          log.updatedAt = Date.now();
          saveState();
          closeModal();
          renderDailyTracker();
          showToast(`Registrado: ${temp.name} (${fmt(v.kcal)} kcal)`);
        });

        body.querySelector('#tqfOnlineBtn').addEventListener('click', () => {
          const q = foodIn.value.trim();
          const mealTarget = mealSel.value;
          openOnlineFoodSearchModal({
            title: `Buscar alimento para ${formatPrettyDate(trackerDateKey)}`,
            initialQuery: q,
            showQty: true,
            defaultQty: Math.max(1, Number(amtIn.value) || 100),
            onSelect: (food, qty) => {
              upsertCatalogItem({
                name: food.displayName,
                unit: food.unit,
                kcal: food.kcal,
                p: food.p,
                c: food.c,
                g: food.g,
                category: food.sourceLabel
              });
              const factor = qty / 100;
              const log = ensureDayLog(trackerDateKey);
              log.items.push({
                id: uid('tlog'),
                mealName: mealTarget,
                name: food.displayName,
                icon: '🌐',
                eaten: true,
                servings: 1,
                baseKcal: Math.round(food.kcal * factor * 10) / 10,
                baseP: Math.round(food.p * factor * 10) / 10,
                baseC: Math.round(food.c * factor * 10) / 10,
                baseG: Math.round(food.g * factor * 10) / 10,
                detail: `${qty} ${food.unit}`
              });
              log.updatedAt = Date.now();
              saveState();
              closeModal();
              renderDailyTracker();
              showToast(`Registrado desde internet: ${food.displayName}`);
            }
          });
        });

        body.querySelector('#btnTqfAddManual').addEventListener('click', () => {
          const name = body.querySelector('#tqmName').value.trim();
          const kcal = Math.max(0, Number(body.querySelector('#tqmKcal').value) || 0);
          if (!name || kcal <= 0) {
            showToast('Escribe descripción y calorías');
            return;
          }
          const p = Math.max(0, Number(body.querySelector('#tqmP').value) || 0);
          const c = Math.max(0, Number(body.querySelector('#tqmC').value) || 0);
          const g = Math.max(0, Number(body.querySelector('#tqmG').value) || 0);
          const log = ensureDayLog(trackerDateKey);
          log.items.push({
            id: uid('tlog'),
            mealName: mealSel.value,
            name,
            icon: '⚡',
            eaten: true,
            servings: 1,
            baseKcal: kcal,
            baseP: p,
            baseC: c,
            baseG: g,
            detail: 'Registro rápido'
          });
          log.updatedAt = Date.now();
          saveState();
          closeModal();
          renderDailyTracker();
          showToast(`Registrado: ${name} (${fmt(kcal)} kcal)`);
        });
      }
    });
  }

  // Static bindings for Daily Tracker
  document.getElementById('btnDailyTracker').addEventListener('click', () => {
    setActiveView(activeView === 'tracker' ? 'menus' : 'tracker');
  });
  document.getElementById('btnTrackerBackToMenus').addEventListener('click', () => setActiveView('menus'));

  document.getElementById('btnLogMenuToday').addEventListener('click', () => {
    trackerDateKey = getLocalDateKey();
    openTrackerLoadMenuModal(state.activeMenuId);
  });

  document.getElementById('btnTrackerPrevDay').addEventListener('click', () => {
    trackerDateKey = shiftDateKey(trackerDateKey, -1);
    renderDailyTracker();
  });
  document.getElementById('btnTrackerNextDay').addEventListener('click', () => {
    trackerDateKey = shiftDateKey(trackerDateKey, 1);
    renderDailyTracker();
  });
  document.getElementById('btnTrackerToday').addEventListener('click', () => {
    trackerDateKey = getLocalDateKey();
    renderDailyTracker();
  });
  document.getElementById('trackerDateInput').addEventListener('change', e => {
    if (e.target.value) {
      trackerDateKey = e.target.value;
      renderDailyTracker();
    }
  });

  document.getElementById('trackerDayGoalInput').addEventListener('input', e => {
    const val = Number(e.target.value);
    if (val > 0) {
      const log = ensureDayLog(trackerDateKey);
      log.goal = val;
      log.updatedAt = Date.now();
      saveState();
      renderTrackerSummary();
      renderTrackerChartAndStats();
    }
  });

  document.getElementById('btnWaterDec').addEventListener('click', () => {
    const log = ensureDayLog(trackerDateKey);
    log.waterGlasses = Math.max(0, (Number(log.waterGlasses) || 0) - 1);
    log.updatedAt = Date.now();
    saveState();
    renderTrackerSummary();
  });
  document.getElementById('btnWaterInc').addEventListener('click', () => {
    const log = ensureDayLog(trackerDateKey);
    log.waterGlasses = (Number(log.waterGlasses) || 0) + 1;
    log.updatedAt = Date.now();
    saveState();
    renderTrackerSummary();
  });

  document.getElementById('trackerWeightInput').addEventListener('input', e => {
    const log = ensureDayLog(trackerDateKey);
    log.weightKg = e.target.value;
    log.updatedAt = Date.now();
    saveState();
    renderTrackerChartAndStats();
  });

  document.getElementById('trackerNoteInput').addEventListener('input', e => {
    const log = ensureDayLog(trackerDateKey);
    log.note = e.target.value;
    log.updatedAt = Date.now();
    saveState();
  });

  document.getElementById('btnTrackerLoadMenu').addEventListener('click', () => openTrackerLoadMenuModal());
  document.getElementById('btnTrackerAddDish').addEventListener('click', openTrackerAddDishModal);
  document.getElementById('btnTrackerAddQuick').addEventListener('click', openTrackerQuickFoodModal);

  document.getElementById('btnTrackerToggleAll').addEventListener('click', () => {
    const log = getDayLogReadonly(trackerDateKey);
    if (!log.items || !log.items.length) return;
    const dayLog = ensureDayLog(trackerDateKey);
    const anyUneaten = dayLog.items.some(i => !i.eaten);
    dayLog.items.forEach(i => (i.eaten = anyUneaten));
    dayLog.updatedAt = Date.now();
    saveState();
    renderDailyTracker();
    showToast(anyUneaten ? 'Todos marcados como comidos' : 'Todos desmarcados');
  });

  document.getElementById('btnTrackerCopyDay').addEventListener('click', () => {
    const log = getDayLogReadonly(trackerDateKey);
    const totals = calcDayLogTotals(log);
    const goal = getTrackerDayGoal(log);
    const lines = [
      `=== SEGUIMIENTO DIARIO (${formatPrettyDate(trackerDateKey)}) ===`,
      `Consumido: ${fmt(totals.kcal)} kcal / Meta: ${fmt(goal)} kcal`,
      `Macros: Proteínas ${fmt(totals.p, 1)} g | Carbohidratos ${fmt(totals.c, 1)} g | Grasas ${fmt(totals.g, 1)} g`
    ];
    if (log.waterGlasses > 0) lines.push(`Agua: ${log.waterGlasses} vasos (${((log.waterGlasses * 250) / 1000).toFixed(2)} L)`);
    if (Number(log.weightKg) > 0) lines.push(`Peso: ${log.weightKg} kg`);
    if (log.note) lines.push(`Nota: ${log.note}`);
    lines.push('');
    (log.items || []).forEach(it => {
      const v = calcTrackerItem(it);
      const status = it.eaten ? '✅' : '⬜';
      lines.push(`${status} [${it.mealName}] ${it.name}${Number(it.servings) !== 1 ? ` (${it.servings}×)` : ''} — ${fmt(v.kcal)} kcal`);
    });
    copyTextToClipboard(lines.join('\n'), 'Resumen del día copiado');
  });

  document.getElementById('btnTrackerClearDay').addEventListener('click', () => {
    const log = getDayLogReadonly(trackerDateKey);
    if (!log.items || !log.items.length) return;
    if (!confirm(`¿Borrar todos los alimentos registrados del ${formatPrettyDate(trackerDateKey)}?`)) return;
    const dayLog = ensureDayLog(trackerDateKey);
    dayLog.items = [];
    dayLog.updatedAt = Date.now();
    saveState();
    renderDailyTracker();
    showToast('Registro del día limpiado');
  });

  document.querySelectorAll('#trackerRangePills .source-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      trackerChartRange = Number(pill.dataset.trRange) || 7;
      document.querySelectorAll('#trackerRangePills .source-pill').forEach(p =>
        p.classList.toggle('active', p === pill)
      );
      renderTrackerChartAndStats();
    });
  });

  // --------------------------------------------------------------------------
  // Initial Render
  // --------------------------------------------------------------------------
  function renderAll() {
    refreshFoodDatalist();
    updateCustomDishesBadge();
    updateCloudUiIndicator();
    renderDayTabs();
    if (activeView === 'dishes') {
      renderDishBuilder();
      renderDishesLibrary();
    } else if (activeView === 'tracker') {
      renderDailyTracker();
    } else {
      updateDashboard();
      renderMeals();
    }
  }

  renderAll();

  // Sincronización automática al abrir la app, al volver a la pestaña y periódicamente
  if (cloudConfig.token && cloudConfig.gistId && cloudConfig.autoSync) {
    syncCloudSmart({ silent: true });
  }

  let lastVisibilitySync = Date.now();
  function triggerBackgroundPull() {
    if (
      document.visibilityState === 'visible' &&
      cloudConfig.token &&
      cloudConfig.gistId &&
      cloudConfig.autoSync &&
      !cloudPushTimer &&
      Date.now() - lastVisibilitySync > 8000
    ) {
      lastVisibilitySync = Date.now();
      syncCloudSmart({ silent: true });
    }
  }

  document.addEventListener('visibilitychange', triggerBackgroundPull);
  window.addEventListener('focus', triggerBackgroundPull);
  setInterval(() => {
    if (
      document.visibilityState === 'visible' &&
      cloudConfig.token &&
      cloudConfig.gistId &&
      cloudConfig.autoSync &&
      !cloudPushTimer
    ) {
      syncCloudSmart({ silent: true });
    }
  }, 45000);
})();
