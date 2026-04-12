const STORAGE_KEY = "hanzi-practice-settings-v2";
const CHAR_DATA_PREFIX = "hanzi-char-data:";
const DEFAULT_POOL = "人山水日月春夏秋冬花鸟风云天地心田";
const DEFAULT_DAILY_COUNT = 3;
const REQUIRED_PRACTICE_REPS = 3;
const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const characterPoolInput = document.getElementById("character-pool");
const useDailyModeButton = document.getElementById("use-daily-mode");
const useFullPoolModeButton = document.getElementById("use-full-pool-mode");
const dailyOverrideInput = document.getElementById("daily-override");
const dailyOverrideLabel = document.getElementById("daily-override-label");
const dailyCountSelect = document.getElementById("daily-count");
const startDateInput = document.getElementById("start-date");
const weeklyPoolInput = document.getElementById("weekly-pool");
const saveSettingsButton = document.getElementById("save-settings");
const saveDailyOverrideButton = document.getElementById("save-daily-override");
const saveNextWeekButton = document.getElementById("save-next-week");
const nextDayButton = document.getElementById("next-day");
const resetTodayButton = document.getElementById("reset-today");
const completeTodayButton = document.getElementById("complete-today");
const voiceToggleButton = document.getElementById("voice-toggle");
const plannerCaptionElement = document.getElementById("planner-caption");
const weekProgressElement = document.getElementById("week-progress");
const streakCountElement = document.getElementById("streak-count");
const weekTrackerElement = document.getElementById("week-tracker");
const todayDateElement = document.getElementById("today-date");
const awardShelfElement = document.getElementById("award-shelf");
const todayCharactersElement = document.getElementById("today-characters");
const practiceGridElement = document.getElementById("practice-grid");
const practiceCardTemplate = document.getElementById("practice-card-template");
const awardBurstElement = document.getElementById("award-burst");
const closeAwardBurstButton = document.getElementById("close-award-burst");
const startDictationButton = document.getElementById("start-dictation");
const repeatDictationButton = document.getElementById("repeat-dictation");
const checkDictationButton = document.getElementById("check-dictation");
const resetDictationButton = document.getElementById("reset-dictation");
const dictationStatusElement = document.getElementById("dictation-status");
const dictationQuizElement = document.getElementById("dictation-quiz");
const dictationInkCanvas = document.getElementById("dictation-ink");
const dictationDrillElement = document.getElementById("dictation-drill");
const dictationDrillLabelElement = document.getElementById("dictation-drill-label");
const dictationDrillCharacterElement = document.getElementById("dictation-drill-character");
const dictationDrillCanvas = document.getElementById("dictation-drill-canvas");
const dictationDrillClearButton = document.getElementById("dictation-drill-clear");

const STREAK_AWARD_ID = "streak7";
const DICTATION_DRILL_REPS = 5;

let previewOffset = 0;
let characterIndex = 0;
let appState = loadState();
let canvasControllers = [];
let strokeDemoController = null;
let dictationWriter = null;
let dictationDrillController = null;
let dictationInkController = null;
let dictationState = {
  target: "",
  mistakeCount: 0,
  hasStarted: false,
  isComplete: false,
  drillReps: 0,
  remainingCharacters: [],
};
let currentNavigationButtons = {
  previous: null,
  next: null,
};

function getToday() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

function getDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateInput(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, days) {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
}

function getWeekStart(date) {
  const weekStart = new Date(date);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  return weekStart;
}

function getWeekKey(date) {
  return getDateInputValue(getWeekStart(date));
}

function getNextWeekStart(date) {
  return addDays(getWeekStart(date), 7);
}

function normalizeCharacters(rawValue) {
  return Array.from(
    new Set(
      (rawValue || "")
        .replace(/\s+/g, "")
        .split("")
        .filter((character) => character.trim())
    )
  ).join("");
}

function getDefaultState() {
  return {
    settings: {
      pool: DEFAULT_POOL,
      dailyCount: DEFAULT_DAILY_COUNT,
      startDate: getDateInputValue(getToday()),
    },
    practiceViewMode: "daily",
    weeklyPlans: {},
    dailyOverrides: {},
    dictationStats: {},
    completions: {},
    practiceLog: {},
    awards: {},
    seenAwardBursts: {},
    voiceEnabled: true,
  };
}

function loadState() {
  const fallback = getDefaultState();

  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved) {
      return fallback;
    }

    return {
      settings: {
        pool: normalizeCharacters(saved.settings?.pool) || fallback.settings.pool,
        dailyCount: saved.settings?.dailyCount === 2 ? 2 : 3,
        startDate: typeof saved.settings?.startDate === "string" && saved.settings.startDate
          ? saved.settings.startDate
          : fallback.settings.startDate,
      },
      practiceViewMode: saved.practiceViewMode === "full" ? "full" : "daily",
      weeklyPlans: typeof saved.weeklyPlans === "object" && saved.weeklyPlans ? saved.weeklyPlans : {},
      dailyOverrides: typeof saved.dailyOverrides === "object" && saved.dailyOverrides ? saved.dailyOverrides : {},
      dictationStats: typeof saved.dictationStats === "object" && saved.dictationStats ? saved.dictationStats : {},
      completions: typeof saved.completions === "object" && saved.completions ? saved.completions : {},
      practiceLog: typeof saved.practiceLog === "object" && saved.practiceLog ? saved.practiceLog : {},
      awards: typeof saved.awards === "object" && saved.awards ? saved.awards : {},
      seenAwardBursts: typeof saved.seenAwardBursts === "object" && saved.seenAwardBursts ? saved.seenAwardBursts : {},
      voiceEnabled: saved.voiceEnabled !== false,
    };
  } catch (error) {
    return fallback;
  }
}

