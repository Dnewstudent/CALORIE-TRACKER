/* ===================================
   CalorieFlow — Application Logic
   =================================== */

(function () {
  'use strict';

  // ─── Constants ────────────────────────────────────────────────────
  const STORAGE_KEYS = {
    FOOD_LOG: 'calorieflow_food_log',
    SETTINGS: 'calorieflow_settings',
  };

  const DEFAULT_SETTINGS = {
    calorieGoal: 2000,
    proteinGoal: 150,
    carbsGoal: 250,
    fatGoal: 65,
  };

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07 for main ring
  const MACRO_CIRCUMFERENCE = 2 * Math.PI * 24; // ~150.8 for macro rings

  // ─── State ────────────────────────────────────────────────────────
  let currentDate = new Date();
  let settings = loadSettings();
  let editingFoodId = null;

  // ─── DOM Refs ─────────────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    // Date nav
    dateLabel: $('#date-label'),
    dateFull: $('#date-full'),
    btnPrevDay: $('#btn-prev-day'),
    btnNextDay: $('#btn-next-day'),

    // Ring
    ringProgress: $('#ring-progress'),
    ringConsumed: $('#ring-consumed'),
    ringGoal: $('#ring-goal'),
    remainingCal: $('#remaining-cal'),
    burnedCal: $('#burned-cal'),

    // Macros
    proteinRing: $('#protein-ring'),
    carbsRing: $('#carbs-ring'),
    fatRing: $('#fat-ring'),
    proteinValue: $('#protein-value'),
    carbsValue: $('#carbs-value'),
    fatValue: $('#fat-value'),
    proteinGoalLabel: $('#protein-goal-label'),
    carbsGoalLabel: $('#carbs-goal-label'),
    fatGoalLabel: $('#fat-goal-label'),

    // Weekly chart
    weeklyChart: $('#weekly-chart'),

    // Food log
    mealsContainer: $('#meals-container'),
    emptyState: $('#empty-state'),
    breakfastItems: $('#breakfast-items'),
    lunchItems: $('#lunch-items'),
    dinnerItems: $('#dinner-items'),
    snacksItems: $('#snacks-items'),
    breakfastCalories: $('#breakfast-calories'),
    lunchCalories: $('#lunch-calories'),
    dinnerCalories: $('#dinner-calories'),
    snacksCalories: $('#snacks-calories'),

    // Add food modal
    modalOverlay: $('#modal-overlay'),
    modalTitle: $('#modal-title'),
    foodForm: $('#food-form'),
    foodName: $('#food-name'),
    foodCalories: $('#food-calories'),
    foodServing: $('#food-serving'),
    foodProtein: $('#food-protein'),
    foodCarbs: $('#food-carbs'),
    foodFat: $('#food-fat'),
    btnAddFood: $('#btn-add-food'),
    btnCloseModal: $('#btn-close-modal'),
    btnSubmitFood: $('#btn-submit-food'),
    mealSelector: $('#meal-selector'),

    // Settings modal
    settingsOverlay: $('#settings-overlay'),
    settingsForm: $('#settings-form'),
    settingCalorieGoal: $('#setting-calorie-goal'),
    settingProteinGoal: $('#setting-protein-goal'),
    settingCarbsGoal: $('#setting-carbs-goal'),
    settingFatGoal: $('#setting-fat-goal'),
    btnSettings: $('#btn-settings'),
    btnCloseSettings: $('#btn-close-settings'),
    btnClearData: $('#btn-clear-data'),

    // Toast
    toast: $('#toast'),
    toastIcon: $('#toast-icon'),
    toastMessage: $('#toast-message'),
  };

  // ─── Storage Helpers ──────────────────────────────────────────────
  function loadSettings() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }

  function getFoodLog() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.FOOD_LOG);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  function saveFoodLog(log) {
    localStorage.setItem(STORAGE_KEYS.FOOD_LOG, JSON.stringify(log));
  }

  function getDateKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getDayEntries(date) {
    const log = getFoodLog();
    const key = getDateKey(date);
    return log[key] || [];
  }

  function setDayEntries(date, entries) {
    const log = getFoodLog();
    const key = getDateKey(date);
    if (entries.length === 0) {
      delete log[key];
    } else {
      log[key] = entries;
    }
    saveFoodLog(log);
  }

  // ─── Date Helpers ─────────────────────────────────────────────────
  function isToday(date) {
    const now = new Date();
    return date.getFullYear() === now.getFullYear()
      && date.getMonth() === now.getMonth()
      && date.getDate() === now.getDate();
  }

  function isYesterday(date) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return date.getFullYear() === yesterday.getFullYear()
      && date.getMonth() === yesterday.getMonth()
      && date.getDate() === yesterday.getDate();
  }

  function isTomorrow(date) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return date.getFullYear() === tomorrow.getFullYear()
      && date.getMonth() === tomorrow.getMonth()
      && date.getDate() === tomorrow.getDate();
  }

  function formatDateLabel(date) {
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    if (isTomorrow(date)) return 'Tomorrow';
    return DAY_NAMES[date.getDay()] + ', ' + MONTH_NAMES[date.getMonth()] + ' ' + date.getDate();
  }

  function formatDateFull(date) {
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
  }

  // ─── UUID ─────────────────────────────────────────────────────────
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ─── Rendering ────────────────────────────────────────────────────
  function updateDateDisplay() {
    els.dateLabel.textContent = formatDateLabel(currentDate);
    els.dateFull.textContent = formatDateFull(currentDate);
  }

  function calculateDayTotals(entries) {
    return entries.reduce(
      (totals, item) => {
        totals.calories += item.calories || 0;
        totals.protein += item.protein || 0;
        totals.carbs += item.carbs || 0;
        totals.fat += item.fat || 0;
        return totals;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  function updateCalorieRing(totals) {
    const consumed = totals.calories;
    const goal = settings.calorieGoal;
    const pct = Math.min(consumed / goal, 1);
    const offset = CIRCUMFERENCE * (1 - pct);

    els.ringProgress.style.strokeDashoffset = offset;
    els.ringConsumed.textContent = consumed;
    els.ringGoal.textContent = goal;

    const remaining = Math.max(goal - consumed, 0);
    els.remainingCal.textContent = remaining;
    els.burnedCal.textContent = totals.calories;
  }

  function updateMacroRing(ringEl, valueEl, goalLabelEl, current, goal, unit) {
    const pct = goal > 0 ? Math.min(current / goal, 1) : 0;
    const offset = MACRO_CIRCUMFERENCE * (1 - pct);
    ringEl.style.strokeDashoffset = offset;
    valueEl.textContent = Math.round(current) + unit;
    goalLabelEl.textContent = `${Math.round(current)} / ${goal}${unit}`;
  }

  function updateMacros(totals) {
    updateMacroRing(els.proteinRing, els.proteinValue, els.proteinGoalLabel, totals.protein, settings.proteinGoal, 'g');
    updateMacroRing(els.carbsRing, els.carbsValue, els.carbsGoalLabel, totals.carbs, settings.carbsGoal, 'g');
    updateMacroRing(els.fatRing, els.fatValue, els.fatGoalLabel, totals.fat, settings.fatGoal, 'g');
  }

  function renderFoodItem(item) {
    const div = document.createElement('div');
    div.className = 'food-item';
    div.dataset.id = item.id;

    const macros = [];
    if (item.protein) macros.push(`P: ${item.protein}g`);
    if (item.carbs) macros.push(`C: ${item.carbs}g`);
    if (item.fat) macros.push(`F: ${item.fat}g`);
    const metaText = [item.serving, ...macros].filter(Boolean).join(' · ');

    div.innerHTML = `
      <div class="food-item-info">
        <div class="food-item-name">${escapeHTML(item.name)}</div>
        ${metaText ? `<div class="food-item-meta">${escapeHTML(metaText)}</div>` : ''}
      </div>
      <span class="food-item-calories">${item.calories} kcal</span>
      <button class="food-item-delete" aria-label="Delete ${escapeHTML(item.name)}" data-id="${item.id}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
      </button>
    `;

    return div;
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function renderFoodLog() {
    const entries = getDayEntries(currentDate);

    // Clear all meal item containers
    els.breakfastItems.innerHTML = '';
    els.lunchItems.innerHTML = '';
    els.dinnerItems.innerHTML = '';
    els.snacksItems.innerHTML = '';

    const mealCalories = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 };

    entries.forEach((item) => {
      const container = $(`#${item.meal}-items`);
      if (container) {
        container.appendChild(renderFoodItem(item));
      }
      if (mealCalories[item.meal] !== undefined) {
        mealCalories[item.meal] += item.calories || 0;
      }
    });

    // Update meal calories
    els.breakfastCalories.textContent = mealCalories.breakfast + ' kcal';
    els.lunchCalories.textContent = mealCalories.lunch + ' kcal';
    els.dinnerCalories.textContent = mealCalories.dinner + ' kcal';
    els.snacksCalories.textContent = mealCalories.snacks + ' kcal';

    // Toggle empty state
    const hasEntries = entries.length > 0;
    els.emptyState.classList.toggle('hidden', hasEntries);
    els.mealsContainer.classList.toggle('hidden', !hasEntries);

    // Totals
    const totals = calculateDayTotals(entries);
    updateCalorieRing(totals);
    updateMacros(totals);
  }

  function renderWeeklyChart() {
    els.weeklyChart.innerHTML = '';
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0=Sun

    // Get Monday of current week
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));

    const goal = settings.calorieGoal;
    const weekData = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const entries = getDayEntries(d);
      const totals = calculateDayTotals(entries);
      weekData.push({
        day: DAY_NAMES[d.getDay()],
        calories: totals.calories,
        isToday: isToday(d),
        date: d,
      });
    }

    const maxCal = Math.max(goal, ...weekData.map((d) => d.calories), 1);

    weekData.forEach((data, idx) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'week-bar-wrapper' + (data.isToday ? ' today' : '');

      const pct = (data.calories / maxCal) * 100;
      const overGoal = data.calories > goal;

      wrapper.innerHTML = `
        <span class="week-bar-cal">${data.calories > 0 ? data.calories : ''}</span>
        <div class="week-bar-track">
          <div class="week-bar-fill ${overGoal ? 'over-goal' : ''}" style="height: 0%;" data-target-height="${pct}%"></div>
        </div>
        <span class="week-bar-day">${data.day}</span>
      `;

      els.weeklyChart.appendChild(wrapper);

      // Animate bar on load
      requestAnimationFrame(() => {
        setTimeout(() => {
          const bar = wrapper.querySelector('.week-bar-fill');
          bar.style.height = pct + '%';
        }, 80 * idx);
      });
    });
  }

  function refreshAll() {
    updateDateDisplay();
    renderFoodLog();
    renderWeeklyChart();
  }

  // ─── Food Operations ─────────────────────────────────────────────
  function addFood(data) {
    const entries = getDayEntries(currentDate);
    const item = {
      id: generateId(),
      name: data.name,
      calories: Number(data.calories) || 0,
      serving: data.serving || '',
      protein: Number(data.protein) || 0,
      carbs: Number(data.carbs) || 0,
      fat: Number(data.fat) || 0,
      meal: data.meal || 'snacks',
      timestamp: Date.now(),
    };
    entries.push(item);
    setDayEntries(currentDate, entries);
    refreshAll();
    showToast('✅', 'Food added successfully!');
  }

  function updateFood(id, data) {
    const entries = getDayEntries(currentDate);
    const idx = entries.findIndex((e) => e.id === id);
    if (idx !== -1) {
      entries[idx] = {
        ...entries[idx],
        name: data.name,
        calories: Number(data.calories) || 0,
        serving: data.serving || '',
        protein: Number(data.protein) || 0,
        carbs: Number(data.carbs) || 0,
        fat: Number(data.fat) || 0,
        meal: data.meal || entries[idx].meal,
      };
      setDayEntries(currentDate, entries);
      refreshAll();
      showToast('✏️', 'Food updated!');
    }
  }

  function deleteFood(id) {
    const entries = getDayEntries(currentDate);
    const filtered = entries.filter((e) => e.id !== id);
    setDayEntries(currentDate, filtered);
    refreshAll();
    showToast('🗑️', 'Food removed');
  }

  // ─── Modal Helpers ────────────────────────────────────────────────
  function openAddFoodModal() {
    editingFoodId = null;
    els.modalTitle.textContent = 'Add Food';
    els.btnSubmitFood.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      Add to Log
    `;
    els.foodForm.reset();
    // Reset meal selector
    $$('.meal-option').forEach((opt) => opt.classList.remove('active'));
    $('.meal-option[data-meal="breakfast"]').classList.add('active');

    els.modalOverlay.classList.add('active');
    setTimeout(() => els.foodName.focus(), 200);
  }

  function openEditFoodModal(item) {
    editingFoodId = item.id;
    els.modalTitle.textContent = 'Edit Food';
    els.btnSubmitFood.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      Update
    `;
    els.foodName.value = item.name;
    els.foodCalories.value = item.calories;
    els.foodServing.value = item.serving || '';
    els.foodProtein.value = item.protein || '';
    els.foodCarbs.value = item.carbs || '';
    els.foodFat.value = item.fat || '';

    $$('.meal-option').forEach((opt) => opt.classList.remove('active'));
    const mealOpt = $(`.meal-option[data-meal="${item.meal}"]`);
    if (mealOpt) mealOpt.classList.add('active');

    els.modalOverlay.classList.add('active');
    setTimeout(() => els.foodName.focus(), 200);
  }

  function closeAddFoodModal() {
    els.modalOverlay.classList.remove('active');
    editingFoodId = null;
  }

  function openSettingsModal() {
    els.settingCalorieGoal.value = settings.calorieGoal;
    els.settingProteinGoal.value = settings.proteinGoal;
    els.settingCarbsGoal.value = settings.carbsGoal;
    els.settingFatGoal.value = settings.fatGoal;
    els.settingsOverlay.classList.add('active');
  }

  function closeSettingsModal() {
    els.settingsOverlay.classList.remove('active');
  }

  // ─── Toast ────────────────────────────────────────────────────────
  let toastTimeout;
  function showToast(icon, message) {
    clearTimeout(toastTimeout);
    els.toastIcon.textContent = icon;
    els.toastMessage.textContent = message;
    els.toast.classList.add('show');
    toastTimeout = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2500);
  }

  // ─── Event Handlers ──────────────────────────────────────────────
  function initEvents() {
    // Date navigation
    els.btnPrevDay.addEventListener('click', () => {
      currentDate.setDate(currentDate.getDate() - 1);
      refreshAll();
    });

    els.btnNextDay.addEventListener('click', () => {
      currentDate.setDate(currentDate.getDate() + 1);
      refreshAll();
    });

    // Add food
    els.btnAddFood.addEventListener('click', openAddFoodModal);
    els.btnCloseModal.addEventListener('click', closeAddFoodModal);

    els.modalOverlay.addEventListener('click', (e) => {
      if (e.target === els.modalOverlay) closeAddFoodModal();
    });

    // Meal selector
    els.mealSelector.addEventListener('click', (e) => {
      const option = e.target.closest('.meal-option');
      if (!option) return;
      $$('.meal-option').forEach((opt) => opt.classList.remove('active'));
      option.classList.add('active');
    });

    // Food form submit
    els.foodForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const activeMeal = $('.meal-option.active');
      const data = {
        name: els.foodName.value.trim(),
        calories: els.foodCalories.value,
        serving: els.foodServing.value.trim(),
        protein: els.foodProtein.value,
        carbs: els.foodCarbs.value,
        fat: els.foodFat.value,
        meal: activeMeal ? activeMeal.dataset.meal : 'snacks',
      };

      if (!data.name || !data.calories) return;

      if (editingFoodId) {
        updateFood(editingFoodId, data);
      } else {
        addFood(data);
      }

      closeAddFoodModal();
    });

    // Delete and edit food items (delegated)
    document.addEventListener('click', (e) => {
      const deleteBtn = e.target.closest('.food-item-delete');
      if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        if (id) deleteFood(id);
        return;
      }

      const foodItem = e.target.closest('.food-item');
      if (foodItem && !e.target.closest('.food-item-delete')) {
        const id = foodItem.dataset.id;
        const entries = getDayEntries(currentDate);
        const item = entries.find((entry) => entry.id === id);
        if (item) openEditFoodModal(item);
      }
    });

    // Settings
    els.btnSettings.addEventListener('click', openSettingsModal);
    els.btnCloseSettings.addEventListener('click', closeSettingsModal);

    els.settingsOverlay.addEventListener('click', (e) => {
      if (e.target === els.settingsOverlay) closeSettingsModal();
    });

    els.settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      settings.calorieGoal = Number(els.settingCalorieGoal.value) || DEFAULT_SETTINGS.calorieGoal;
      settings.proteinGoal = Number(els.settingProteinGoal.value) || DEFAULT_SETTINGS.proteinGoal;
      settings.carbsGoal = Number(els.settingCarbsGoal.value) || DEFAULT_SETTINGS.carbsGoal;
      settings.fatGoal = Number(els.settingFatGoal.value) || DEFAULT_SETTINGS.fatGoal;
      saveSettings();
      refreshAll();
      closeSettingsModal();
      showToast('⚙️', 'Settings saved!');
    });

    // Clear all data
    els.btnClearData.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
        localStorage.removeItem(STORAGE_KEYS.FOOD_LOG);
        settings = { ...DEFAULT_SETTINGS };
        saveSettings();
        refreshAll();
        closeSettingsModal();
        showToast('🗑️', 'All data cleared');
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAddFoodModal();
        closeSettingsModal();
      }
      // Ctrl/Cmd + N to add food
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        openAddFoodModal();
      }
    });
  }

  // ─── Init ─────────────────────────────────────────────────────────
  function init() {
    initEvents();
    refreshAll();
  }

  // Start the app when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