function persistState() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

function readSettingsFromForm() {
  return {
    pool: normalizeCharacters(characterPoolInput.value) || DEFAULT_POOL,
    dailyCount: Number(dailyCountSelect.value) === 2 ? 2 : 3,
    startDate: startDateInput.value || getDateInputValue(getToday()),
  };
}

function fillSettingsForm(settings) {
  characterPoolInput.value = settings.pool;
  dailyCountSelect.value = String(settings.dailyCount);
  startDateInput.value = settings.startDate;
}

function formatDisplayDate(date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 星期${"日一二三四五六"[date.getDay()]}`;
}

function getCharDataKey(character) {
  return `${CHAR_DATA_PREFIX}${character}`;
}

function getCharMetaKey(character) {
  return `${getCharDataKey(character)}:meta`;
}

async function loadCharacterData(character) {
  const storageKey = getCharDataKey(character);
  const cached = window.localStorage.getItem(storageKey);
  if (cached) {
    return JSON.parse(cached);
  }

  const response = await fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encodeURIComponent(character)}.json`);
  if (!response.ok) {
    throw new Error(`无法加载 ${character} 的笔顺数据`);
  }

  const data = await response.json();
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(data));
  } catch (error) {
    // Ignore storage quota errors and keep the current session working.
  }
  return data;
}

async function getCharacterStrokeCount(character) {
  const metaKey = getCharMetaKey(character);
  const cached = window.localStorage.getItem(metaKey);
  if (cached) {
    return Number(cached) || 0;
  }

  const data = await loadCharacterData(character);
  const strokeCount = Array.isArray(data?.strokes) ? data.strokes.length : 0;
  try {
    window.localStorage.setItem(metaKey, String(strokeCount));
  } catch (error) {
    // Ignore storage quota errors and keep the current session working.
  }
  return strokeCount;
}

function prefetchCharacterData(characters) {
  characters.forEach((character) => {
    loadCharacterData(character).catch(() => {
      // Best-effort cache warm-up for offline usage.
    });
  });
}

function getAllPlannedCharacters(settings) {
  const merged = [
    settings.pool,
    ...Object.values(appState.weeklyPlans || {}),
  ].join("");

  return normalizeCharacters(merged).split("");
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  const isSecure =
    window.location.protocol === "https:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  if (!isSecure) {
    return;
  }

  navigator.serviceWorker.register("./service-worker.js").catch(() => {
    // Ignore registration failures and continue as a normal web page.
  });
}

function showButtonFeedback(button, label) {
  const original = button.dataset.label || button.textContent;
  button.dataset.label = original;
  button.textContent = label;
  window.setTimeout(() => {
    button.textContent = original;
  }, 900);
}

function speakFeedback(text) {
  if (!appState.voiceEnabled || !("speechSynthesis" in window)) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = 0.82;
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice = voices.find((voice) =>
    /zh|cmn/i.test(voice.lang) && /ting|mei-jia|sin-ji|xiaoxiao|female|女/i.test(voice.name)
  ) || voices.find((voice) => /zh|cmn/i.test(voice.lang));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  window.speechSynthesis.speak(utterance);
}

function createFreehandOverlay(canvas, container) {
  const context = canvas.getContext("2d");
  const pointers = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));

    if (canvas.width !== width || canvas.height !== height) {
      const previousCanvas = document.createElement("canvas");
      previousCanvas.width = canvas.width;
      previousCanvas.height = canvas.height;
      const previousContext = previousCanvas.getContext("2d");
      previousContext.drawImage(canvas, 0, 0);
      canvas.width = width;
      canvas.height = height;
      if (previousCanvas.width > 0 && previousCanvas.height > 0) {
        context.drawImage(previousCanvas, 0, 0, width, height);
      }
    }

    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "rgba(47, 36, 27, 0.92)";
    context.fillStyle = "rgba(47, 36, 27, 0.92)";
  }

  function strokeWidth(event) {
    if (event.pointerType === "pen" && event.pressure) {
      return 4 + event.pressure * 12;
    }

    return 8;
  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
      width: strokeWidth(event),
    };
  }

  function start(event) {
    if (!dictationWriter) {
      return;
    }

    dictationState.hasStarted = true;
    const point = getPoint(event);
    context.beginPath();
    context.arc(point.x, point.y, point.width / 2, 0, Math.PI * 2);
    context.fill();
    pointers.set(event.pointerId, point);
  }

  function move(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    const lastPoint = pointers.get(event.pointerId);
    const point = getPoint(event);
    context.beginPath();
    context.lineWidth = point.width;
    context.moveTo(lastPoint.x, lastPoint.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    pointers.set(event.pointerId, point);
  }

  function end(event) {
    pointers.delete(event.pointerId);
  }

  resize();
  container.addEventListener("pointerdown", start);
  container.addEventListener("pointermove", move);
  container.addEventListener("pointerup", end);
  container.addEventListener("pointercancel", end);
  window.addEventListener("resize", resize);

  return {
    clear() {
      context.clearRect(0, 0, canvas.width, canvas.height);
    },
    dispose() {
      container.removeEventListener("pointerdown", start);
      container.removeEventListener("pointermove", move);
      container.removeEventListener("pointerup", end);
      container.removeEventListener("pointercancel", end);
      window.removeEventListener("resize", resize);
    },
  };
}

function speakCharacterPrompt(character) {
  speakFeedback(`请写 ${character}`);
}

function renderVoiceToggle() {
  voiceToggleButton.classList.toggle("off", !appState.voiceEnabled);
  voiceToggleButton.setAttribute("aria-label", appState.voiceEnabled ? "关声音" : "开声音");
  voiceToggleButton.setAttribute("title", appState.voiceEnabled ? "关声音" : "开声音");
}

function getPreviewDate() {
  return addDays(getToday(), previewOffset);
}

function getDayDifference(startDateString, targetDate) {
  const startDate = parseDateInput(startDateString);
  startDate.setHours(0, 0, 0, 0);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((targetDate - startDate) / millisecondsPerDay);
}

function getPlanPoolForDate(settings, date) {
  const weekKey = getWeekKey(date);
  return normalizeCharacters(appState.weeklyPlans[weekKey]) || settings.pool;
}

function getOverrideCharactersForDate(date, count) {
  const override = normalizeCharacters(appState.dailyOverrides?.[getCompletionKey(date)]);
  if (!override) {
    return [];
  }

  return override.split("").slice(0, count);
}

function getFullPoolCharactersForDate(settings, date) {
  return getPlanPoolForDate(settings, date).split("");
}

function getDictationStat(character) {
  return appState.dictationStats?.[character] || { correctCount: 0, mastered: false };
}

function isCharacterMastered(character) {
  return Boolean(getDictationStat(character).mastered);
}

function markDictationCorrect(character) {
  const current = getDictationStat(character);
  const nextCount = current.correctCount + 1;
  const mastered = nextCount >= 3;

  appState.dictationStats[character] = {
    correctCount: nextCount,
    mastered,
  };
  persistState();

  return appState.dictationStats[character];
}

function getActiveDictationPool(settings, date) {
  return getFullPoolCharactersForDate(settings, date).filter((character) => !isCharacterMastered(character));
}

function refillDictationQueue(settings, date) {
  dictationState.remainingCharacters = getActiveDictationPool(settings, date);
}

function pullNextDictationCharacter(settings, date) {
  const activePool = getActiveDictationPool(settings, date);
  if (activePool.length === 0) {
    dictationState.remainingCharacters = [];
    return "";
  }

  dictationState.remainingCharacters = dictationState.remainingCharacters.filter((character) =>
    activePool.includes(character)
  );

  if (dictationState.remainingCharacters.length === 0) {
    refillDictationQueue(settings, date);
  }

  return dictationState.remainingCharacters.shift() || "";
}

function getCharactersForDate(settings, date) {
  const overrideCharacters = getOverrideCharactersForDate(date, settings.dailyCount);
  if (overrideCharacters.length > 0) {
    return overrideCharacters;
  }

  const pool = getPlanPoolForDate(settings, date).split("");
  const count = Math.min(settings.dailyCount, pool.length);
  const dayIndex = getDayDifference(settings.startDate, date);

  if (pool.length === 0) {
    return [];
  }

  const startIndex = ((dayIndex * count) % pool.length + pool.length) % pool.length;

  return Array.from({ length: count }, (_, index) => pool[(startIndex + index) % pool.length]);
}

function getPracticeCharactersForDate(settings, date) {
  if (appState.practiceViewMode === "full") {
    return getFullPoolCharactersForDate(settings, date);
  }

  return getCharactersForDate(settings, date);
}

function renderPracticeModeButtons() {
  useDailyModeButton.classList.toggle("active-mode", appState.practiceViewMode === "daily");
  useFullPoolModeButton.classList.toggle("active-mode", appState.practiceViewMode === "full");
}

function renderTodaySummary(characters) {
  todayCharactersElement.innerHTML = "";
  const previewDate = getPreviewDate();

  characters.forEach((character, index) => {
    const pill = document.createElement("button");
    const glyph = document.createElement("strong");
    const label = document.createElement("span");

    pill.className = "today-pill";
    pill.type = "button";
    pill.setAttribute("aria-label", `${character}`);
    if (index === characterIndex) {
      pill.classList.add("active");
    }
    glyph.textContent = character;
    const repetitions = getPracticeCount(previewDate, index);
    label.textContent = repetitions > 0 ? `${repetitions}/${REQUIRED_PRACTICE_REPS} 遍` : `第 ${index + 1} 个`;

    pill.addEventListener("click", () => {
      characterIndex = index;
      render();
    });

    pill.append(glyph, label);
    todayCharactersElement.appendChild(pill);
  });

  todayCharactersElement.appendChild(completeTodayButton);
}

function renderPracticeCards(characters) {
  canvasControllers.forEach((controller) => controller.dispose());
  canvasControllers = [];
  if (strokeDemoController) {
    strokeDemoController.dispose();
    strokeDemoController = null;
  }
  practiceGridElement.innerHTML = "";

  if (characters.length === 0) {
    practiceGridElement.textContent = "今天还没排字。";
    return;
  }

  const safeIndex = Math.min(characterIndex, characters.length - 1);
  const character = characters[safeIndex];
  const fragment = practiceCardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".practice-card");
  const indexElement = fragment.querySelector(".card-index");
  const guideElement = fragment.querySelector(".guide-character");
  const canvasElement = fragment.querySelector(".practice-canvas");
  const clearButton = fragment.querySelector(".clear-canvas");
  const toggleGuideButton = fragment.querySelector(".toggle-guide");
  const previousCharacterButton = fragment.querySelector(".card-previous-character");
  const nextCharacterButton = fragment.querySelector(".card-next-character");
  const strokeDemoElement = fragment.querySelector(".stroke-demo-canvas");
  const playStrokesButton = fragment.querySelector(".play-strokes");
  const replayStrokesButton = fragment.querySelector(".replay-strokes");
  const closeStrokesButton = fragment.querySelector(".close-strokes");
  const strokeDemoStage = fragment.querySelector(".stroke-demo-stage");
  const strokeDemoBlock = fragment.querySelector(".stroke-demo");
  let guideHidden = false;

  indexElement.textContent = `第 ${safeIndex + 1} 个字 · 共 ${characters.length} 个`;
  guideElement.textContent = character;

  toggleGuideButton.addEventListener("click", () => {
    guideHidden = card.classList.toggle("hide-guide");
    toggleGuideButton.textContent = guideHidden ? "看范字" : "藏范字";
  });

  practiceGridElement.appendChild(fragment);

  const controller = createPracticeCanvas(canvasElement, {
    character,
    date: getPreviewDate(),
    index: safeIndex,
    isGuideHidden() {
      return guideHidden;
    },
    onAutoComplete() {
      renderTodaySummary(characters);
      updateCompleteButton(getPreviewDate());
    },
  });
  clearButton.addEventListener("click", () => controller.clear());
  canvasControllers.push(controller);

  previousCharacterButton.addEventListener("click", () => {
    if (characterIndex > 0) {
      characterIndex -= 1;
      render();
    }
  });

  nextCharacterButton.addEventListener("click", () => {
    if (characterIndex < characters.length - 1) {
      characterIndex += 1;
      render();
    }
  });

  currentNavigationButtons = {
    previous: previousCharacterButton,
    next: nextCharacterButton,
  };

  strokeDemoController = createStrokeDemo(
    character,
    strokeDemoBlock,
    strokeDemoStage,
    strokeDemoElement,
    playStrokesButton,
    replayStrokesButton,
    closeStrokesButton
  );
}

function updateCharacterNavigation(characters) {
  const hasCharacters = characters.length > 0;
  if (!currentNavigationButtons.previous || !currentNavigationButtons.next) {
    return;
  }

  currentNavigationButtons.previous.disabled = !hasCharacters || characterIndex <= 0;
  currentNavigationButtons.next.disabled = !hasCharacters || characterIndex >= characters.length - 1;
}

function getCompletionKey(date) {
  return getDateInputValue(date);
}

function getPracticeCount(date, index) {
  const dateKey = getCompletionKey(date);
  return appState.practiceLog[dateKey]?.[index]?.repetitions || 0;
}

function markCharacterPracticed(date, index, character) {
  const dateKey = getCompletionKey(date);
  if (!appState.practiceLog[dateKey]) {
    appState.practiceLog[dateKey] = {};
  }

  if (!appState.practiceLog[dateKey][index]) {
    appState.practiceLog[dateKey][index] = {
      character,
      repetitions: 0,
    };
  }

  appState.practiceLog[dateKey][index].character = character;
  appState.practiceLog[dateKey][index].repetitions += 1;
  persistState();
}

function getUnpracticedCharacters(date, characters) {
  return characters.filter((character, index) => getPracticeCount(date, index) < REQUIRED_PRACTICE_REPS);
}

function isDateCompleted(date) {
  return Boolean(appState.completions[getCompletionKey(date)]);
}

function getWeekDates(date) {
  const start = getWeekStart(date);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

function renderWeekTracker(settings, date) {
  const weekDates = getWeekDates(date);
  const todayKey = getCompletionKey(getToday());
  const completedCount = weekDates.filter((item) => isDateCompleted(item)).length;

  weekProgressElement.textContent = `${completedCount} / 7`;
  weekTrackerElement.innerHTML = "";

  weekDates.forEach((weekDate) => {
    const item = document.createElement("div");
    const name = document.createElement("span");
    const chars = document.createElement("span");
    const state = document.createElement("span");
    const dayChars = getCharactersForDate(settings, weekDate).join("");
    const completed = isDateCompleted(weekDate);
    const dateKey = getCompletionKey(weekDate);

    item.className = "week-day";
    if (dateKey === todayKey) {
      item.classList.add("today");
    }
    if (completed) {
      item.classList.add("done");
    }

    name.className = "week-day-name";
    name.textContent = WEEKDAY_LABELS[weekDate.getDay()];

    chars.className = "week-day-chars";
    chars.textContent = dayChars || "未安排";

    state.className = "week-day-state";
    state.textContent = completed ? "已完成" : "未完成";

    item.append(name, chars, state);
    weekTrackerElement.appendChild(item);
  });
}

function calculateStreak() {
  let streak = 0;
  let cursor = getToday();

  while (isDateCompleted(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

function getStreakMessage(streak) {
  if (streak === 3) {
    return "连着三天啦，真不错";
  }

  if (streak === 5) {
    return "五天连上啦，你真能坚持";
  }

  if (streak === 7) {
    return "七天连上啦，太棒啦";
  }

  return "";
}

function hasAward(awardId) {
  return Boolean(appState.awards?.[awardId]);
}

function unlockAward(awardId, earnedAt = getDateInputValue(getToday())) {
  if (hasAward(awardId)) {
    return false;
  }

  appState.awards[awardId] = { earnedAt };
  persistState();
  return true;
}

function renderAwards() {
  awardShelfElement.innerHTML = "";

  if (!hasAward(STREAK_AWARD_ID)) {
    return;
  }

  const chip = document.createElement("div");
  const medal = document.createElement("span");
  const label = document.createElement("span");

  chip.className = "award-chip";
  medal.className = "award-medal";
  medal.setAttribute("aria-hidden", "true");
  label.textContent = "七天奖章";

  chip.append(medal, label);
  awardShelfElement.appendChild(chip);
}

function showAwardBurstIfNeeded() {
  if (!hasAward(STREAK_AWARD_ID) || appState.seenAwardBursts?.[STREAK_AWARD_ID]) {
    awardBurstElement.classList.add("hidden");
    return;
  }

  awardBurstElement.classList.remove("hidden");
}

function hideAwardBurst() {
  awardBurstElement.classList.add("hidden");
  appState.seenAwardBursts[STREAK_AWARD_ID] = true;
  persistState();
}

function renderPlannerCaption() {
  const nextWeekStart = getNextWeekStart(getToday());
  plannerCaptionElement.textContent = `周日可以提前保存从 ${formatDisplayDate(nextWeekStart)} 开始这一周的字库。`;
}

function fillWeeklyPlanner() {
  const nextWeekKey = getWeekKey(getNextWeekStart(getToday()));
  weeklyPoolInput.value = appState.weeklyPlans[nextWeekKey] || "";
}

function renderDailyOverrideEditor() {
  const date = getPreviewDate();
  const dateKey = getCompletionKey(date);
  const labelPrefix = previewOffset === 0 ? "今天练这几个字" : "这一天练这几个字";
  dailyOverrideLabel.textContent = labelPrefix;
  dailyOverrideInput.value = appState.dailyOverrides?.[dateKey] || "";
  dailyOverrideInput.placeholder = appState.settings.dailyCount === 2 ? "例如：人山" : "例如：人山水";
}

function updateCompleteButton(date) {
  const isToday = getCompletionKey(date) === getCompletionKey(getToday());
  const completed = isDateCompleted(getToday());

  completeTodayButton.disabled = !isToday;
  completeTodayButton.classList.toggle("completed", completed);
  completeTodayButton.textContent = completed ? "已打卡" : "打卡";
  completeTodayButton.setAttribute("aria-label", completed ? "取消打卡" : "打卡");
}

function render() {
  const settings = appState.settings;
  const date = getPreviewDate();
  const dailyCharacters = getCharactersForDate(settings, date);
  const practiceCharacters = getPracticeCharactersForDate(settings, date);

  characterIndex = Math.max(0, Math.min(characterIndex, Math.max(0, practiceCharacters.length - 1)));

  todayDateElement.textContent = `今日练习 · ${formatDisplayDate(date)}`;
  streakCountElement.textContent = `${calculateStreak()} 天`;

  renderPlannerCaption();
  renderVoiceToggle();
  renderAwards();
  showAwardBurstIfNeeded();
  renderPracticeModeButtons();
  fillWeeklyPlanner();
  renderDailyOverrideEditor();
  renderTodaySummary(dailyCharacters);
  renderPracticeCards(practiceCharacters);
  updateCharacterNavigation(practiceCharacters);
  renderWeekTracker(settings, date);
  updateCompleteButton(date);
  prefetchCharacterData(practiceCharacters);
  prefetchCharacterData(getAllPlannedCharacters(settings));
}

function resizeCanvas(canvas, context) {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));

  if (canvas.width !== width || canvas.height !== height) {
    const previousCanvas = document.createElement("canvas");
    previousCanvas.width = canvas.width;
    previousCanvas.height = canvas.height;
    const previousContext = previousCanvas.getContext("2d");
    previousContext.drawImage(canvas, 0, 0);

    canvas.width = width;
    canvas.height = height;
    if (previousCanvas.width > 0 && previousCanvas.height > 0) {
      context.drawImage(previousCanvas, 0, 0, width, height);
    }
  }

  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#2f241b";
}

function createPracticeCanvas(canvas, options = {}) {
  const context = canvas.getContext("2d");
  const pointers = new Map();
  let strokeAttempts = 0;
  let completed = false;
  let pendingAutoComplete = false;

  function getAutoCountThreshold(strokeCount) {
    if (typeof options.getThreshold === "function") {
      return options.getThreshold(strokeCount);
    }

    return Math.max(2, strokeCount);
  }

  function resetAttemptCounter() {
    strokeAttempts = 0;
    completed = false;
  }

  function clear() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    resetAttemptCounter();
  }

  function finishAutoComplete() {
    const allowAutoCount = typeof options.shouldAutoCount === "function"
      ? options.shouldAutoCount()
      : getCompletionKey(options.date || getToday()) === getCompletionKey(getToday());

    if (!allowAutoCount || completed || !pendingAutoComplete) {
      return;
    }

    completed = true;
    pendingAutoComplete = false;
    markCharacterPracticed(options.date, options.index, options.character);
    const repetitions = getPracticeCount(options.date, options.index);

    window.setTimeout(() => {
      if (options.clearAfterComplete) {
        clear();
      }
      if (repetitions < REQUIRED_PRACTICE_REPS) {
        speakFeedback("真棒，再写一遍");
      } else if (repetitions === REQUIRED_PRACTICE_REPS && typeof options.isGuideHidden === "function" && !options.isGuideHidden()) {
        speakFeedback("真棒，试试藏起范字");
      } else {
        speakFeedback("真棒，再试一次也很好");
      }
      if (typeof options.onAutoComplete === "function") {
        options.onAutoComplete();
      }
    }, 280);
  }

  function strokeWidth(event) {
    if (event.pointerType === "pen" && event.pressure) {
      return 5 + event.pressure * 16;
    }

    return 10;
  }

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
      width: strokeWidth(event),
    };
  }

  function startStroke(event) {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    strokeAttempts += 1;
    const point = getPoint(event);
    context.beginPath();
    context.arc(point.x, point.y, point.width / 2, 0, Math.PI * 2);
    context.fillStyle = "#2f241b";
    context.fill();
    pointers.set(event.pointerId, point);

    const allowAutoCount = typeof options.shouldAutoCount === "function"
      ? options.shouldAutoCount()
      : getCompletionKey(options.date || getToday()) === getCompletionKey(getToday());

    if (!allowAutoCount || completed) {
      return;
    }

    getCharacterStrokeCount(options.character)
      .then((strokeCount) => {
        const threshold = getAutoCountThreshold(strokeCount);
        if (strokeAttempts >= threshold && !completed) {
          pendingAutoComplete = true;
        }
      })
      .catch(() => {
        // If metadata fails to load, keep the canvas usable without auto-counting.
      });
  }

  function moveStroke(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    event.preventDefault();
    const lastPoint = pointers.get(event.pointerId);
    const point = getPoint(event);

    context.beginPath();
    context.lineWidth = point.width;
    context.moveTo(lastPoint.x, lastPoint.y);
    context.lineTo(point.x, point.y);
    context.stroke();

    pointers.set(event.pointerId, point);
  }

  function endStroke(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    event.preventDefault();
    pointers.delete(event.pointerId);

    if (pointers.size === 0) {
      finishAutoComplete();
    }
  }

  function handleResize() {
    resizeCanvas(canvas, context);
  }

  resizeCanvas(canvas, context);

  canvas.addEventListener("pointerdown", startStroke);
  canvas.addEventListener("pointermove", moveStroke);
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);
  window.addEventListener("resize", handleResize);

  return {
    clear,
    dispose() {
      canvas.removeEventListener("pointerdown", startStroke);
      canvas.removeEventListener("pointermove", moveStroke);
      canvas.removeEventListener("pointerup", endStroke);
      canvas.removeEventListener("pointercancel", endStroke);
      window.removeEventListener("resize", handleResize);
    },
  };
}

function updateDictationStatus(text) {
  dictationStatusElement.textContent = text;
}

function clearDictationWriter() {
  if (dictationWriter) {
    dictationWriter.cancelQuiz();
    dictationWriter = null;
  }
  dictationQuizElement.innerHTML = "";
  dictationState.mistakeCount = 0;
  dictationState.hasStarted = false;
  dictationState.isComplete = false;
  if (dictationInkController) {
    dictationInkController.clear();
  }
}

function resetDictationDrill() {
  dictationState.drillReps = 0;
  dictationDrillElement.classList.add("hidden");
  dictationDrillCharacterElement.textContent = "";
  dictationDrillLabelElement.textContent = "";
  if (dictationDrillController) {
    dictationDrillController.dispose();
    dictationDrillController = null;
  }
}

function renderDictationDrillProgress() {
  dictationDrillLabelElement.textContent = `写错了。${dictationState.target} 再练 ${DICTATION_DRILL_REPS} 遍：${dictationState.drillReps}/${DICTATION_DRILL_REPS}`;
}

function startDictationDrill(character) {
  dictationState.target = character;
  dictationState.drillReps = 0;
  dictationDrillCharacterElement.textContent = character;
  renderDictationDrillProgress();
  dictationDrillElement.classList.remove("hidden");
  if (dictationDrillController) {
    dictationDrillController.dispose();
  }

  dictationDrillController = createPracticeCanvas(dictationDrillCanvas, {
    character,
    shouldAutoCount() {
      return Boolean(dictationState.target) && dictationState.drillReps < DICTATION_DRILL_REPS;
    },
    getThreshold(strokeCount) {
      return Math.max(2, Math.ceil(strokeCount * 0.7));
    },
    clearAfterComplete: true,
    onAutoComplete() {
      dictationState.drillReps += 1;
      renderDictationDrillProgress();
      if (dictationState.drillReps >= DICTATION_DRILL_REPS) {
        speakFeedback("五遍练完啦");
      }
    },
  });
  speakFeedback("写错了，再练五遍");
}

function restartDictationQuiz() {
  if (!dictationState.target || typeof window.HanziWriter === "undefined") {
    return;
  }

  clearDictationWriter();
  dictationWriter = window.HanziWriter.create(dictationQuizElement, dictationState.target, {
    width: 320,
    height: 320,
    padding: 16,
    showCharacter: false,
    showOutline: false,
    strokeColor: "rgba(120, 106, 96, 0)",
    drawingColor: "#2f241b",
    highlightColor: "rgba(120, 106, 96, 0)",
    leniency: 1.1,
    showHintAfterMisses: 999,
    charDataLoader: (char, onLoad, onError) => {
      loadCharacterData(char).then(onLoad).catch(onError);
    },
  });

  dictationWriter.quiz({
    leniency: 1.1,
    showHintAfterMisses: 1,
    onMistake() {
      dictationState.mistakeCount += 1;
    },
    onComplete(summaryData = {}) {
      dictationState.isComplete = true;
      dictationState.mistakeCount = summaryData.totalMistakes || dictationState.mistakeCount;
      updateDictationStatus("写完了，点检查。");
    },
  });
}

function checkDictationResult() {
  if (!dictationState.target) {
    updateDictationStatus("先出一个字。");
    return;
  }

  if (!dictationState.hasStarted) {
    updateDictationStatus("先写一写。");
    return;
  }

  if (!dictationState.isComplete) {
    updateDictationStatus("先写完，再点检查。");
    return;
  }

  if (dictationState.mistakeCount > 0) {
    updateDictationStatus(`这个字还要再练练：${dictationState.target}`);
    if (dictationWriter) {
      dictationWriter.cancelQuiz();
    }
    startDictationDrill(dictationState.target);
    return;
  }

  dictationDrillElement.classList.add("hidden");
  const stat = markDictationCorrect(dictationState.target);
  if (stat.mastered) {
    updateDictationStatus(`对啦：${dictationState.target}，这个字已会了。`);
    speakFeedback("对，这个字会了");
  } else {
    updateDictationStatus(`对啦：${dictationState.target}。已对 ${stat.correctCount} 次。`);
    speakFeedback("对");
  }
}

function startDictation() {
  const target = pullNextDictationCharacter(appState.settings, getPreviewDate());

  if (!target) {
    const fullPool = getFullPoolCharactersForDate(appState.settings, getPreviewDate());
    updateDictationStatus(fullPool.length > 0 ? "这套字都标记为已会了。" : "字库里还没有字。");
    return;
  }

  dictationState.target = target;
  resetDictationDrill();
  updateDictationStatus("听一听，写下来。");
  restartDictationQuiz();
  speakCharacterPrompt(target);
}

function resetDictationQueue() {
  dictationState.remainingCharacters = [];
}

function createStrokeDemo(character, block, stage, container, playButton, replayButton, closeButton) {
  if (typeof window.HanziWriter === "undefined") {
    container.textContent = "笔顺没打开";
    playButton.disabled = true;
    return {
      dispose() {},
    };
  }

  container.innerHTML = "";

  const writer = window.HanziWriter.create(container, character, {
    width: 180,
    height: 180,
    padding: 12,
    delayBetweenStrokes: 220,
    strokeAnimationSpeed: 1.1,
    strokeColor: "#8f4632",
    outlineColor: "rgba(132, 53, 33, 0.22)",
    radicalColor: "#bb5a3c",
    showCharacter: false,
    showOutline: true,
    charDataLoader: (char, onLoad, onError) => {
      loadCharacterData(char).then(onLoad).catch(onError);
    },
  });

  function syncButtons(isOpen) {
    playButton.classList.toggle("hidden-action", isOpen);
    replayButton.classList.toggle("hidden-action", !isOpen);
    closeButton.classList.toggle("hidden-action", !isOpen);
  }

  const play = () => {
    block.classList.remove("collapsed");
    stage.classList.remove("hidden");
    writer.cancelQuiz();
    writer.hideCharacter();
    writer.animateCharacter();
    syncButtons(true);
  };

  const close = () => {
    stage.classList.add("hidden");
    block.classList.add("collapsed");
    writer.cancelQuiz();
    syncButtons(false);
  };

  playButton.disabled = false;
  block.classList.add("collapsed");
  syncButtons(false);
  playButton.addEventListener("click", play);
  replayButton.addEventListener("click", play);
  closeButton.addEventListener("click", close);

  return {
    dispose() {
      playButton.removeEventListener("click", play);
      replayButton.removeEventListener("click", play);
      closeButton.removeEventListener("click", close);
      container.innerHTML = "";
    },
  };
}

function saveSettings() {
  appState.settings = readSettingsFromForm();
  previewOffset = 0;
  characterIndex = 0;
  resetDictationQueue();
  persistState();
  render();
  showButtonFeedback(saveSettingsButton, "已保存");
}

function saveDailyOverride() {
  const date = getPreviewDate();
  const dateKey = getCompletionKey(date);
  const count = appState.settings.dailyCount;
  const normalized = normalizeCharacters(dailyOverrideInput.value);
  const trimmed = normalized.slice(0, count);

  if (trimmed) {
    appState.dailyOverrides[dateKey] = trimmed;
  } else {
    delete appState.dailyOverrides[dateKey];
  }

  characterIndex = 0;
  resetDictationQueue();
  persistState();
  render();
  showButtonFeedback(saveDailyOverrideButton, "已更新");
}

function saveNextWeekPlan() {
  const normalized = normalizeCharacters(weeklyPoolInput.value);
  const nextWeekKey = getWeekKey(getNextWeekStart(getToday()));

  if (normalized) {
    appState.weeklyPlans[nextWeekKey] = normalized;
  } else {
    delete appState.weeklyPlans[nextWeekKey];
  }

  resetDictationQueue();
  persistState();
  render();
  showButtonFeedback(saveNextWeekButton, "已保存");
}

function resetTodayPractice() {
  const todayKey = getCompletionKey(getToday());
  delete appState.practiceLog[todayKey];
  delete appState.completions[todayKey];
  persistState();
  characterIndex = 0;
  render();
  showButtonFeedback(resetTodayButton, "已清空");
}

function completeToday() {
  const todayKey = getCompletionKey(getToday());
  const todayCharacters = getCharactersForDate(appState.settings, getToday());

  if (appState.completions[todayKey]) {
    delete appState.completions[todayKey];
    persistState();
    render();
    speakFeedback("今天再练练");
    return;
  }

  const missingCharacters = getUnpracticedCharacters(getToday(), todayCharacters);
  if (missingCharacters.length > 0) {
    speakFeedback("已经开始练啦，再写几遍");
    window.alert(`你已经开始练啦。再写几遍：${missingCharacters.join("、")}。`);
    return;
  }

  appState.completions[todayKey] = true;
  persistState();
  const streak = calculateStreak();
  const unlockedAward = streak >= 7 && unlockAward(STREAK_AWARD_ID, todayKey);
  render();
  const streakMessage = getStreakMessage(streak);
  speakFeedback(unlockedAward ? "七天奖章到手啦" : (streakMessage || "今天完成啦"));
}

function initialize() {
  registerServiceWorker();
  fillSettingsForm(appState.settings);
  dictationInkController = createFreehandOverlay(dictationInkCanvas, dictationQuizElement);
  render();

  saveSettingsButton.addEventListener("click", saveSettings);
  saveDailyOverrideButton.addEventListener("click", saveDailyOverride);
  saveNextWeekButton.addEventListener("click", saveNextWeekPlan);
  startDictationButton.addEventListener("click", startDictation);
  repeatDictationButton.addEventListener("click", () => {
    if (dictationState.target) {
      speakCharacterPrompt(dictationState.target);
    }
  });
  checkDictationButton.addEventListener("click", checkDictationResult);
  resetDictationButton.addEventListener("click", () => {
    if (dictationState.target) {
      updateDictationStatus("重写一次。");
      restartDictationQuiz();
    }
  });
  dictationDrillClearButton.addEventListener("click", () => {
    if (dictationDrillController) {
      dictationDrillController.clear();
    }
  });
  useDailyModeButton.addEventListener("click", () => {
    appState.practiceViewMode = "daily";
    characterIndex = 0;
    resetDictationQueue();
    persistState();
    render();
  });
  useFullPoolModeButton.addEventListener("click", () => {
    appState.practiceViewMode = "full";
    characterIndex = 0;
    resetDictationQueue();
    persistState();
    render();
  });

  nextDayButton.addEventListener("click", () => {
    previewOffset += 1;
    characterIndex = 0;
    resetDictationQueue();
    render();
  });

  resetTodayButton.addEventListener("click", resetTodayPractice);
  completeTodayButton.addEventListener("click", completeToday);
  closeAwardBurstButton.addEventListener("click", hideAwardBurst);
  voiceToggleButton.addEventListener("click", () => {
    appState.voiceEnabled = !appState.voiceEnabled;
    persistState();
    renderVoiceToggle();
  });

  [characterPoolInput, dailyCountSelect, startDateInput].forEach((element) => {
    element.addEventListener("change", () => {
      appState.settings = readSettingsFromForm();
      characterIndex = 0;
      resetDictationQueue();
      render();
    });
  });
}

initialize();
