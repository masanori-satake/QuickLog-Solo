import {
    initDB,
    closeDatabase,
    getCurrentAppState,
    dbGet,
    dbGetByName,
    dbGetAll,
    dbCount,
    dbPut,
    dbAdd,
    dbDelete,
    dbClear,
    dbImportTransferredSettings,
    dbGetLogsByTimeRange,
    LOG_CLEANUP_THRESHOLD_MS,
    setDatabaseName,
    SETTING_KEY_SESSION_SYNC,
    STORE_LOGS,
    STORE_CATEGORIES,
    STORE_SETTINGS,
    STORE_ALARMS,
    SETTING_KEY_THEME,
    SETTING_KEY_FONT,
    SETTING_KEY_FONT_WEIGHT,
    SETTING_KEY_ANIMATION,
    SETTING_KEY_PAUSE_ANIMATION,
    SETTING_KEY_PAUSE_THEME,
    SETTING_KEY_ALWAYS_ON_TOP,
    SETTING_KEY_LANGUAGE,
    SETTING_KEY_REPORT_SETTINGS,
    SETTING_KEY_TIMER_HEIGHT,
    SETTING_KEY_CATEGORY_LAYOUT,
    SETTING_KEY_PAUSE_STATE,
    SETTING_KEY_PWA_SUPPORT,
} from '../shared/js/db.js';
import { backupManager } from './backup.js';
import { restoreManager } from './restore.js';
import { t, setLanguage, getLanguage, applyLanguage, detectBrowserLanguage } from '../shared/js/i18n.js';
import { renderQRCodeToCanvas } from '../shared/js/qr_code.js';
import {
    generate6DigitPin,
    encryptPayload,
    sendSettingsToPusher,
    fetchSettingsFromPusher,
    validatePinSyncTimestamp,
} from '../shared/js/pusher_sync.js';
import {
    formatDuration,
    formatLogDuration,
    startTaskLogic,
    stopTaskLogic,
    pauseTaskLogic,
    generateReport,
    calculateTagAggregation,
    updateHistoryStartTime,
    deleteHistoryItem,
    splitHistoryItem,
    calculateNextAlarmTime,
} from '../shared/js/logic.js';
import {
    SYSTEM_CATEGORY_IDLE,
    SYSTEM_CATEGORY_UNKNOWN,
    SYSTEM_CATEGORY_PAGE_BREAK,
    generateUUID,
    sanitizeRenderSpec,
    getSeasonalPauseDefaults,
    normalizeCategoryName,
    isValidCategoryName,
} from '../shared/js/utils.js';
import { AnimationEngine } from '../shared/js/animations.js';
import { saveAnimationBlob, initAnimationDB } from '../shared/js/idb_storage.js';
import {
    isSessionSyncEnabled,
    pullFromCloud,
    performInitialSync,
    clearCloudHistory,
    broadcastSync,
    setupBroadcastChannel,
    setAnimSyncProgressCallback,
} from '../shared/js/session_sync.js';
import { animations } from '../shared/js/animation_registry.js';
import { getCustomAnimationMetadataMap, setCustomAnimationMetadataMap } from '../shared/js/utils/storage.js';
import { ensureGoogleFontLoaded } from '../shared/js/font_utils.js';

// QuickLog-Solo: Main Application Entry

// CSS preload activation and FOUC prevention
(function initCssPreload() {
    const preloadLinks = document.querySelectorAll('link[data-preload-style]');
    let loaded = 0;
    const total = preloadLinks.length;

    function revealBody() {
        if (document.body) document.body.style.opacity = '1';
    }

    function onStyleLoaded() {
        if (++loaded >= total) revealBody();
    }

    preloadLinks.forEach(function (link) {
        link.onload = null;
        link.rel = 'stylesheet';
        if (link.sheet) {
            onStyleLoaded();
        } else {
            link.addEventListener('load', onStyleLoaded);
            link.addEventListener('error', onStyleLoaded);
        }
    });

    if (total === 0) {
        revealBody();
    } else {
        setTimeout(revealBody, 3000);
    }
})();

// Constants
const THEME_SYSTEM = 'system';

const URL_PARAM_TEST_CAT = 'test_cat';
const URL_PARAM_TEST_ELAPSED = 'test_elapsed';
const URL_PARAM_TEST_RESUMABLE = 'test_resumable';

const MAX_LOGS_DISPLAY = 100;
const TOAST_DURATION_MS = 2000;
const ITEMS_PER_PAGE = 16;

const EXCLUSION_PADDING_X = 4;
const EXCLUSION_PADDING_Y = 2;

const ID_SETTINGS_POPUP = 'settings-popup';
const ID_SETTINGS_TOGGLE = 'settings-toggle';
const ID_THEME_SELECT = 'theme-select';
const ID_FONT_SELECT = 'font-select';
const ID_FONT_WEIGHT_SELECT = 'font-weight-select';
const ID_ANIMATION_SELECT = 'animation-select';
const ID_PAUSE_ANIMATION_SELECT = 'pause-animation-select';
const ID_PAUSE_THEME_PALETTE = 'pause-theme-palette';
const ID_LANGUAGE_SELECT = 'language-select';
const ID_TIMER_HEIGHT_SELECT = 'timer-height-select';
const ID_CATEGORY_LAYOUT_SELECT = 'category-layout-select';
const ID_CATEGORY_LIST = 'category-list';
const ID_CATEGORY_PAGINATION = 'category-pagination';
const ID_LOG_LIST = 'log-list';
const ID_ELAPSED_TIME = 'elapsed-time';
const ID_STATUS_LABEL = 'status-label';
const ID_PAUSE_BTN = 'pause-btn';
const ID_END_BTN = 'end-btn';
const ID_CURRENT_TASK_DISPLAY = 'current-task-display';
const ID_TOAST = 'toast';

const ID_BACKUP_EXECUTE_BTN = 'backup-execute-btn';
const ID_BACKUP_CHANGE_DIR_BTN = 'backup-change-dir-btn';
const ID_BACKUP_LAST_TIME_DISPLAY = 'backup-last-time';
const ID_BACKUP_FILE_COUNT_DISPLAY = 'backup-file-count';
const ID_BACKUP_STATUS_INDICATOR = 'backup-status-indicator';

const ID_CONFIRM_MODAL = 'confirm-modal';
const ID_CONFIRM_MESSAGE = 'confirm-message';
const ID_CONFIRM_OK_BTN = 'confirm-ok-btn';
const ID_CONFIRM_CANCEL_BTN = 'confirm-cancel-btn';
const ID_VERSION_DISPLAY = 'version-display';
const ID_STATS_LOG_COUNT = 'stats-log-count';
const ID_STATS_CATEGORY_COUNT = 'stats-category-count';
const ID_ALARM_LIST = 'alarm-list';
const ID_BUSINESS_DAYS_CONTAINER = 'business-days-container';
const ID_CATEGORY_EDITOR_LIST = 'category-editor-list';
const ID_COPY_REPORT_BTN = 'copy-report-btn';
const ID_COPY_AGGREGATION_BTN = 'copy-aggregation-btn';
const ID_CATEGORY_SECTION = 'category-section';

const ID_DELETE_INITIALIZE_BTN = 'delete-initialize-btn';
const ID_SESSION_SYNC_TOGGLE = 'session-sync-toggle';
const ID_SYNC_STATUS_BADGE = 'sync-status-badge';

const CATEGORY_EDITOR_URL = 'https://masanori-satake.github.io/QuickLog-Solo/projects/category-editor/';
const ALARM_EDITOR_URL = 'https://masanori-satake.github.io/QuickLog-Solo/projects/alarm-editor/';

const ID_REPORT_MODAL = 'report-modal';
const ID_REPORT_PREVIEW = 'report-preview';
const ID_REPORT_DATE_TEXT = 'report-date-text';
const ID_REPORT_DATE_PREV = 'report-date-prev';
const ID_REPORT_DATE_NEXT = 'report-date-next';
const ID_REPORT_DATE_DISPLAY = 'report-date-display';
const ID_REPORT_CALENDAR_CONTAINER = 'report-calendar-container';
const ID_REPORT_FORMAT_SELECT = 'report-format-select';
const ID_REPORT_EMOJI_SELECT = 'report-emoji-select';
const ID_REPORT_ENDTIME_SELECT = 'report-endtime-select';
const ID_REPORT_DURATION_SELECT = 'report-duration-select';
const ID_REPORT_ADJUST_SELECT = 'report-adjust-select';
const ID_REPORT_COPY_CONFIRM_BTN = 'report-copy-confirm-btn';

const ID_TAG_AGGREGATION_MODAL = 'tag-aggregation-modal';
const ID_TAG_AGGREGATION_TABLE = 'tag-aggregation-table';
const ID_TAG_AGGREGATION_DATE_TEXT = 'tag-aggregation-date-text';
const ID_TAG_AGGREGATION_DATE_PREV = 'tag-aggregation-date-prev';
const ID_TAG_AGGREGATION_DATE_NEXT = 'tag-aggregation-date-next';
const ID_TAG_AGGREGATION_DATE_DISPLAY = 'tag-aggregation-date-display';
const ID_TAG_AGGREGATION_CALENDAR_CONTAINER = 'tag-aggregation-calendar-container';

/** @type {Object|null} Currently running task log entry. */
let activeTask = null;
/** @type {number|null} ID of the main timer interval. */
let timerInterval = null;
/** @type {number|null} Timeout ID for delayed sync execution. */
let syncTimeout = null;
/** @type {number} Current page index in the category list. */
let currentCategoryPage = 0;
/** @type {string} Current category layout ('2x8' or '2x4'). */
let currentCategoryLayout = '2x8';
/** @type {string} Current background animation ID. */
const initialSeasonalDefaults = getSeasonalPauseDefaults();
let currentAnimationType = 'digital_rain';
let currentPauseAnimation = initialSeasonalDefaults.pauseAnimation;
let currentPauseTheme = initialSeasonalDefaults.pauseTheme;
/** @type {string|null} JSON string of the last rendered category state for change detection. */
let lastCategoryRenderData = null;
/** @type {string|null} JSON string of the last rendered logs state for change detection. */
let lastLogsRenderData = null;
/** @type {string} Current custom animation specification hash for change detection. */
let currentCustomAnimSpecHash = '';
/** @type {Object|null} Instance of the animation engine. */
let animationEngine = null;
/** @type {string|null} Key identifying the currently active animation instance. */
let currentActiveAnimation = null;
/** @type {boolean} True if the app has completed initial setup. */
let isAppInitialized = false;
/** @type {Date} Currently selected date in the report modal. */
let reportSelectedDate = new Date();
/** @type {Date} Currently selected date in the tag aggregation modal. */
let tagAggregationSelectedDate = new Date();
/** @type {Set<number>} Timestamps (day start) of all dates containing logs. */
let reportLogDates = new Set();
/** @type {Object} User preferences for report generation. */
let reportSettings = {
    format: 'markdown',
    emoji: 'keep',
    endTime: 'none',
    duration: 'none',
    adjust: 'none',
};

let pipWindow = null;
let savedAppContainer = null;

const getEl = (id) =>
    (typeof document !== 'undefined' ? document.getElementById(id) : null) ||
    (pipWindow && pipWindow.document ? pipWindow.document.getElementById(id) : null);
const queryAll = (selector) => {
    const mainNodes =
        typeof document !== 'undefined' && document.querySelectorAll
            ? Array.from(document.querySelectorAll(selector))
            : [];
    const pipNodes =
        pipWindow && pipWindow.document && pipWindow.document.querySelectorAll
            ? Array.from(pipWindow.document.querySelectorAll(selector))
            : [];
    return [...mainNodes, ...pipNodes];
};
const getBody = () =>
    pipWindow && pipWindow.document && pipWindow.document.body ? pipWindow.document.body : document.body;
const applyToBodies = (fn) => {
    fn(document.body);
    if (pipWindow && pipWindow.document && pipWindow.document.body) {
        fn(pipWindow.document.body);
    }
};
const createEl = (tag) => document.createElement(tag);

/**
 * Copies text or HTML to the clipboard safely with fallback to execCommand.
 * @param {string} text
 * @param {boolean} [isHtml=false]
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text, isHtml = false) {
    const textToCopy = typeof text === 'string' ? text : String(text ?? '');
    if (!textToCopy && textToCopy !== '') return false;

    // 1. Try Clipboard API if available and secure context
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
        try {
            if (isHtml && typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard.write === 'function') {
                const htmlType = 'text/html';
                const plainType = 'text/plain';
                const blobHtml = new Blob([textToCopy], { type: htmlType });
                const blobPlain = new Blob([textToCopy], { type: plainType });
                const data = [
                    new ClipboardItem({
                        [htmlType]: blobHtml,
                        [plainType]: blobPlain,
                    }),
                ];
                await navigator.clipboard.write(data);
                return true;
            } else if (!isHtml && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(textToCopy);
                return true;
            }
        } catch (err) {
            console.warn('navigator.clipboard failed, attempting execCommand fallback:', err);
        }
    }

    // 2. Fallback: execCommand('copy') on a temporary element in the active document
    try {
        const targetDoc = (typeof getBody === 'function' && getBody() ? getBody().ownerDocument : null) || document;
        const activeBody = (typeof getBody === 'function' && getBody()) || targetDoc.body;
        if (!activeBody) return false;

        const textArea = targetDoc.createElement('textarea');
        textArea.value = textToCopy;
        textArea.style.position = 'fixed';
        textArea.style.top = '-9999px';
        textArea.style.left = '-9999px';
        textArea.style.opacity = '0';
        textArea.setAttribute('readonly', '');

        const previousActiveElement = targetDoc.activeElement;
        let htmlCopied = false;
        const onCopy = (event) => {
            if (!event.clipboardData) return;
            event.clipboardData.setData('text/html', textToCopy);
            event.clipboardData.setData('text/plain', textToCopy);
            event.preventDefault();
            htmlCopied = true;
        };

        try {
            activeBody.appendChild(textArea);
            textArea.focus();
            textArea.select();
            textArea.setSelectionRange(0, textArea.value.length);
            if (isHtml) targetDoc.addEventListener('copy', onCopy);

            const successful = targetDoc.execCommand('copy');
            return Boolean(successful && (!isHtml || htmlCopied));
        } finally {
            if (isHtml) targetDoc.removeEventListener('copy', onCopy);
            if (textArea.parentNode === activeBody) activeBody.removeChild(textArea);
            previousActiveElement?.focus();
        }
    } catch (fallbackErr) {
        console.error('execCommand fallback failed:', fallbackErr);
        return false;
    }
}

export function isPinWindowSupported() {
    return typeof window !== 'undefined' && 'documentPictureInPicture' in window && !!window.documentPictureInPicture;
}

export async function togglePinWindow() {
    if (!isPinWindowSupported()) return;
    if (pipWindow) {
        closePinWindow();
    } else {
        await openPinWindow();
    }
}

export async function openPinWindow() {
    if (!isPinWindowSupported() || pipWindow) return;

    try {
        const app = getEl('app');
        if (!app) return;
        savedAppContainer = app;

        pipWindow = await window.documentPictureInPicture.requestWindow({
            width: app.clientWidth || 360,
            height: app.clientHeight || 600,
        });

        const stylesheets = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
        stylesheets.forEach((stylesheet) => {
            if (stylesheet.tagName && stylesheet.tagName.toLowerCase() === 'link' && stylesheet.href) {
                const newLink =
                    typeof pipWindow.document.createElement === 'function'
                        ? pipWindow.document.createElement('link')
                        : document.createElement('link');
                newLink.rel = 'stylesheet';
                newLink.href = stylesheet.href;
                pipWindow.document.head.appendChild(newLink);
            } else {
                pipWindow.document.head.appendChild(stylesheet.cloneNode(true));
            }
        });

        pipWindow.document.body.className = document.body.className;
        pipWindow.document.body.style.cssText = document.body.style.cssText;
        pipWindow.document.body.appendChild(app);

        const currentFactor =
            document.body.style.getPropertyValue('--timer-height-factor') ||
            document.documentElement.style.getPropertyValue('--timer-height-factor') ||
            '1';
        if (pipWindow.document.documentElement) {
            pipWindow.document.documentElement.style.setProperty('--timer-height-factor', currentFactor);
        }
        pipWindow.document.body.style.setProperty('--timer-height-factor', currentFactor);

        showPipPlaceholder();

        pipWindow.addEventListener('resize', () => {
            if (animationEngine) {
                animationEngine.resize();
                updateAnimationExclusionAreas();
            }
        });

        pipWindow.addEventListener('click', async (event) => {
            if (typeof window.onclick === 'function') {
                try {
                    await window.onclick(event);
                } catch (e) {
                    console.warn('QuickLog-Solo: Error handling click in PiP window:', e);
                }
            }
        });

        pipWindow.addEventListener(
            'pagehide',
            () => {
                onPipWindowClosed();
            },
            { once: true }
        );

        const btn = getEl('pin-window-btn');
        if (btn) btn.classList.add('active');

        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_ALWAYS_ON_TOP, value: true });

        if (animationEngine) {
            animationEngine.resize();
            updateAnimationExclusionAreas();
            animationEngine.restartAnimationLoop();
            const animWin = animationEngine.canvas?.ownerDocument?.defaultView || window;
            animWin.requestAnimationFrame(() => {
                if (animationEngine) {
                    animationEngine.resize();
                    updateAnimationExclusionAreas();
                }
            });
        }
    } catch (err) {
        console.warn('QuickLog-Solo: Document Picture-in-Picture request failed:', err);
        hidePipPlaceholder();
        const appContainer = savedAppContainer || getEl('app') || document.getElementById('app');
        if (appContainer && appContainer.parentElement !== document.body) {
            document.body.appendChild(appContainer);
        }
        if (pipWindow) {
            try {
                pipWindow.close();
            } catch (closeErr) {
                console.warn('QuickLog-Solo: Failed to close PiP window on error:', closeErr);
            }
            pipWindow = null;
        }
        const btn = getEl('pin-window-btn');
        if (btn) btn.classList.remove('active');
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_ALWAYS_ON_TOP, value: false }).catch(() => {});
    }
}

export function closePinWindow() {
    if (pipWindow) {
        const win = pipWindow;
        onPipWindowClosed();
        try {
            win.close();
        } catch (err) {
            console.warn('QuickLog-Solo: Failed to close PiP window:', err);
        }
    }
}

export function showPipPlaceholder() {
    let placeholder = document.getElementById('pip-placeholder');
    if (!placeholder) {
        placeholder = createEl('div');
        placeholder.id = 'pip-placeholder';
        placeholder.className = 'pip-placeholder-card';

        const iconContainer = createEl('div');
        iconContainer.className = 'pip-placeholder-icon';
        const icon = createEl('span');
        icon.className = 'material-symbols-outlined';
        icon.textContent = 'push_pin';
        iconContainer.appendChild(icon);

        const msg = createEl('p');
        msg.className = 'pip-placeholder-text';
        msg.setAttribute('data-i18n', 'pip-active-message');
        msg.textContent = t('pip-active-message');

        const restoreBtn = createEl('button');
        restoreBtn.id = 'pip-restore-btn';
        restoreBtn.className = 'primary-btn';
        restoreBtn.onclick = () => {
            closePinWindow();
        };

        const btnIcon = createEl('span');
        btnIcon.className = 'material-symbols-outlined';
        btnIcon.textContent = 'keep_off';

        const btnText = createEl('span');
        btnText.setAttribute('data-i18n', 'btn-restore-window');
        btnText.textContent = t('btn-restore-window');

        restoreBtn.appendChild(btnIcon);
        restoreBtn.appendChild(btnText);

        placeholder.appendChild(iconContainer);
        placeholder.appendChild(msg);
        placeholder.appendChild(restoreBtn);

        document.body.appendChild(placeholder);
    }
    document.body.classList.add('pip-active');
}

export function hidePipPlaceholder() {
    const placeholder = document.getElementById('pip-placeholder');
    if (placeholder) {
        placeholder.remove();
    }
    document.body.classList.remove('pip-active');
}

function onPipWindowClosed() {
    if (!pipWindow) return;
    const win = pipWindow;
    pipWindow = null;

    hidePipPlaceholder();

    let app = null;
    try {
        app = win.document ? win.document.getElementById('app') : null;
    } catch {
        // window/document might be closed or inaccessible
    }
    if (!app) {
        app = savedAppContainer || document.getElementById('app');
    }

    if (app && app.parentElement !== document.body) {
        document.body.appendChild(app);
    }

    try {
        window.focus();
    } catch {
        // ignore focus error
    }

    const btn = getEl('pin-window-btn');
    if (btn) btn.classList.remove('active');

    dbPut(STORE_SETTINGS, { key: SETTING_KEY_ALWAYS_ON_TOP, value: false }).catch(() => {});

    if (animationEngine) {
        animationEngine.resize();
        updateAnimationExclusionAreas();
        animationEngine.restartAnimationLoop();
    }
}

export function setIsAppInitializedForTesting(val) {
    isAppInitialized = val;
}

/**
 * Exposes openHistoryEditModal for unit testing.
 * @param {object} log
 */
export async function openHistoryEditModalForTesting(log) {
    return openHistoryEditModal(log);
}

export function isPWAMode() {
    return (
        typeof window !== 'undefined' &&
        (window.IS_PWA === true ||
            (window.location && new URLSearchParams(window.location.search).has('pwa')) ||
            (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches))
    );
}

const FONTS = [
    {
        name: 'Roboto / Noto Sans JP',
        value: "'Roboto', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja', 'en', 'de', 'es', 'fr', 'pt'],
    },
    {
        name: 'Dela Gothic One',
        value: "'Dela Gothic One', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja'],
    },
    {
        name: 'Yusei Magic',
        value: "'Yusei Magic', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja'],
    },
    {
        name: 'Roboto / Noto Sans KR',
        value: "'Roboto', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ko'],
    },
    {
        name: 'Roboto / Noto Sans SC',
        value: "'Roboto', 'Noto Sans SC', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans Symbols', sans-serif",
        lang: ['zh'],
    },
    {
        name: 'Inter',
        value: "'Inter', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja', 'en', 'de', 'es', 'fr', 'pt', 'ko', 'zh'],
    },
    {
        name: 'Montserrat',
        value: "'Montserrat', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja', 'en', 'de', 'es', 'fr', 'pt', 'ko', 'zh'],
    },
    {
        name: 'Open Sans',
        value: "'Open Sans', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja', 'en', 'de', 'es', 'fr', 'pt', 'ko', 'zh'],
    },
    {
        name: 'Ubuntu',
        value: "'Ubuntu', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Symbols', sans-serif",
        lang: ['ja', 'en', 'de', 'es', 'fr', 'pt', 'ko', 'zh'],
    },
    {
        name: 'font-system',
        value: 'system-ui, -apple-system, "Noto Sans Symbols", sans-serif',
        lang: ['ja', 'en', 'de', 'es', 'fr', 'pt', 'ko', 'zh'],
    },
];

// --- Task Control ---

async function startTask(categoryName, resumableCategory = null) {
    try {
        if (syncTimeout) clearTimeout(syncTimeout);
        const cat = await dbGetByName(STORE_CATEGORIES, categoryName);
        const color = cat ? cat.color : null;
        const tags = cat ? cat.tags || '' : '';
        activeTask = await startTaskLogic(categoryName, activeTask, resumableCategory, color, tags);
        updateUI();
        broadcastSync();
    } catch (err) {
        console.error('QuickLog-Solo: Failed to start task:', err);
        showToast(t('alert-error') || 'Operation failed');
    }
}

async function pauseTask() {
    try {
        if (syncTimeout) clearTimeout(syncTimeout);
        activeTask = await pauseTaskLogic(activeTask);
        updateUI();
        broadcastSync();
    } catch (err) {
        console.error('QuickLog-Solo: Failed to pause task:', err);
        showToast(t('alert-error') || 'Operation failed');
    }
}

async function stopTask(customEndTime = null) {
    try {
        if (syncTimeout) clearTimeout(syncTimeout);
        activeTask = await stopTaskLogic(activeTask, true, customEndTime);
        broadcastSync();
    } catch (err) {
        console.error('QuickLog-Solo: Failed to stop task:', err);
        showToast(t('alert-error') || 'Operation failed');
        throw err;
    }
}

async function endTask() {
    if (!activeTask) return;
    try {
        if (await showConfirm(t('confirm-end-task'))) {
            await stopTask();
            updateUI();
        }
    } catch (err) {
        console.error('QuickLog-Solo: Failed to end task:', err);
        showToast(t('alert-error') || 'Operation failed');
    }
}

// --- History Editing ---

async function openHistoryActionModal(log) {
    const modal = getEl('history-action-modal');
    const editBtn = getEl('history-action-edit-btn');
    const splitBtn = getEl('history-action-split-btn');
    const deleteBtn = getEl('history-action-delete-btn');
    const cancelBtn = getEl('history-action-cancel-btn');

    if (!modal) return;

    const durationMs = log.endTime ? log.endTime - log.startTime : Date.now() - log.startTime;
    const isSpecialCategory = log.category === SYSTEM_CATEGORY_IDLE || log.category === SYSTEM_CATEGORY_UNKNOWN;
    const canSplit =
        !log.isManualStop && !isSpecialCategory && (log.endTime ? durationMs >= 120000 : durationMs >= 60000);

    splitBtn.disabled = !canSplit;
    deleteBtn.disabled = !log.endTime;

    editBtn.onclick = () => {
        modal.classList.add('hidden');
        openHistoryEditModal(log);
    };

    splitBtn.onclick = async () => {
        try {
            await splitHistoryItem(log.id);
        } catch (err) {
            console.error('Failed to split history item:', err);
            showToast(t('alert-error') || 'Operation failed');
        } finally {
            modal.classList.add('hidden');
            await syncState();
            broadcastSync();
        }
    };

    deleteBtn.onclick = async () => {
        if (await showConfirm(t('confirm-delete-history'))) {
            try {
                await deleteHistoryItem(log.id);
            } catch (err) {
                console.error('Failed to delete history item:', err);
                showToast(t('alert-error') || 'Operation failed');
            } finally {
                modal.classList.add('hidden');
                await syncState();
                broadcastSync();
            }
        }
    };

    cancelBtn.onclick = () => {
        modal.classList.add('hidden');
    };

    modal.classList.remove('hidden');
}

async function openHistoryEditModal(log) {
    const modal = getEl('history-edit-modal');
    const timeInput = getEl('history-edit-time-input');
    const categorySelect = getEl('history-edit-category-select');
    const memoInput = getEl('history-edit-memo-input');
    if (!categorySelect || !memoInput) return;

    const titleEl = getEl('history-edit-title');
    const labelEl = getEl('history-edit-time-label');
    const warningEl = getEl('history-edit-warning');
    const applyBtn = getEl('history-edit-apply-btn');
    const cancelBtn = getEl('history-edit-cancel-btn');

    const categoryItem = getEl('history-edit-category-item');
    const memoItem = getEl('history-edit-memo-item');
    const addCategoryItem = getEl('history-edit-add-category-item');
    const addCategoryCheckbox = getEl('history-edit-add-category-checkbox');

    if (!modal || !timeInput) return;

    // Determine if it's a stop marker
    const isStopMarker = log.isManualStop;
    const isTask =
        log.endTime == null ||
        (!isStopMarker && log.category !== SYSTEM_CATEGORY_IDLE && log.category !== SYSTEM_CATEGORY_UNKNOWN);
    const titleKey = isStopMarker ? 'history-edit-stop-title' : 'history-edit-title';
    const labelKey = isStopMarker ? 'history-edit-end-time' : 'history-edit-start-time';

    titleEl.setAttribute('data-i18n', titleKey);
    titleEl.textContent = t(titleKey);
    labelEl.setAttribute('data-i18n', labelKey);
    labelEl.textContent = t(labelKey);

    // Get surrounding logs for range validation
    const allLogs = await dbGetAll(STORE_LOGS);
    const sortedLogs = allLogs.sort((a, b) => a.startTime - b.startTime);
    const currentIndex = sortedLogs.findIndex((l) => l.id === log.id);
    const prevLog = currentIndex > 0 ? sortedLogs[currentIndex - 1] : null;

    const currentDayStart = new Date(log.startTime).setHours(0, 0, 0, 0);
    const currentDayEnd = currentDayStart + 24 * 60 * 60 * 1000 - 1;

    // Initial time value (HH:mm)
    const initialTime = new Date(log.startTime);
    timeInput.value = `${String(initialTime.getHours()).padStart(2, '0')}:${String(initialTime.getMinutes()).padStart(2, '0')}`;

    warningEl.classList.add('hidden');

    if (isTask) {
        categoryItem?.classList.remove('hidden');
        memoItem?.classList.remove('hidden');

        // Populate category dropdown
        const categories = await dbGetAll(STORE_CATEGORIES);
        const workCategories = categories.filter(
            (c) => c.name !== SYSTEM_CATEGORY_IDLE && !(c.name || '').startsWith(SYSTEM_CATEGORY_PAGE_BREAK)
        );
        categorySelect.replaceChildren();

        const currentCategoryExists = workCategories.some((c) => c.name === log.category);
        if (!currentCategoryExists) {
            const opt = createEl('option');
            opt.value = log.category;
            opt.textContent = log.category === SYSTEM_CATEGORY_IDLE ? t('idle-category') : log.category;
            opt.selected = true;
            categorySelect.appendChild(opt);
        }

        workCategories.forEach((c) => {
            const opt = createEl('option');
            opt.value = c.name;
            opt.textContent = c.name;
            if (c.name === log.category) opt.selected = true;
            categorySelect.appendChild(opt);
        });

        memoInput.value = log.memo || '';

        // Add category checkbox UI control (disabled in PWA mode or when non-task)
        if (isPWAMode()) {
            addCategoryItem?.classList.add('hidden');
        } else {
            addCategoryItem?.classList.remove('hidden');
        }

        if (addCategoryCheckbox) {
            addCategoryCheckbox.checked = false;
            const updateCheckboxState = () => {
                const normName = normalizeCategoryName(memoInput.value);
                const isValid = isValidCategoryName(normName);
                addCategoryCheckbox.disabled = !isValid;
                if (!isValid) {
                    addCategoryCheckbox.checked = false;
                }
            };
            memoInput.oninput = updateCheckboxState;
            updateCheckboxState();
        }
    } else {
        categoryItem?.classList.add('hidden');
        memoItem?.classList.add('hidden');
        addCategoryItem?.classList.add('hidden');
        if (addCategoryCheckbox) {
            addCategoryCheckbox.checked = false;
            addCategoryCheckbox.disabled = true;
        }
    }

    const validate = () => {
        const [h, m] = timeInput.value.split(':').map(Number);
        const newTime = new Date(log.startTime);
        newTime.setHours(h, m, 0, 0);
        const newTs = newTime.getTime();

        let isValid = true;
        if (log.endTime == null) {
            let minTs = currentDayStart;
            if (prevLog) {
                const isContiguous = Math.abs(prevLog.endTime - log.startTime) <= 1000;
                minTs = isContiguous && !prevLog.isManualStop ? prevLog.startTime + 60000 : prevLog.endTime;
            }
            const maxTs = Date.now();
            if (newTs < minTs || newTs > maxTs) {
                isValid = false;
            }
        } else {
            // Range validation
            // 1. Must be within the same day
            if (newTs < currentDayStart || newTs > currentDayEnd) {
                isValid = false;
            }
            // 2. Must be after previous start (if exists)
            if (prevLog && newTs < prevLog.startTime) {
                isValid = false;
            }
            // 3. Must be before current end (if not stop marker)
            if (!isStopMarker && newTs > log.endTime) {
                isValid = false;
            }
            // Special case for stop marker: must not exceed previous start if contiguous
            if (isStopMarker && prevLog && prevLog.endTime === log.startTime && newTs < prevLog.startTime) {
                isValid = false;
            }
        }

        if (isValid) {
            warningEl.classList.add('hidden');
        } else {
            warningEl.classList.remove('hidden');
        }
        return isValid;
    };

    timeInput.oninput = () => {
        warningEl.classList.add('hidden');
    };

    applyBtn.onclick = async () => {
        if (!validate()) return;

        applyBtn.disabled = true;
        try {
            await handleApply();
        } finally {
            applyBtn.disabled = false;
        }
    };

    const handleApply = async () => {
        const [h, m] = timeInput.value.split(':').map(Number);
        const newTime = new Date(log.startTime);
        newTime.setHours(h, m, 0, 0);
        const newTs = newTime.getTime();

        if (isTask) {
            const selectedCategoryName = categorySelect.value;
            const shouldAddCategory = !isPWAMode() && addCategoryCheckbox && addCategoryCheckbox.checked;

            if (shouldAddCategory) {
                const normalizedMemo = normalizeCategoryName(memoInput.value);
                if (isValidCategoryName(normalizedMemo)) {
                    const allCategories = await dbGetAll(STORE_CATEGORIES);
                    const existingCat = allCategories.find((c) => c.name === normalizedMemo);
                    const selectedCat = await dbGetByName(STORE_CATEGORIES, selectedCategoryName);

                    const baseTags = selectedCat?.tags ?? (selectedCategoryName === log.category ? log.tags || '' : '');
                    const baseColor =
                        selectedCat?.color ??
                        (selectedCategoryName === log.category ? log.color || 'primary' : 'primary');
                    const baseAnimation = selectedCat?.animation ?? 'default';

                    if (existingCat) {
                        const confirmMsg = t('confirm-overwrite-category', { name: normalizedMemo });
                        const confirmed = await showConfirm(confirmMsg);
                        if (!confirmed) {
                            // User cancelled overwriting: return to history edit modal without closing
                            return;
                        }
                        // Overwrite existing category's settings (tags, animation, theme color) without changing its order
                        existingCat.tags = baseTags;
                        existingCat.color = baseColor;
                        existingCat.animation = baseAnimation;
                        await dbPut(STORE_CATEGORIES, existingCat);
                    } else {
                        // Create brand-new category placed at the end of all categories
                        const maxOrder = allCategories.reduce((max, c) => Math.max(max, c.order ?? 0), -1);
                        const newCat = {
                            name: normalizedMemo,
                            color: baseColor,
                            tags: baseTags,
                            animation: baseAnimation,
                            order: maxOrder + 1,
                        };
                        await dbAdd(STORE_CATEGORIES, newCat);
                    }

                    // For the log: assign the new category and clear the memo field
                    log.category = normalizedMemo;
                    log.color = baseColor;
                    log.tags = baseTags;
                    log.memo = undefined;
                } else {
                    // Fallback to standard update if memo name is not valid
                    if (selectedCategoryName !== log.category) {
                        const cat = await dbGetByName(STORE_CATEGORIES, selectedCategoryName);
                        log.category = selectedCategoryName;
                        log.color = cat ? cat.color : log.color;
                        log.tags = cat ? cat.tags || '' : log.tags;
                    }
                    log.memo = memoInput.value.trim() || undefined;
                }
            } else {
                if (selectedCategoryName !== log.category) {
                    const cat = await dbGetByName(STORE_CATEGORIES, selectedCategoryName);
                    log.category = selectedCategoryName;
                    log.color = cat ? cat.color : log.color;
                    log.tags = cat ? cat.tags || '' : log.tags;
                }
                log.memo = memoInput.value.trim() || undefined;
            }

            log.updatedAt = Date.now();
            await dbPut(STORE_LOGS, log);
        }

        await updateHistoryStartTime(log.id, newTs);

        if (log.endTime == null) {
            log.startTime = newTs;
            await dbPut(STORE_SETTINGS, {
                key: SETTING_KEY_PAUSE_STATE,
                value: { ...log, isPaused: log.category === SYSTEM_CATEGORY_IDLE },
            });
            activeTask = log;
        }

        modal.classList.add('hidden');
        await updateUI();
        broadcastSync();
    };

    cancelBtn.onclick = () => {
        modal.classList.add('hidden');
    };

    modal.classList.remove('hidden');
}

// --- Timer Management ---

function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    updateTimer();
    timerInterval = setInterval(updateTimer, 1000);
}

async function updateTimer() {
    if (!activeTask) {
        if (timerInterval) clearInterval(timerInterval);
        return;
    }

    const now = Date.now();

    const elapsed = now - activeTask.startTime;
    const timeStr = formatDuration(elapsed);

    const el = getEl(ID_ELAPSED_TIME);
    if (el) el.textContent = timeStr;

    const isPaused = activeTask.category === SYSTEM_CATEGORY_IDLE;

    if (isPaused && currentPauseAnimation === 'none') {
        if (currentActiveAnimation !== null) {
            animationEngine?.stop();
            currentActiveAnimation = null;
        }
    }
}

// --- UI Rendering ---

function applyCategoryLayout(layout) {
    const select = getEl(ID_CATEGORY_LAYOUT_SELECT);
    if (select) select.value = layout;

    applyToBodies((body) => {
        body.classList.remove('category-layout-2x8', 'category-layout-2x4');
        body.classList.add(`category-layout-${layout}`);
    });
    currentCategoryLayout = layout;
}

export function applyTimerHeight(height) {
    const select = getEl(ID_TIMER_HEIGHT_SELECT);
    if (select) select.value = height;

    const simulatedHeights = {
        normal: 100,
        compact: 66,
        mini: 50,
    };
    if (animationEngine) {
        animationEngine.simulatedHeight = simulatedHeights[height] || 100;
    }

    const factors = {
        normal: 1,
        compact: 2 / 3,
        mini: 0.5,
    };
    const factor = factors[height] || 1;

    applyToBodies((body) => {
        body.classList.remove('timer-normal', 'timer-compact', 'timer-mini');
        body.classList.add(`timer-${height}`);
        body.style.setProperty('--timer-height-factor', factor);
    });

    document.documentElement.style.setProperty('--timer-height-factor', factor);
    if (pipWindow && pipWindow.document && pipWindow.document.documentElement) {
        pipWindow.document.documentElement.style.setProperty('--timer-height-factor', factor);
    }

    // After height change, we need to update animation engine and exclusion areas
    if (animationEngine) {
        animationEngine.resize();
        updateAnimationExclusionAreas();
    }
}

function applyTheme(theme) {
    applyToBodies((body) => {
        body.classList.remove('theme-light', 'theme-dark');
        if (theme === THEME_SYSTEM) {
            const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            body.classList.add(isDark ? 'theme-dark' : 'theme-light');
        } else {
            body.classList.add(`theme-${theme}`);
        }
    });
    const select = getEl(ID_THEME_SELECT);
    if (select) select.value = theme;
}

function applyFont(fontValue) {
    applyToBodies((body) => {
        body.style.setProperty('--font-family', fontValue);
    });
    const select = getEl(ID_FONT_SELECT);
    if (select) select.value = fontValue;

    ensureGoogleFontLoaded(fontValue)
        .then(() => {
            if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.ready !== 'undefined') {
                return document.fonts.ready.then(() => {
                    const taskName = getEl('current-task-name');
                    if (taskName) {
                        const currentDisplay = taskName.style.display;
                        taskName.style.display = 'none';
                        void taskName.offsetHeight;
                        taskName.style.display = currentDisplay;
                    }
                });
            }
        })
        .catch(() => {});
}

function applyFontWeight(weightValue) {
    const weights = {
        normal: '400',
        medium: '500',
        bold: '700',
        heavy: '900',
    };
    const val = weights[weightValue] || '';
    applyToBodies((body) => {
        if (val) {
            body.style.setProperty('--font-weight-custom', val);
        } else {
            body.style.removeProperty('--font-weight-custom');
        }
    });
    const select = getEl(ID_FONT_WEIGHT_SELECT);
    if (select) select.value = weightValue;
}

function applyAnimation(animationType, categoryAnimation = 'default', color = 'primary', customAnimSpecHash = '') {
    currentAnimationType = animationType;
    let activeAnimation = categoryAnimation && categoryAnimation !== 'default' ? categoryAnimation : animationType;

    if (categoryAnimation === 'none') {
        activeAnimation = 'none';
    }

    const select = getEl(ID_ANIMATION_SELECT);
    if (select && select.value !== animationType) select.value = animationType;

    const display = getEl(ID_CURRENT_TASK_DISPLAY);

    if (animationEngine && activeTask && activeAnimation !== 'none') {
        const colorCode = getColorCode(color);
        const animStateKey = `${activeAnimation}-${activeTask.startTime}-${colorCode}-${customAnimSpecHash}`;
        if (currentActiveAnimation !== animStateKey) {
            animationEngine.start(activeAnimation, activeTask.startTime, colorCode);
            currentActiveAnimation = animStateKey;
        } else if (!animationEngine.worker) {
            // Guard against the case where engine was stopped but currentActiveAnimation wasn't reset
            animationEngine.start(activeAnimation, activeTask.startTime, colorCode);
        }
        display?.classList.add('anim-active');
        display?.classList.remove('retro-lcd', 'retro-crt', 'retro-nixie');
        if (color === 'retro-lcd') display?.classList.add('retro-lcd');
        else if (color === 'retro-crt') display?.classList.add('retro-crt');
        else if (color === 'retro-nixie') display?.classList.add('retro-nixie');

        const base = getEl('current-task-display-base');
        base?.classList.add('anim-active');
        base?.classList.add(`cat-${color}`);
        getEl(ID_PAUSE_BTN)?.classList.add('anim-active');
        getEl(ID_END_BTN)?.classList.add('anim-active');
        updateAnimationExclusionAreas();
    } else {
        if (currentActiveAnimation !== null) {
            animationEngine?.stop();
            currentActiveAnimation = null;
        }
        display?.classList.remove('anim-active', 'retro-lcd', 'retro-crt', 'retro-nixie');
        const base = getEl('current-task-display-base');
        base?.classList.remove('anim-active');
        const colorClasses = Array.from(base?.classList || []).filter((c) => c.startsWith('cat-'));
        colorClasses.forEach((c) => base.classList.remove(c));
        getEl(ID_PAUSE_BTN)?.classList.remove('anim-active');
        getEl(ID_END_BTN)?.classList.remove('anim-active');
    }
}

function splitCategoriesIntoPages(allCategories, itemsPerPage) {
    const limit = itemsPerPage || (currentCategoryLayout === '2x4' ? 8 : ITEMS_PER_PAGE);
    allCategories.sort((a, b) => (a.order || 0) - (b.order || 0));

    const pages = [[]];
    let currentPageIdx = 0;
    allCategories.forEach((cat) => {
        if (cat.name.startsWith(SYSTEM_CATEGORY_PAGE_BREAK)) {
            // Only push a new page if current page isn't empty
            // to avoid multiple page breaks creating multiple empty pages
            if (pages[currentPageIdx].length > 0) {
                pages.push([]);
                currentPageIdx++;
            }
        } else {
            if (pages[currentPageIdx].length >= limit) {
                pages.push([]);
                currentPageIdx++;
            }
            pages[currentPageIdx].push(cat);
        }
    });
    // Remove last page if empty (can happen if last item was a page break)
    if (pages.length > 1 && pages[pages.length - 1].length === 0) {
        pages.pop();
    }
    return pages;
}

async function renderCategories() {
    let allCategories;
    try {
        allCategories = await dbGetAll(STORE_CATEGORIES);
    } catch (e) {
        console.error('Failed to get categories:', e);
        return;
    }

    const itemsPerPage = currentCategoryLayout === '2x4' ? 8 : 16;
    const pages = splitCategoriesIntoPages(allCategories, itemsPerPage);
    const totalPages = pages.length;
    if (currentCategoryPage >= totalPages) currentCategoryPage = totalPages - 1;

    const pageCategories = pages[currentCategoryPage] || [];

    const activeTaskCatName = activeTask ? activeTask.category : null;

    // Check if we actually need to re-render
    const currentRenderData = JSON.stringify({
        page: currentCategoryPage,
        layout: currentCategoryLayout,
        activeTask: activeTaskCatName,
        categories: pageCategories.map((c) => ({ name: c.name, color: c.color, animation: c.animation })),
    });

    if (lastCategoryRenderData === currentRenderData) {
        return;
    }
    lastCategoryRenderData = currentRenderData;

    const list = getEl(ID_CATEGORY_LIST);
    if (!list) return;

    const fragment = document.createDocumentFragment();
    pageCategories.forEach((cat) => {
        const btn = createEl('button');
        btn.className = `category-btn cat-${cat.color || 'primary'}`;
        const isActive = activeTask && activeTask.category === cat.name;
        if (isActive) {
            btn.classList.add('active');
            btn.disabled = true;
        }
        btn.textContent = cat.name;
        btn.title = cat.name;
        btn.onclick = () => startTask(cat.name);
        fragment.appendChild(btn);
    });
    list.replaceChildren(fragment);

    renderPaginationDots(totalPages);
}

function renderPaginationDots(totalPages) {
    const container = getEl(ID_CATEGORY_PAGINATION);
    if (!container) return;

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < totalPages; i++) {
        const dot = createEl('div');
        dot.className = 'pagination-dot' + (i === currentCategoryPage ? ' active' : '');
        dot.onclick = () => {
            if (currentCategoryPage !== i) {
                currentCategoryPage = i;
                renderCategories();
            }
        };
        fragment.appendChild(dot);
    }
    container.replaceChildren(fragment);
}

async function renderLogs() {
    let allLogs;
    let categories;
    try {
        allLogs = await dbGetLogsByTimeRange(Date.now() - LOG_CLEANUP_THRESHOLD_MS);
        categories = await dbGetAll(STORE_CATEGORIES);
    } catch (e) {
        console.error('Failed to get data for logs:', e);
        return;
    }
    const categoryMap = new Map(categories.map((c) => [c.name, c]));
    const visibleLogs = allLogs
        .filter((l) => !(l.category || '').startsWith(SYSTEM_CATEGORY_PAGE_BREAK))
        .sort((a, b) => b.startTime - a.startTime)
        .slice(0, MAX_LOGS_DISPLAY);

    // Change detection for logs rendering to avoid flickering
    const currentLogsData = JSON.stringify({
        lang: getLanguage(),
        logs: visibleLogs.map((l) => ({
            id: l.id,
            category: l.category,
            startTime: l.startTime,
            endTime: l.endTime,
            isManualStop: l.isManualStop,
            memo: l.memo,
            color: l.color,
        })),
    });

    if (lastLogsRenderData === currentLogsData) {
        return;
    }
    lastLogsRenderData = currentLogsData;

    const logList = getEl(ID_LOG_LIST);
    if (!logList) return;

    const fragment = document.createDocumentFragment();
    let lastDate = '';
    const days = t('day-names');

    visibleLogs.forEach((log) => {
        const d = new Date(log.startTime);
        const dateStr = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} (${days[d.getDay()]})`;

        if (dateStr !== lastDate) {
            const header = createEl('li');
            header.className = 'log-date-header';
            header.textContent = dateStr;
            fragment.appendChild(header);
            lastDate = dateStr;
        }

        const li = createLogElement(log, categoryMap);
        li.style.cursor = 'pointer';
        li.onclick = () => openHistoryActionModal(log);
        fragment.appendChild(li);
    });
    logList.replaceChildren(fragment);
}

function createLogElement(log, categoryMap) {
    const li = createEl('li');
    li.className = 'log-item';
    const startTimeStr = new Date(log.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const endTimeStr = log.endTime
        ? new Date(log.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';

    // Tags are hidden in history as per requirements
    const timeRangeSpan = createEl('span');
    timeRangeSpan.className = 'log-time';
    if (log.isManualStop) {
        const hiddenStart = createEl('span');
        hiddenStart.style.visibility = 'hidden';
        hiddenStart.textContent = startTimeStr;
        timeRangeSpan.appendChild(hiddenStart);
        timeRangeSpan.appendChild(document.createTextNode(`-${endTimeStr}`));
    } else if (log.endTime) {
        timeRangeSpan.textContent = `${startTimeStr}-${endTimeStr}`;
    } else {
        timeRangeSpan.appendChild(document.createTextNode(`${startTimeStr}-`));
        const hiddenEnd = createEl('span');
        hiddenEnd.style.visibility = 'hidden';
        hiddenEnd.textContent = startTimeStr;
        timeRangeSpan.appendChild(hiddenEnd);
    }

    const durationMs = log.endTime ? log.endTime - log.startTime : 0;
    const durationText = log.endTime && !log.isManualStop ? formatLogDuration(durationMs) : '';

    let colorClass;
    let displayName = log.category;

    if (log.isManualStop) {
        colorClass = 'dot-error';
        displayName = t('stop');
    } else if (log.category === SYSTEM_CATEGORY_IDLE) {
        colorClass = 'dot-neutral';
        displayName = t('idle-category-log');
    } else if (log.category === SYSTEM_CATEGORY_UNKNOWN) {
        colorClass = 'dot-outline';
        displayName = t('category-unknown');
    } else {
        const color = log.color || (categoryMap.get(log.category) ? categoryMap.get(log.category).color : 'primary');
        colorClass = `dot-${color}`;
        if (log.memo) {
            displayName = log.memo;
        }
    }

    const nameSpan = createEl('span');
    nameSpan.className = 'log-name';
    const dotSpan = createEl('span');
    dotSpan.className = `category-dot ${colorClass}`;
    nameSpan.appendChild(dotSpan);
    nameSpan.appendChild(document.createTextNode(displayName));

    const durSpan = createEl('span');
    durSpan.className = 'log-duration';
    durSpan.textContent = durationText;

    li.appendChild(timeRangeSpan);
    li.appendChild(nameSpan);
    li.appendChild(durSpan);

    return li;
}

function updateAnimationExclusionAreas() {
    if (!animationEngine) return;
    const canvas = getEl('animation-canvas');
    if (!canvas) return;
    const canvasRect = canvas.getBoundingClientRect();

    // Grouping related elements into separate logical areas for cleaner exclusion
    const taskNameText = getEl('current-task-name-text');
    const statusLabel = getEl(ID_STATUS_LABEL);
    const elapsedTime = getEl(ID_ELAPSED_TIME);

    const exclusionAreas = [];

    if (taskNameText && taskNameText.textContent !== '-') {
        const rect = taskNameText.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            exclusionAreas.push({
                x: rect.left - canvasRect.left - EXCLUSION_PADDING_X,
                y: rect.top - canvasRect.top - EXCLUSION_PADDING_Y,
                width: rect.width + EXCLUSION_PADDING_X * 2,
                height: rect.height + EXCLUSION_PADDING_Y * 2,
            });
        }
    }

    if (statusLabel) {
        const rect = statusLabel.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            exclusionAreas.push({
                x: rect.left - canvasRect.left - EXCLUSION_PADDING_X,
                y: rect.top - canvasRect.top - EXCLUSION_PADDING_Y,
                width: rect.width + EXCLUSION_PADDING_X * 2,
                height: rect.height + EXCLUSION_PADDING_Y * 2,
            });
        }
    }

    if (elapsedTime && !elapsedTime.classList.contains('hidden')) {
        const rect = elapsedTime.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            exclusionAreas.push({
                x: rect.left - canvasRect.left - EXCLUSION_PADDING_X,
                y: rect.top - canvasRect.top - EXCLUSION_PADDING_Y,
                width: rect.width + EXCLUSION_PADDING_X * 2,
                height: rect.height + EXCLUSION_PADDING_Y * 2,
            });
        }
    }

    animationEngine.setExclusionAreas(exclusionAreas);
}

function handleSyncMessage(data) {
    if (!data) return;
    if (data.type === 'reload') {
        location.reload();
    } else if (data.type === 'alarms-updated') {
        // Background script handles alarm scheduling, but we might want to refresh UI if open
        const alarmsTab = getEl('alarms-tab');
        if (alarmsTab && !alarmsTab.classList.contains('hidden')) {
            renderAlarmList();
            renderBusinessDays();
        }
    } else if (data.type === 'categories-updated' || data.type === 'sync') {
        const categoriesTab = getEl('categories-tab');
        if (categoriesTab && !categoriesTab.classList.contains('hidden')) {
            renderCategoryList();
        }
        // Only sync if visible to reduce CPU load as requested
        if (document.visibilityState === 'visible' || pipWindow) {
            syncState();
        }
    }
}

function initAnimationEngine() {
    const canvas = getEl('animation-canvas');
    if (canvas) {
        animationEngine = new AnimationEngine(canvas);
        window.animationEngine = animationEngine; // Expose for testing/debugging
        animationEngine.onStop = () => {
            currentActiveAnimation = null;
        };
        animations.forEach((anim) => {
            animationEngine.register(anim.id, anim.class, anim.id);
        });
        animationEngine.resize();
        updateAnimationExclusionAreas();
        window.addEventListener('resize', () => {
            animationEngine.resize();
            updateAnimationExclusionAreas();
        });

        // Robustness: Handle transition-based side panel opening
        const observer = new ResizeObserver(() => {
            if (animationEngine && (document.visibilityState === 'visible' || pipWindow)) {
                animationEngine.resize();
                updateAnimationExclusionAreas();
            }
        });
        observer.observe(canvas.parentElement);
    }
}

/**
 * Refreshes in-memory state and the UI from the database after app initialization.
 * Applies settings and animations, using seasonal standby defaults as fallbacks.
 * @returns {Promise<void>} Resolves after the UI refresh, or immediately if initialization is incomplete.
 */
async function syncState() {
    if (!isAppInitialized) return;
    const state = await getCurrentAppState();

    // Backup UI sync
    updateBackupUI();

    // Pin Window Button visibility & active state sync
    const pinBtn = getEl('pin-window-btn');
    if (pinBtn) {
        if (isPinWindowSupported()) {
            pinBtn.classList.remove('hidden');
        } else {
            pinBtn.classList.add('hidden');
        }
        if (pipWindow) {
            pinBtn.classList.add('active');
        } else {
            pinBtn.classList.remove('active');
        }
    }

    // Session Sync UI sync
    const syncEnabled = !!state.sessionSync;
    const syncBadge = getEl(ID_SYNC_STATUS_BADGE);
    if (syncBadge) {
        if (syncEnabled) {
            syncBadge.classList.remove('hidden');
        } else {
            syncBadge.classList.add('hidden');
        }
    }
    const syncToggle = getEl(ID_SESSION_SYNC_TOGGLE);
    if (syncToggle) {
        syncToggle.checked = syncEnabled;
    }

    // Toggle Maintenance sections based on Sync state
    getEl('maintenance-sync-pull-section')?.classList.toggle('hidden', !syncEnabled);
    getEl('maintenance-sync-clear-cloud-section')?.classList.toggle('hidden', !syncEnabled);

    // Migration: Update 'matrix_code' to 'digital_rain' for existing users
    if (state.animation === 'matrix_code') {
        state.animation = 'digital_rain';
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_ANIMATION, value: 'digital_rain' });
    }
    activeTask = state.activeTask;

    const lang = state.language || 'auto';
    setLanguage(lang);
    applyLanguage();
    updateBackupUI();

    const isPWA = isPWAMode();

    if (isPWA) {
        const advEditorLink = getEl('advanced-editor-link');
        if (advEditorLink) advEditorLink.disabled = true;

        const alarmEditorLink = getEl('alarm-editor-link');
        if (alarmEditorLink) alarmEditorLink.disabled = true;
    }

    applyTheme(state.theme || THEME_SYSTEM);
    applyTimerHeight(state.timerHeight || (isPWA ? 'mini' : 'normal'));
    applyCategoryLayout(state.categoryLayout || (isPWA ? '2x4' : '2x8'));
    applyFontWeight(state.fontWeight || 'normal');

    const seasonal = getSeasonalPauseDefaults();
    currentPauseAnimation = state.pauseAnimation || seasonal.pauseAnimation;
    currentPauseTheme = state.pauseTheme || seasonal.pauseTheme;

    const langSelect = getEl(ID_LANGUAGE_SELECT);
    if (langSelect) langSelect.value = state.language || 'auto';

    // Apply report settings
    if (state.reportSettings) {
        reportSettings = state.reportSettings;
        const fmtSelect = getEl(ID_REPORT_FORMAT_SELECT);
        if (fmtSelect) {
            fmtSelect.value = reportSettings.format;
            updateDurationSelectOptions(reportSettings.format);
        }
        if (getEl(ID_REPORT_EMOJI_SELECT)) getEl(ID_REPORT_EMOJI_SELECT).value = reportSettings.emoji;
        if (getEl(ID_REPORT_ENDTIME_SELECT)) getEl(ID_REPORT_ENDTIME_SELECT).value = reportSettings.endTime;
        if (getEl(ID_REPORT_DURATION_SELECT)) getEl(ID_REPORT_DURATION_SELECT).value = reportSettings.duration;
        if (getEl(ID_REPORT_ADJUST_SELECT)) getEl(ID_REPORT_ADJUST_SELECT).value = reportSettings.adjust || 'none';
    }

    // Update Animation options
    currentAnimationType = state.animation || 'digital_rain';
    await updateAnimationSelect();

    // Update Font options first. This filters the available fonts based on language.
    updateFontSelect();

    // Ensure the selected font is valid for the current language, or fallback
    const currentLang = lang === 'auto' ? detectBrowserLanguage() : lang;
    const filteredFonts = FONTS.filter((f) => f.lang.includes(currentLang));
    const fontToApply = filteredFonts.some((f) => f.value === state.font) ? state.font : filteredFonts[0].value;
    applyFont(fontToApply);

    // Determine active animation type
    let color = 'primary';
    let categoryAnimation = 'default';
    let customAnimSpecHash = '';
    if (activeTask && activeTask.category !== SYSTEM_CATEGORY_IDLE) {
        const cat = await dbGetByName(STORE_CATEGORIES, activeTask.category);
        color = cat ? cat.color : activeTask.color || 'primary';
        categoryAnimation = cat ? cat.animation || 'default' : 'default';

        const animId = cat ? cat.animation : null;
        if (animId && animId !== 'default' && animId !== 'none') {
            const customAnims = await getCustomAnimationMetadataMap();
            if (customAnims[animId]) {
                const spec = customAnims[animId].payload?.renderSpec || {};
                const conf = customAnims[animId].config || {};
                const rev = customAnims[animId].revision || 0;
                customAnimSpecHash = JSON.stringify({ spec, conf, rev });
            }
        }
    }
    currentCustomAnimSpecHash = customAnimSpecHash;
    applyAnimation(state.animation || 'digital_rain', categoryAnimation, color, customAnimSpecHash);

    await updateUI();

    // Settings popup logic: Refresh content if tab is active
    const settingsPopup = getEl(ID_SETTINGS_POPUP);
    if (settingsPopup && !settingsPopup.classList.contains('hidden')) {
        const activeEl = document.activeElement;

        const alarmsTab = getEl('alarms-tab');
        if (alarmsTab && !alarmsTab.classList.contains('hidden')) {
            await renderBusinessDays();
            // Skip re-rendering alarms list if user is actively interacting with an input/select inside it
            const alarmList = getEl(ID_ALARM_LIST);
            const businessDaysContainer = getEl(ID_BUSINESS_DAYS_CONTAINER);
            const isEditing = activeEl && (alarmList?.contains(activeEl) || businessDaysContainer?.contains(activeEl));
            if (!isEditing) {
                await renderAlarmList();
            }
        }
        const categoriesTab = getEl('categories-tab');
        if (categoriesTab && !categoriesTab.classList.contains('hidden')) {
            await renderCategoryList();
        }
        const aboutTab = getEl('about-tab');
        if (aboutTab && !aboutTab.classList.contains('hidden')) {
            await updateAboutStats();
            await renderAboutQRCodes();
        }
    }
}

async function updateAboutStats() {
    try {
        const logCount = await dbCount(STORE_LOGS);
        const categories = await dbGetAll(STORE_CATEGORIES);
        // Exclude system categories and page breaks from count
        const categoryCount = categories.filter(
            (c) => c.name !== SYSTEM_CATEGORY_IDLE && !(c.name || '').startsWith(SYSTEM_CATEGORY_PAGE_BREAK)
        ).length;

        const logCountEl = getEl(ID_STATS_LOG_COUNT);
        if (logCountEl) logCountEl.textContent = logCount.toLocaleString();

        const catCountEl = getEl(ID_STATS_CATEGORY_COUNT);
        if (catCountEl) catCountEl.textContent = categoryCount.toLocaleString();
    } catch (e) {
        console.error('Failed to update About stats:', e);
    }
}

/** Exported for testing purposes only. */
export async function renderAboutQRCodes() {
    const isPWA = isPWAMode();
    const exportSection = getEl('pwa-qr-export-section');
    const importSection = getEl('pwa-qr-import-section');

    if (exportSection) {
        if (isPWA) {
            exportSection.classList.add('hidden');
        } else {
            exportSection.classList.remove('hidden');
        }
    }
    if (importSection) {
        if (isPWA) {
            importSection.classList.remove('hidden');
        } else {
            importSection.classList.add('hidden');
        }
    }

    // Load and reflect PWA Support setting
    const pwaSupportToggle = getEl('pwa-support-toggle');
    const pwaDetailsContainer = getEl('pwa-support-details-container');
    const pwaSupportSetting = await dbGet(STORE_SETTINGS, SETTING_KEY_PWA_SUPPORT);
    const isPwaSupportEnabled = pwaSupportSetting ? pwaSupportSetting.value : false;

    if (pwaSupportToggle) {
        pwaSupportToggle.checked = isPwaSupportEnabled;
        if (!pwaSupportToggle.dataset.pwaSupportListenerAdded) {
            pwaSupportToggle.dataset.pwaSupportListenerAdded = 'true';
            pwaSupportToggle.addEventListener('change', async (e) => {
                const enabled = e.target.checked;
                if (!enabled) {
                    stopPusherTransferProcess();
                }
                if (pwaDetailsContainer) {
                    pwaDetailsContainer.classList.toggle('hidden', !enabled);
                }
                try {
                    await dbPut(STORE_SETTINGS, { key: SETTING_KEY_PWA_SUPPORT, value: enabled });
                    if (enabled) {
                        const accordion = getEl('pwa-settings-pin-accordion') || getEl('pwa-settings-qr-accordion');
                        if (accordion && accordion.open) {
                            await startPusherTransferProcess();
                        }
                    }
                } catch (err) {
                    console.error('Failed to save PWA support setting:', err);
                    pwaSupportToggle.checked = !enabled;
                    if (pwaDetailsContainer) {
                        pwaDetailsContainer.classList.toggle('hidden', enabled);
                    }
                }
            });
        }
    }

    if (pwaDetailsContainer) {
        pwaDetailsContainer.classList.toggle('hidden', !isPwaSupportEnabled);
    }

    // 1. Static PWA URL QR Code & Link (rendered when not in PWA)
    const pwaUrlCanvas = getEl('pwa-url-qr-canvas');
    const pwaUrlLink = getEl('pwa-url-qr-link');
    if (pwaUrlCanvas && !isPWA) {
        const pwaUrl = 'https://masanori-satake.github.io/QuickLog-Solo/projects/pwa/';
        renderQRCodeToCanvas(pwaUrl, pwaUrlCanvas, { width: 360, margin: 4 });
    }
    if (pwaUrlLink) {
        pwaUrlLink.onclick = (e) => {
            if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
                e.preventDefault();
                chrome.tabs.create({ url: pwaUrlLink.href });
            }
        };
    }

    // 2. Pusher Transfer 6-Digit PIN Accordion
    const accordion = getEl('pwa-settings-pin-accordion') || getEl('pwa-settings-qr-accordion');
    if (accordion && !isPWA) {
        if (!accordion.dataset.pusherListenerAdded) {
            accordion.dataset.pusherListenerAdded = 'true';
            accordion.addEventListener('toggle', async () => {
                if (accordion.open) {
                    await startPusherTransferProcess();
                } else {
                    stopPusherTransferProcess();
                }
            });
        }
    }
}

export function buildPusherErrorReport(steps, err) {
    const statusMap = {
        success: '完了',
        failed: '失敗',
        pending: '未実行',
    };

    let tableRows = '| ステップ | 状態 | 詳細 |\n| --- | --- | --- |\n';
    for (const step of steps) {
        const st = statusMap[step.status] || step.status;
        const dt = (step.detail || '-').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, ' ');
        tableRows += `| ${step.name} | ${st} | ${dt} |\n`;
    }

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const isSendingFailure = steps.some((s) => s.name.includes('Pusher通信送信') && s.status === 'failed');
    let userGuide = '';
    const rawErrMsg = err && (err.message || String(err));

    const errorTitle = t('pusher-error-title');
    if (isOffline && isSendingFailure) {
        userGuide = `\n\n**${errorTitle}**\n${t('pusher-error-offline')}`;
    } else if (
        rawErrMsg &&
        (rawErrMsg.includes('429') ||
            rawErrMsg.includes('402') ||
            rawErrMsg.toLowerCase().includes('rate limit') ||
            rawErrMsg.toLowerCase().includes('quota') ||
            rawErrMsg.includes('Too Many Requests') ||
            rawErrMsg.includes('Over Quota'))
    ) {
        userGuide = `\n\n**${errorTitle}**\n${t('pusher-error-rate-limit')}`;
    } else if (rawErrMsg && (rawErrMsg.includes('Failed to fetch') || rawErrMsg.includes('NetworkError'))) {
        userGuide = `\n\n**${errorTitle}**\n${t('pusher-error-network')}`;
    } else if (
        rawErrMsg &&
        (rawErrMsg.includes('タイムアウト') ||
            rawErrMsg.includes('timeout') ||
            rawErrMsg.includes('timed out') ||
            rawErrMsg.includes('AbortError'))
    ) {
        userGuide = `\n\n**${errorTitle}**\n${t('pusher-error-timeout')}`;
    }

    const errMsg = err && (err.message || String(err));
    const errStack = err && err.stack ? `\n\n\`\`\`\n${err.stack}\n\`\`\`` : '';

    return `### Pusher転送処理 エラーレポート\n\n${tableRows}\n**エラー詳細:** ${errMsg}${userGuide}${errStack}`;
}

let pusherHeartbeatTimer = null;
let pinCountdownInterval = null;
let currentTransferGeneration = 0;

export function stopPusherHeartbeat() {
    if (pusherHeartbeatTimer) {
        clearInterval(pusherHeartbeatTimer);
        pusherHeartbeatTimer = null;
    }
}

export function stopPinCountdown() {
    if (pinCountdownInterval) {
        clearInterval(pinCountdownInterval);
        pinCountdownInterval = null;
    }
}

export function getCurrentTransferGeneration() {
    return currentTransferGeneration;
}

export function stopPusherTransferProcess() {
    currentTransferGeneration++;
    stopPusherHeartbeat();
    stopPinCountdown();

    const boxEls = queryAll('#pin-code-boxes-container .pin-display-box');
    boxEls.forEach((box) => {
        box.textContent = '-';
    });

    const countdownEl = getEl('pin-code-countdown');
    if (countdownEl) countdownEl.textContent = '03:00';

    const statusTextEl = getEl('pusher-sync-status-text');
    if (statusTextEl) {
        statusTextEl.textContent = '準備中...';
        statusTextEl.style.color = 'var(--md-sys-color-primary)';
    }

    const copyPinBtn = getEl('pin-code-copy-btn');
    if (copyPinBtn) {
        copyPinBtn.disabled = true;
        copyPinBtn.onclick = null;
    }
}

export function startPusherHeartbeat(roomId, settingsData, pinCode, generation) {
    stopPusherHeartbeat();
    let isHeartbeatInFlight = false;
    let consecutiveFailures = 0;
    pusherHeartbeatTimer = setInterval(async () => {
        if (generation !== currentTransferGeneration) {
            stopPusherHeartbeat();
            return;
        }
        if (isHeartbeatInFlight) return;
        const accordion = getEl('pwa-settings-pin-accordion') || getEl('pwa-settings-qr-accordion');
        const settingsPopup = getEl(ID_SETTINGS_POPUP);
        if ((!accordion || accordion.open) && (!settingsPopup || !settingsPopup.classList.contains('hidden'))) {
            isHeartbeatInFlight = true;
            try {
                await sendSettingsToPusher(roomId, settingsData, pinCode, undefined);
                if (generation !== currentTransferGeneration) {
                    return;
                }
                consecutiveFailures = 0;
            } catch (e) {
                if (generation !== currentTransferGeneration) {
                    return;
                }
                console.warn('Pusher heartbeat transfer warning:', e);
                consecutiveFailures++;
                if (consecutiveFailures >= 3) {
                    const statusTextEl = getEl('pusher-sync-status-text');
                    if (statusTextEl) {
                        statusTextEl.textContent =
                            '通信エラーが発生したため定期送信を停止しました。コードを再発行してください。';
                        statusTextEl.style.color = '#d32f2f';
                    }
                    stopPusherHeartbeat();
                }
            } finally {
                isHeartbeatInFlight = false;
            }
        } else {
            stopPusherTransferProcess();
        }
    }, 3000);
}

async function startPusherTransferProcess() {
    stopPusherTransferProcess();
    const generation = currentTransferGeneration;

    const statusTextEl = getEl('pusher-sync-status-text');
    const boxEls = queryAll('#pin-code-boxes-container .pin-display-box');
    const countdownEl = getEl('pin-code-countdown');
    const copyPinBtn = getEl('pin-code-copy-btn');
    const errorContainer = getEl('pusher-sync-error-container');
    const errorDetailsEl = getEl('pusher-sync-error-details');
    const copyErrorBtn = getEl('pusher-sync-copy-error-btn');

    if (errorContainer) {
        errorContainer.classList.add('hidden');
    }
    if (errorDetailsEl) {
        errorDetailsEl.textContent = '';
    }

    const steps = [
        { name: '1. 6桁PINコード生成', status: 'pending', detail: '' },
        { name: '2. 設定データ取得', status: 'pending', detail: '' },
        { name: '3. データ暗号化', status: 'pending', detail: '' },
        { name: '4. Pusher通信送信', status: 'pending', detail: '' },
    ];

    let currentStepIdx = 0;

    try {
        if (statusTextEl) statusTextEl.textContent = 'コード生成中...';

        currentStepIdx = 0;
        const pinCode = generate6DigitPin();
        const roomId = `sync-${pinCode}`;
        steps[0].status = 'success';
        steps[0].detail = 'OK';

        currentStepIdx = 1;
        if (statusTextEl) statusTextEl.textContent = 'データ準備 & 暗号化中...';

        const allSettingsRaw = await dbGetAll(STORE_SETTINGS);
        const settingsObj = {};
        const EXCLUDED_TRANSFER_SETTING_KEYS = new Set([
            SETTING_KEY_PWA_SUPPORT,
            SETTING_KEY_ALWAYS_ON_TOP,
            SETTING_KEY_PAUSE_STATE,
            'backupDirectoryHandle',
            'backupConfig',
            'clientId',
            'deletedSyncIds',
            'lastPulledSyncTime',
        ]);
        for (const item of allSettingsRaw) {
            if (item && item.key && !EXCLUDED_TRANSFER_SETTING_KEYS.has(item.key)) {
                settingsObj[item.key] = item.value;
            }
        }
        const categories = await dbGetAll(STORE_CATEGORIES);
        const alarms = await dbGetAll(STORE_ALARMS);

        const settingsData = {
            settings: settingsObj,
            categories,
            alarms,
        };
        steps[1].status = 'success';
        steps[1].detail = 'OK';

        currentStepIdx = 2;
        await encryptPayload(settingsData, pinCode);
        steps[2].status = 'success';
        steps[2].detail = 'OK';

        if (generation !== currentTransferGeneration) {
            return;
        }

        currentStepIdx = 3;
        await sendSettingsToPusher(roomId, settingsData, pinCode, undefined);

        if (generation !== currentTransferGeneration) {
            return;
        }

        steps[3].status = 'success';
        steps[3].detail = 'OK';

        // Update 6-digit PIN display boxes
        if (boxEls.length === 6) {
            for (let i = 0; i < 6; i++) {
                boxEls[i].textContent = pinCode[i];
            }
        }

        if (copyPinBtn) {
            copyPinBtn.disabled = false;
            copyPinBtn.onclick = async () => {
                const success = await copyToClipboard(pinCode);
                if (success) {
                    showToast(t('toast-copied') || 'コピーしました！');
                } else {
                    console.error('Failed to copy PIN code');
                    showToast(t('alert-error') || 'コピーに失敗しました');
                }
            };
        }

        if (statusTextEl) {
            statusTextEl.textContent = '引き継ぎコードを発行しました。スマホ側で入力してください。';
            statusTextEl.style.color = '#2e7d32';
        }

        // Start 3-minute (180,000 ms) countdown timer
        const PIN_DURATION_MS = 180000;
        const startTime = Date.now();

        pinCountdownInterval = setInterval(() => {
            if (generation !== currentTransferGeneration) {
                stopPinCountdown();
                return;
            }
            const elapsed = Date.now() - startTime;
            const remainingMs = Math.max(0, PIN_DURATION_MS - elapsed);
            const totalSec = Math.floor(remainingMs / 1000);
            const m = Math.floor(totalSec / 60);
            const s = totalSec % 60;
            const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

            if (countdownEl) {
                countdownEl.textContent = timeStr;
            }

            if (remainingMs <= 0) {
                stopPusherTransferProcess();
                if (statusTextEl) {
                    statusTextEl.textContent =
                        'コードの有効期限（3分）が切れました。アコーディオンを開き直してください。';
                    statusTextEl.style.color = '#d32f2f';
                }
            }
        }, 1000);

        // Start periodic re-transmission (heartbeat) while accordion is open
        startPusherHeartbeat(roomId, settingsData, pinCode, generation);
    } catch (err) {
        if (generation !== currentTransferGeneration) {
            return;
        }

        console.warn('Pusher transfer warning:', err);
        if (statusTextEl) {
            statusTextEl.textContent = '送信エラーが発生しました';
            statusTextEl.style.color = '#d32f2f';
        }

        if (currentStepIdx < steps.length) {
            steps[currentStepIdx].status = 'failed';
            steps[currentStepIdx].detail = err.message || String(err);
        }

        const reportText = buildPusherErrorReport(steps, err);

        if (errorContainer && errorDetailsEl) {
            errorDetailsEl.textContent = reportText;
            errorContainer.classList.remove('hidden');

            if (copyErrorBtn) {
                copyErrorBtn.onclick = async () => {
                    const success = await copyToClipboard(reportText);
                    if (success) {
                        showToast(t('toast-copied') || 'コピーしました！');
                    } else {
                        console.error('Failed to copy error report');
                        showToast(t('alert-error') || 'コピーに失敗しました');
                    }
                };
            }
        }
    }
}

let pinFailedAttempts = 0;
const MAX_PIN_ATTEMPTS = 3;
let isPinSubmitting = false;

export function setupPinSync() {
    const startBtn = getEl('pwa-start-pin-sync-btn');
    const closeBtn = getEl('pin-sync-close-btn');
    const resetBtn = getEl('pin-reset-attempts-btn');
    const inputs = queryAll('#pin-inputs-container .pin-digit-input');

    if (startBtn) {
        startBtn.onclick = () => {
            openPinSyncModal();
        };
    }

    if (closeBtn) {
        closeBtn.onclick = () => {
            closePinSyncModal();
        };
    }

    if (resetBtn) {
        resetBtn.onclick = () => {
            resetPinSyncAttempts();
        };
    }

    inputs.forEach((input, idx) => {
        input.addEventListener('input', (e) => {
            const rawVal = e.target.value.replace(/\D/g, '');
            if (rawVal.length > 1) {
                const digits = rawVal.slice(0, 6);
                digits.split('').forEach((digit, i) => {
                    if (inputs[i]) {
                        inputs[i].value = digit;
                    }
                });
                if (digits.length === 6) {
                    handlePinSubmit(digits);
                } else if (digits.length > 0 && inputs[digits.length]) {
                    inputs[digits.length].focus();
                    inputs[digits.length].select();
                }
                return;
            }

            e.target.value = rawVal ? rawVal.slice(-1) : '';

            if (e.target.value && idx < inputs.length - 1) {
                inputs[idx + 1].focus();
                inputs[idx + 1].select();
            }

            // Auto-trigger on 6th digit input
            const fullPin = Array.from(inputs)
                .map((i) => i.value)
                .join('');
            if (fullPin.length === 6) {
                handlePinSubmit(fullPin);
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
            } else if (e.key === 'ArrowLeft' && idx > 0) {
                e.preventDefault();
                inputs[idx - 1].focus();
                inputs[idx - 1].select();
            } else if (e.key === 'ArrowRight' && idx < inputs.length - 1) {
                e.preventDefault();
                inputs[idx + 1].focus();
                inputs[idx + 1].select();
            } else if (e.key === 'Backspace' && !input.value && idx > 0) {
                inputs[idx - 1].focus();
            }
        });

        input.addEventListener('paste', (e) => {
            e.preventDefault();
            const pastedData = (e.clipboardData || window.clipboardData)?.getData('text') || '';
            const digits = pastedData.replace(/\D/g, '').slice(0, 6);
            if (!digits) return;
            digits.split('').forEach((digit, i) => {
                if (inputs[i]) {
                    inputs[i].value = digit;
                }
            });
            if (digits.length === 6) {
                handlePinSubmit(digits);
            } else if (digits.length > 0 && inputs[digits.length]) {
                inputs[digits.length].focus();
                inputs[digits.length].select();
            }
        });

        input.addEventListener('focus', () => {
            input.select();
        });
    });
}

export function openPinSyncModal() {
    const modal = getEl('pin-sync-modal');
    if (!modal) return;
    modal.classList.remove('hidden');

    resetPinSyncAttempts();
}

export function closePinSyncModal() {
    const modal = getEl('pin-sync-modal');
    if (modal) modal.classList.add('hidden');
    isPinSubmitting = false;
}

export function resetPinSyncAttempts() {
    pinFailedAttempts = 0;
    isPinSubmitting = false;

    const attemptsCountEl = getEl('pin-attempts-count');
    if (attemptsCountEl) attemptsCountEl.textContent = '3';

    const statusTextEl = getEl('pin-sync-status-text');
    if (statusTextEl) {
        statusTextEl.textContent = '';
        statusTextEl.style.color = 'var(--md-sys-color-primary)';
    }

    const resetBtn = getEl('pin-reset-attempts-btn');
    if (resetBtn) resetBtn.classList.add('hidden');

    const inputs = queryAll('#pin-inputs-container .pin-digit-input');
    inputs.forEach((input) => {
        input.value = '';
        input.disabled = false;
    });

    if (inputs.length > 0) {
        inputs[0].focus();
    }
}

async function handlePinSubmit(pinCode) {
    if (isPinSubmitting || pinFailedAttempts >= MAX_PIN_ATTEMPTS) return;
    isPinSubmitting = true;

    const inputs = queryAll('#pin-inputs-container .pin-digit-input');
    const statusTextEl = getEl('pin-sync-status-text');
    const attemptsCountEl = getEl('pin-attempts-count');
    const resetBtn = getEl('pin-reset-attempts-btn');

    inputs.forEach((input) => (input.disabled = true));

    const updateStatus = (msg) => {
        if (statusTextEl) {
            statusTextEl.textContent = msg;
            statusTextEl.style.color = 'var(--md-sys-color-primary)';
        }
    };

    try {
        updateStatus('接続中...');
        const roomId = `sync-${pinCode}`;

        const payload = await fetchSettingsFromPusher(roomId, pinCode, undefined, 12000, (statusMsg) => {
            updateStatus(statusMsg);
        });

        // 3-Minute Timestamp & Structure Validation (180,000 ms TTL, max 1-min future clock skew)
        validatePinSyncTimestamp(payload?.createdAt);

        updateStatus('設定を適用中...');
        await dbImportTransferredSettings(payload);
        broadcastSync();

        showToast('設定の同期が完了しました');
        if (statusTextEl) {
            statusTextEl.textContent = '設定の同期が完了しました！';
            statusTextEl.style.color = '#2e7d32';
        }

        const transferredLang = payload.settings?.language || payload.settings?.settings?.language;
        if (transferredLang) {
            setLanguage(transferredLang);
            applyLanguage();
        }

        setTimeout(async () => {
            closePinSyncModal();
            lastCategoryRenderData = null;
            location.reload();
        }, 1200);
    } catch (err) {
        console.warn('PIN sync error:', err);
        pinFailedAttempts++;

        const remainingAttempts = Math.max(0, MAX_PIN_ATTEMPTS - pinFailedAttempts);
        if (attemptsCountEl) attemptsCountEl.textContent = String(remainingAttempts);

        if (err.message === 'EXPIRED') {
            const expMsg = '有効期限（3分）が切れています。PC側で新しいコードを発行してください';
            showToast(expMsg);
            if (statusTextEl) {
                statusTextEl.textContent = expMsg;
                statusTextEl.style.color = '#d32f2f';
            }
        } else if (
            err.message &&
            (err.message.includes('timeout') ||
                err.message.includes('timed out') ||
                err.message.includes('タイムアウト'))
        ) {
            const timeoutMsg = `エラー: 接続がタイムアウトしました。通信環境を確認のうえ再度お試しください（残り試行回数: ${remainingAttempts}回）`;
            showToast('通信がタイムアウトしました');
            if (statusTextEl) {
                statusTextEl.textContent = timeoutMsg;
                statusTextEl.style.color = '#d32f2f';
            }
        } else {
            const errMsg = '引き継ぎコードの検証に失敗しました';
            showToast(errMsg);
            if (statusTextEl) {
                statusTextEl.textContent = `エラー: 引き継ぎコードが正しくないか通信に失敗しました（残り試行回数: ${remainingAttempts}回）`;
                statusTextEl.style.color = '#d32f2f';
            }
        }

        if (pinFailedAttempts >= MAX_PIN_ATTEMPTS) {
            if (statusTextEl) {
                statusTextEl.textContent = '試行上限に達しました。PC側で再発行してください';
                statusTextEl.style.color = '#d32f2f';
            }
            if (resetBtn) resetBtn.classList.remove('hidden');
            inputs.forEach((input) => (input.disabled = true));
        } else {
            inputs.forEach((input) => {
                input.value = '';
                input.disabled = false;
            });
            if (inputs.length > 0) {
                inputs[0].focus();
            }
        }
    } finally {
        isPinSubmitting = false;
    }
}

function getAnimationTooltip(metadata, lang) {
    let description = '';
    if (metadata.description) {
        description =
            typeof metadata.description === 'object'
                ? metadata.description[lang] || metadata.description['en'] || ''
                : metadata.description;
    }

    const author = metadata.author;
    if (description || author) {
        const authorText = author || t('anim-unknown-author');
        const authorLine = `${t('anim-author-label')}: ${authorText}`;
        return description ? `${description}\n${authorLine}` : authorLine;
    }
    return '';
}

async function populateAnimationSelectOptions(selectEl, selectedValue) {
    if (!selectEl) return;
    const currentLang = getLanguage();
    selectEl.replaceChildren();

    const noneOpt = createEl('option');
    noneOpt.value = 'none';
    noneOpt.textContent = t('anim-none');
    selectEl.appendChild(noneOpt);

    animations.forEach((anim) => {
        const opt = createEl('option');
        opt.value = anim.id;
        if (typeof anim.metadata.name === 'object') {
            opt.textContent = anim.metadata.name[currentLang] || anim.metadata.name['en'] || anim.id;
        } else {
            opt.textContent = anim.metadata.name;
        }

        opt.title = getAnimationTooltip(anim.metadata, currentLang);
        selectEl.appendChild(opt);
    });

    const customAnims = await getCustomAnimationMetadataMap();
    Object.keys(customAnims)
        .sort((a, b) => {
            const orderA = customAnims[a].order ?? 0;
            const orderB = customAnims[b].order ?? 0;
            return orderA - orderB;
        })
        .forEach((id) => {
            const opt = createEl('option');
            opt.value = id;
            opt.textContent = customAnims[id].name;
            selectEl.appendChild(opt);
        });

    if (selectedValue !== undefined) {
        selectEl.value = selectedValue;
    }
}

async function updateAnimationSelect() {
    const animSelect = getEl(ID_ANIMATION_SELECT);
    if (animSelect) {
        await populateAnimationSelectOptions(animSelect, currentAnimationType);
    }
    const pauseAnimSelect = getEl(ID_PAUSE_ANIMATION_SELECT);
    if (pauseAnimSelect) {
        await populateAnimationSelectOptions(pauseAnimSelect, currentPauseAnimation);
    }
    const pauseThemePalette = getEl(ID_PAUSE_THEME_PALETTE);
    if (pauseThemePalette) {
        renderPauseThemePalette(pauseThemePalette, currentPauseTheme);
    }
}

function renderPauseThemePalette(paletteEl, selectedValue) {
    if (!paletteEl) return;
    paletteEl.replaceChildren();
    const colorKeys = [
        'primary',
        'secondary',
        'tertiary',
        'error',
        'neutral',
        'outline',
        'teal',
        'green',
        'yellow',
        'orange',
        'pink',
        'indigo',
        'brown',
        'cyan',
        'retro-lcd',
        'retro-crt',
        'retro-nixie',
    ];
    colorKeys.forEach((color) => {
        const isSelected = color === selectedValue;
        const opt = createEl('button');
        opt.type = 'button';
        opt.className = `color-option${isSelected ? ' selected' : ''}`;
        opt.style.backgroundColor = getColorCode(color);
        opt.dataset.color = color;
        const themeName = t(`color-${color}`) !== `color-${color}` ? t(`color-${color}`) : color;
        opt.title = themeName;
        opt.setAttribute('aria-label', themeName);
        opt.setAttribute('aria-pressed', String(isSelected));

        const check = createEl('span');
        check.className = 'material-symbols-outlined';
        check.textContent = 'check';
        opt.appendChild(check);

        opt.onclick = async () => {
            currentPauseTheme = color;
            paletteEl.querySelectorAll('.color-option').forEach((o) => {
                const optionIsSelected = o.dataset.color === color;
                o.classList.toggle('selected', optionIsSelected);
                o.setAttribute('aria-pressed', String(optionIsSelected));
            });
            await dbPut(STORE_SETTINGS, { key: SETTING_KEY_PAUSE_THEME, value: color });
            await updateUI();
            broadcastSync();
        };

        paletteEl.appendChild(opt);
    });
}

function updateFontSelect() {
    const fontSelect = getEl(ID_FONT_SELECT);
    if (fontSelect) {
        const currentFont = fontSelect.value;
        const currentLang = getLanguage();

        fontSelect.replaceChildren();
        const filteredFonts = FONTS.filter((f) => f.lang.includes(currentLang));

        filteredFonts.forEach((f) => {
            ensureGoogleFontLoaded(f.value);
            const opt = createEl('option');
            opt.value = f.value;
            opt.textContent = f.name === 'font-system' ? t('font-system') : f.name;
            opt.style.fontFamily = f.value;
            fontSelect.appendChild(opt);
        });

        // If the previously selected font is not in the filtered list, select the first available one
        if (!filteredFonts.some((f) => f.value === currentFont)) {
            if (filteredFonts.length > 0) {
                fontSelect.value = filteredFonts[0].value;
                // We should also update the style since the value changed
                getBody().style.setProperty('--font-family', filteredFonts[0].value);
            }
        } else {
            fontSelect.value = currentFont;
        }
    }
}

async function updateUI() {
    if (timerInterval) clearInterval(timerInterval);

    try {
        await renderCategories();
    } catch (e) {
        console.error('updateUI: Failed to render categories', e);
    }

    try {
        await renderLogs();
    } catch (e) {
        console.error('updateUI: Failed to render logs', e);
    }

    const elements = {
        statusLabel: getEl(ID_STATUS_LABEL),
        pauseBtn: getEl(ID_PAUSE_BTN),
        endBtn: getEl(ID_END_BTN),
        elapsedTime: getEl(ID_ELAPSED_TIME),
        display: getEl(ID_CURRENT_TASK_DISPLAY),
    };

    if (activeTask) {
        let color;
        let categoryAnimation;
        const isPaused = activeTask.category === SYSTEM_CATEGORY_IDLE;

        if (isPaused) {
            color = currentPauseTheme;
            categoryAnimation = currentPauseAnimation;
        } else {
            const cat = await dbGetByName(STORE_CATEGORIES, activeTask.category);
            color = cat ? cat.color : activeTask.color || 'primary';
            categoryAnimation = cat ? cat.animation : 'default';
        }

        if (elements.display) elements.display.className = `cat-${color}`;

        const iconName = isPaused ? 'pause' : 'play_arrow';
        const statusClass = isPaused ? 'status-paused' : 'status-running';
        if (elements.statusLabel) {
            elements.statusLabel.textContent = iconName;
            elements.statusLabel.className = `material-symbols-outlined ${statusClass}`;
            elements.statusLabel.title = isPaused ? t('tooltip-status-paused') : t('tooltip-status-running');
            if (isPaused) {
                elements.statusLabel.classList.add('blink');
            } else {
                elements.statusLabel.classList.remove('blink');
            }
        }
        const displayCategoryName = isPaused ? t('idle-category') : activeTask.category;
        const nameEl = getEl('current-task-name-text');
        if (nameEl) nameEl.textContent = displayCategoryName;

        if (elements.pauseBtn) {
            elements.pauseBtn.replaceChildren();
            const icon = createEl('span');
            icon.className = 'material-symbols-outlined btn-icon';
            const text = createEl('span');
            text.className = 'btn-text';

            if (isPaused) {
                icon.textContent = 'play_arrow';
                text.textContent = t('resume');
                elements.pauseBtn.disabled = !activeTask.resumableCategory;
            } else {
                icon.textContent = 'pause';
                text.textContent = t('pause');
                elements.pauseBtn.disabled = false;
            }
            elements.pauseBtn.appendChild(icon);
            elements.pauseBtn.appendChild(text);
        }
        if (elements.endBtn) elements.endBtn.disabled = false;

        startTimer();
        // Ensure proper animation visibility (called after text content is updated for accurate exclusion)
        applyAnimation(currentAnimationType, categoryAnimation, color, currentCustomAnimSpecHash);
    } else {
        if (currentActiveAnimation !== null) {
            animationEngine?.stop();
            currentActiveAnimation = null;
        }
        // Do not call applyAnimation with global setting here, it resets currentAnimationType potentially
        // instead, just ensure engine is stopped.

        if (elements.display) elements.display.className = '';
        if (elements.statusLabel) {
            elements.statusLabel.textContent = 'stop';
            elements.statusLabel.className = 'material-symbols-outlined status-stopped';
            elements.statusLabel.title = t('tooltip-status-stopped');
        }
        const nameEl = getEl('current-task-name-text');
        if (nameEl) nameEl.textContent = t('status-stopped-name');

        if (elements.pauseBtn) {
            elements.pauseBtn.disabled = true;
            elements.pauseBtn.replaceChildren();
            const icon = createEl('span');
            icon.className = 'material-symbols-outlined btn-icon';
            icon.textContent = 'pause';
            const text = createEl('span');
            text.className = 'btn-text';
            text.textContent = t('pause');
            elements.pauseBtn.appendChild(icon);
            elements.pauseBtn.appendChild(text);
        }
        if (elements.endBtn) elements.endBtn.disabled = true;

        if (elements.elapsedTime) {
            elements.elapsedTime.textContent = '00:00:00';
        }
        document.title = 'QuickLog-Solo';
    }

    // Consolidate timer visibility: The timer remains visible across all states to ensure layout stability.
    if (elements.elapsedTime) {
        elements.elapsedTime.classList.remove('hidden');
        elements.elapsedTime.style.visibility = 'visible';
    }
}

// --- Action Logic ---

async function openReportModal() {
    try {
        reportSelectedDate = new Date();
        reportSelectedDate.setHours(0, 0, 0, 0);

        const logs = await dbGetLogsByTimeRange(Date.now() - LOG_CLEANUP_THRESHOLD_MS);
        reportLogDates = new Set(logs.map((l) => new Date(l.startTime).setHours(0, 0, 0, 0)));

        const state = await getCurrentAppState();
        if (state.reportSettings) {
            reportSettings = state.reportSettings;
            getEl(ID_REPORT_FORMAT_SELECT).value = reportSettings.format;
            getEl(ID_REPORT_EMOJI_SELECT).value = reportSettings.emoji;
            getEl(ID_REPORT_ENDTIME_SELECT).value = reportSettings.endTime;
            updateDurationSelectOptions(reportSettings.format);
            getEl(ID_REPORT_DURATION_SELECT).value = reportSettings.duration;
            getEl(ID_REPORT_ADJUST_SELECT).value = reportSettings.adjust || 'none';
        } else {
            updateDurationSelectOptions(getEl(ID_REPORT_FORMAT_SELECT).value);
        }

        updateReportUI();
        getEl(ID_REPORT_MODAL)?.classList.remove('hidden');
    } catch (err) {
        console.error('QuickLog-Solo: Failed to open report modal:', err);
        showToast(t('alert-error') || 'Operation failed');
    }
}

async function openTagAggregationModal() {
    try {
        tagAggregationSelectedDate = new Date();
        tagAggregationSelectedDate.setHours(0, 0, 0, 0);

        const logs = await dbGetLogsByTimeRange(Date.now() - LOG_CLEANUP_THRESHOLD_MS);
        reportLogDates = new Set(logs.map((l) => new Date(l.startTime).setHours(0, 0, 0, 0)));

        await updateTagAggregationUI();
        getEl(ID_TAG_AGGREGATION_MODAL)?.classList.remove('hidden');
    } catch (err) {
        console.error('QuickLog-Solo: Failed to open tag aggregation modal:', err);
        showToast(t('alert-error') || 'Operation failed');
    }
}

function updateDurationSelectOptions(format) {
    const select = getEl(ID_REPORT_DURATION_SELECT);
    if (!select) return;

    const currentValue = select.value;
    select.replaceChildren();

    const addOption = (value, i18nKey) => {
        const opt = createEl('option');
        opt.value = value;
        opt.textContent = t(i18nKey);
        opt.setAttribute('data-i18n', i18nKey);
        select.appendChild(opt);
    };

    addOption('none', 'report-duration-none');

    if (format === 'csv' || format === 'tsv') {
        addOption('right', 'report-endtime-show'); // Use "Show" (あり) label for "right"
        if (currentValue === 'bottom') {
            select.value = 'right';
            reportSettings.duration = 'right';
        } else {
            select.value = currentValue;
        }
    } else {
        addOption('right', 'report-duration-right');
        addOption('bottom', 'report-duration-bottom');
        select.value = currentValue;
    }
}

async function updateReportUI() {
    const d = reportSelectedDate;
    const days = t('day-names');
    const dateStr = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} (${days[d.getDay()]})`;
    getEl(ID_REPORT_DATE_TEXT).textContent = dateStr;

    const startOfDay = d.getTime();
    const endOfDay = startOfDay + 24 * 60 * 60 * 1000 - 1;
    const dayLogs = (await dbGetLogsByTimeRange(startOfDay, endOfDay))
        .filter((l) => l.endTime)
        .sort((a, b) => a.startTime - b.startTime);

    const reportText = generateReport(dayLogs, {
        ...reportSettings,
        idleText: t('idle-category-log'),
        headerTime: t('report-header-time'),
        headerCategory: t('report-header-category'),
    });
    getEl(ID_REPORT_PREVIEW).textContent = reportText || t('no-logs-for-day');
}

async function saveReportSettings() {
    await dbPut(STORE_SETTINGS, { key: SETTING_KEY_REPORT_SETTINGS, value: reportSettings });
}

async function moveReportDate(delta) {
    reportSelectedDate = moveSelectedDate(reportSelectedDate, delta);
    updateReportUI();
}

async function moveTagAggregationDate(delta) {
    tagAggregationSelectedDate = moveSelectedDate(tagAggregationSelectedDate, delta);
    updateTagAggregationUI();
}

function moveSelectedDate(currentDate, delta) {
    const logDates = [...reportLogDates].sort((a, b) => a - b);
    const today = new Date().setHours(0, 0, 0, 0);

    let current = currentDate.getTime();
    let newDate = currentDate;

    if (delta < 0) {
        // Find previous date with logs
        const prevDates = logDates.filter((d) => d < current);
        if (prevDates.length > 0) {
            newDate = new Date(prevDates[prevDates.length - 1]);
        }
    } else {
        // Find next date with logs, up to today
        const nextDates = logDates.filter((d) => d > current && d <= today);
        if (nextDates.length > 0) {
            newDate = new Date(nextDates[0]);
        } else if (current < today) {
            newDate = new Date(today);
        }
    }
    return newDate;
}

async function renderReportCalendar() {
    renderCalendar(ID_REPORT_CALENDAR_CONTAINER, reportSelectedDate, (date) => {
        reportSelectedDate = new Date(date);
        updateReportUI();
    });
}

async function renderTagAggregationCalendar() {
    renderCalendar(ID_TAG_AGGREGATION_CALENDAR_CONTAINER, tagAggregationSelectedDate, (date) => {
        tagAggregationSelectedDate = new Date(date);
        updateTagAggregationUI();
    });
}

function renderCalendar(containerId, selectedDate, onSelect) {
    const container = getEl(containerId);
    container.replaceChildren();

    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();

    const table = createEl('table');
    table.className = 'calendar-table';

    // Header
    const days = t('day-names');
    const headerRow = createEl('tr');
    days.forEach((day) => {
        const th = createEl('th');
        th.textContent = day;
        headerRow.appendChild(th);
    });
    table.appendChild(headerRow);

    let date = 1;
    for (let i = 0; i < 6; i++) {
        const row = createEl('tr');
        for (let j = 0; j < 7; j++) {
            const td = createEl('td');
            if (i === 0 && j < firstDay) {
                // Empty
            } else if (date > lastDate) {
                // Empty
            } else {
                const currentDate = new Date(year, month, date).setHours(0, 0, 0, 0);
                td.textContent = date;
                if (reportLogDates.has(currentDate)) {
                    td.classList.add('has-logs');
                }
                if (currentDate === selectedDate.getTime()) {
                    td.classList.add('selected');
                }
                if (currentDate === new Date().setHours(0, 0, 0, 0)) {
                    td.classList.add('today');
                }

                td.onclick = (e) => {
                    e.stopPropagation();
                    onSelect(currentDate);
                    container.classList.add('hidden');
                };
                date++;
            }
            row.appendChild(td);
        }
        table.appendChild(row);
        if (date > lastDate) break;
    }

    container.appendChild(table);
}

async function updateTagAggregationUI() {
    const d = tagAggregationSelectedDate;
    const days = t('day-names');
    const dateStr = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} (${days[d.getDay()]})`;
    getEl(ID_TAG_AGGREGATION_DATE_TEXT).textContent = dateStr;

    const startOfDay = d.getTime();
    const endOfDay = startOfDay + 24 * 60 * 60 * 1000 - 1;
    const dayLogs = (await dbGetLogsByTimeRange(startOfDay, endOfDay)).filter((l) => l.endTime);

    const { tagAgg, noTagDuration, totalWorkDuration } = calculateTagAggregation(dayLogs);

    const table = getEl(ID_TAG_AGGREGATION_TABLE);
    table.replaceChildren();

    const sortedTags = Object.keys(tagAgg).sort((a, b) => a.localeCompare(b));

    if (dayLogs.length === 0) {
        const row = createEl('tr');
        const cell = createEl('td');
        cell.textContent = t('no-logs-for-day');
        cell.colSpan = 3;
        cell.style.textAlign = 'center';
        row.appendChild(cell);
        table.appendChild(row);
        return;
    }

    const appendAggregationRow = (label, ms) => {
        const row = createEl('tr');

        const nameCell = createEl('td');
        nameCell.className = 'tag-name-cell';
        nameCell.textContent = label;
        nameCell.title = label;
        row.appendChild(nameCell);

        const durCell = createEl('td');
        durCell.className = 'tag-duration-cell';
        const totalMinutes = Math.round(ms / 60000);
        const h = Math.floor(totalMinutes / 60);
        const m = totalMinutes % 60;
        durCell.textContent = `${h}:${String(m).padStart(2, '0')}`;
        row.appendChild(durCell);

        const copyCell = createEl('td');
        copyCell.className = 'tag-copy-cell';
        const copyBtn = createEl('button');
        copyBtn.className = 'tag-copy-btn material-symbols-outlined';
        copyBtn.textContent = 'content_paste';
        copyBtn.title = t('btn-copy');
        copyBtn.onclick = async () => {
            const text = durCell.textContent;
            const success = await copyToClipboard(text);
            if (success) {
                showToast(t('toast-copied'));
            } else {
                console.error('Failed to copy tag aggregation text');
                showToast(t('alert-error') || 'コピーに失敗しました');
            }
        };
        copyCell.appendChild(copyBtn);
        row.appendChild(copyCell);

        table.appendChild(row);
    };

    // 1. Tag rows
    sortedTags.forEach((tag) => {
        appendAggregationRow(tag, tagAgg[tag]);
    });

    // 2. Special row: (No Tags)
    appendAggregationRow(t('no-tags'), noTagDuration);

    // 3. Special row: Total Work Time
    appendAggregationRow(t('total-work-time'), totalWorkDuration);
}

function showToast(message = t('toast-done')) {
    const toast = getEl(ID_TOAST);
    if (toast) {
        toast.innerText = message;
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), TOAST_DURATION_MS);
    }
}

function showConfirm(message) {
    return new Promise((resolve) => {
        const modal = getEl(ID_CONFIRM_MODAL);
        const msgEl = getEl(ID_CONFIRM_MESSAGE);
        const okBtn = getEl(ID_CONFIRM_OK_BTN);
        const cancelBtn = getEl(ID_CONFIRM_CANCEL_BTN);

        if (!modal || !msgEl || !okBtn || !cancelBtn) {
            // 自前モーダルが無い環境では標準 confirm() に頼らず、実行しない側に倒す
            console.warn('QuickLog-Solo: confirm modal not found:', message);
            resolve(false);
            return;
        }

        msgEl.innerText = message;
        modal.classList.remove('hidden');

        const cleanup = (result) => {
            modal.classList.add('hidden');
            okBtn.onclick = null;
            cancelBtn.onclick = null;
            resolve(result);
        };

        okBtn.onclick = () => cleanup(true);
        cancelBtn.onclick = () => cleanup(false);
    });
}

/**
 * Shows a multi-choice modal.
 * @param {string} message
 * @param {Array<{label: string, value: any, class?: string}>} choices
 * @returns {Promise<any>}
 */
function showMultiChoice(message, choices) {
    return new Promise((resolve) => {
        const modal = getEl('multi-choice-modal');
        const msgEl = getEl('multi-choice-message');
        const container = getEl('multi-choice-btn-container');

        if (!modal || !msgEl || !container) {
            // Fallback: use simple confirm or alert
            console.warn('Multi-choice modal not found, falling back');
            resolve(choices[0].value);
            return;
        }

        msgEl.innerText = message;
        container.replaceChildren();

        choices.forEach((choice) => {
            const btn = createEl('button');
            btn.textContent = choice.label;
            if (choice.class) btn.className = choice.class;
            btn.onclick = () => {
                modal.classList.add('hidden');
                resolve(choice.value);
            };
            container.appendChild(btn);
        });

        modal.classList.remove('hidden');
    });
}

/**
 * Shows the sync setup modal and waits for user choice.
 * @returns {Promise<{settingsMode: string, historyMode: string}|null>}
 */
function showSyncSetupModal() {
    return new Promise((resolve) => {
        const modal = getEl('sync-setup-modal');
        const okBtn = getEl('sync-setup-ok-btn');
        const cancelBtn = getEl('sync-setup-cancel-btn');
        const settingsRadios = document.querySelectorAll('input[name="settings-sync-mode"]');
        const historyRadios = document.querySelectorAll('input[name="history-sync-mode"]');

        if (!modal || !okBtn || !cancelBtn) {
            resolve(null);
            return;
        }

        // Reset state
        settingsRadios.forEach((r) => (r.checked = false));
        historyRadios.forEach((r) => (r.checked = false));
        okBtn.disabled = true;

        const updateOkButton = () => {
            const settingsSelected = [...settingsRadios].some((r) => r.checked);
            const historySelected = [...historyRadios].some((r) => r.checked);
            okBtn.disabled = !(settingsSelected && historySelected);
        };

        settingsRadios.forEach((r) => (r.onchange = updateOkButton));
        historyRadios.forEach((r) => (r.onchange = updateOkButton));

        okBtn.onclick = () => {
            const settingsMode = [...settingsRadios].find((r) => r.checked)?.value;
            const historyMode = [...historyRadios].find((r) => r.checked)?.value;
            modal.classList.add('hidden');
            resolve({ settingsMode, historyMode });
        };

        cancelBtn.onclick = () => {
            modal.classList.add('hidden');
            resolve(null);
        };

        modal.classList.remove('hidden');
    });
}

// --- Alarms ---

/**
 * Shared helper to construct launch URLs for local/remote subprojects.
 *
 * @param {string} extensionPath - Path inside Chrome Extension.
 * @param {string} webPath - Relative/absolute path on standard web.
 * @param {Record<string, string>} params - Query parameters to append.
 * @returns {string} The constructed project URL.
 */
function getLaunchProjectUrl(extensionPath, webPath, params) {
    const isExtension = window.location.protocol === 'chrome-extension:';
    let baseUrl = isExtension ? chrome.runtime.getURL(extensionPath) : webPath;

    // For local development or testing on web, resolve absolute production URLs to local relative paths
    if (!isExtension && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        if (webPath.startsWith('https://masanori-satake.github.io/QuickLog-Solo/projects/')) {
            baseUrl = webPath.replace('https://masanori-satake.github.io/QuickLog-Solo/projects/', '../');
        }
    }

    const urlObj = new URL(baseUrl, window.location.href);
    for (const [key, value] of Object.entries(params)) {
        urlObj.searchParams.set(key, value);
    }
    return urlObj.toString();
}

/**
 * Helper to launch or focus an existing editor tab.
 * @param {string} localPath - Path inside Chrome Extension.
 * @param {string} fallbackUrl - Relative/absolute path on standard web.
 * @param {Record<string, string>} params - Query parameters to append.
 * @param {string} windowName - Target window name for non-extension duplicate prevention.
 */
async function launchOrFocusTab(localPath, fallbackUrl, params, windowName) {
    const isExtension = window.location.protocol === 'chrome-extension:';
    const url = getLaunchProjectUrl(localPath, fallbackUrl, params);

    if (isExtension && typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const extensionUrlBase = chrome.runtime.getURL(localPath);
        const queryUrlPattern = `${extensionUrlBase}*`;

        try {
            const tabs = await new Promise((resolve) => {
                chrome.tabs.query({ url: queryUrlPattern }, resolve);
            });

            if (tabs && tabs.length > 0) {
                const tab = tabs[0];
                chrome.tabs.update(tab.id, { active: true });
                if (tab.windowId) {
                    chrome.windows.update(tab.windowId, { focused: true });
                }
                return;
            }
        } catch (error) {
            console.error('Failed to query or update existing tab:', error);
        }
    }

    if (windowName && windowName !== '_blank') {
        const win = window.open('', windowName);
        if (win) {
            try {
                // Try to read the window's location to determine if it's blank or already navigated
                const href = win.location.href;
                if (href && href !== 'about:blank') {
                    // Window exists and has navigated to a URL - just focus it
                    win.focus();
                    return;
                } else {
                    // Window exists but is blank - navigate it to the target URL
                    win.location.replace(url);
                    win.focus();
                    return;
                }
            } catch (error) {
                // SecurityError means the window navigated to a cross-origin URL (not blank)
                // Just focus the existing window without navigating it
                if (error.name === 'SecurityError') {
                    try {
                        win.focus();
                    } catch (focusError) {
                        console.warn('Failed to focus existing cross-origin window:', focusError);
                    }
                    return;
                } else {
                    // Unexpected error - log and fall through to fallback
                    console.warn('Unexpected error checking window location:', error);
                }
            }
        }
        // Fallback: win is null/undefined (popup blocked or window couldn't be obtained)
        window.open(url, windowName);
    } else {
        window.open(url, '_blank', 'noopener');
    }
}

/**
 * Helper to launch editor with standard parameters (language, theme, from: 'app').
 * @param {string} localPath - Path inside Chrome Extension.
 * @param {string} fallbackUrl - Relative/absolute path on standard web.
 * @param {string} windowName - Target window name.
 */
function launchEditor(localPath, fallbackUrl, windowName) {
    const lang = getLanguage();
    const resolvedTheme = document.body.classList.contains('theme-dark') ? 'dark' : 'light';
    const params = {
        lang,
        theme: resolvedTheme,
        from: 'app',
    };
    launchOrFocusTab(localPath, fallbackUrl, params, windowName);
}

async function renderBusinessDays() {
    const container = getEl(ID_BUSINESS_DAYS_CONTAINER);
    if (!container) return;

    let state = {};
    try {
        state = await getCurrentAppState();
    } catch (err) {
        console.error('QuickLog-Solo: Failed to load state for business days:', err);
    }
    const businessDays = state.businessDays || [1, 2, 3, 4, 5];

    container.replaceChildren();

    const currentLang = getLanguage();
    const formatter = new Intl.DateTimeFormat(currentLang === 'auto' ? undefined : currentLang, { weekday: 'narrow' });

    // 0: Sun, 1: Mon, ..., 6: Sat
    // To display Sun-Sat, use [0, 1, 2, 3, 4, 5, 6]
    [0, 1, 2, 3, 4, 5, 6].forEach((day) => {
        // Let's use a known date: 2024-01-07 is Sunday
        const d = new Date(2024, 0, 7 + day);
        const label = formatter.format(d);

        const chip = createEl('button');
        chip.className = 'filter-chip' + (businessDays.includes(day) ? ' active' : '');
        if (day === 0) chip.classList.add('sunday');
        if (day === 6) chip.classList.add('saturday');
        chip.textContent = label;
        chip.disabled = true;
        chip.setAttribute('aria-disabled', 'true');
        const isActive = businessDays.includes(day);
        chip.setAttribute('aria-label', `${label} (${isActive ? 'active' : 'inactive'})`);
        chip.style.cursor = 'default';
        container.appendChild(chip);
    });

    // Check if the edit button is already added. If not, add it right after the container.
    let editBtn = getEl('business-days-edit-btn');
    if (!editBtn) {
        editBtn = createEl('button');
        editBtn.id = 'business-days-edit-btn';
        editBtn.className = 'icon-btn';
        editBtn.title = t('tooltip-edit-business-days');
        editBtn.setAttribute('data-i18n-title', 'tooltip-edit-business-days');
        editBtn.style.verticalAlign = 'middle';

        const editIcon = createEl('span');
        editIcon.className = 'material-symbols-outlined';
        editIcon.textContent = 'edit';
        editBtn.appendChild(editIcon);

        editBtn.onclick = () => {
            launchEditor('projects/alarm-editor/index.html', ALARM_EDITOR_URL, 'quicklog_alarm_editor');
        };

        const parent = container.parentElement;
        if (parent) {
            let wrapper = parent.querySelector('.business-days-wrapper');
            if (!wrapper) {
                wrapper = createEl('div');
                wrapper.className = 'business-days-wrapper';
                wrapper.style.display = 'flex';
                wrapper.style.alignItems = 'center';
                wrapper.style.gap = '8px';

                // insert wrapper before container
                parent.insertBefore(wrapper, container);
                wrapper.appendChild(container);
            }
            wrapper.appendChild(editBtn);
        }
    } else {
        editBtn.title = t('tooltip-edit-business-days');
        editBtn.setAttribute('data-i18n-title', 'tooltip-edit-business-days');
    }

    if (isPWAMode()) {
        editBtn.disabled = true;
        editBtn.setAttribute('aria-disabled', 'true');
    } else {
        editBtn.disabled = false;
        editBtn.removeAttribute('aria-disabled');
    }
}

async function renderAlarmList() {
    const list = getEl(ID_ALARM_LIST);
    if (!list) return;

    const alarmEditorNotice = getEl('alarm-editor-extension-notice');
    const alarmEditorLink = getEl('alarm-editor-link');
    if (alarmEditorNotice) {
        if (isPWAMode()) {
            alarmEditorNotice.classList.remove('hidden');
            if (alarmEditorLink) {
                alarmEditorLink.disabled = true;
                alarmEditorLink.style.opacity = '0.5';
                alarmEditorLink.style.pointerEvents = 'none';
            }
        } else {
            alarmEditorNotice.classList.add('hidden');
            if (alarmEditorLink) {
                alarmEditorLink.disabled = false;
                alarmEditorLink.style.opacity = '1';
                alarmEditorLink.style.pointerEvents = 'auto';
            }
        }
    }

    let alarms = [];
    try {
        alarms = await dbGetAll(STORE_ALARMS);
    } catch (err) {
        console.error('QuickLog-Solo: Failed to get alarms:', err);
    }
    alarms.sort((a, b) => (a.order ?? a.id ?? 0) - (b.order ?? b.id ?? 0));

    const activeEl = document.activeElement;
    if (activeEl && list.contains(activeEl) && !activeEl.classList.contains('alarm-enabled')) {
        return;
    }

    list.replaceChildren();

    alarms.forEach((alarm) => {
        const item = createEl('div');
        item.className = 'alarm-item';

        // Row 1: Enabled, Time, Confirmation
        const row1 = createEl('div');
        row1.className = 'alarm-row';

        const enabledLabel = createEl('label');
        enabledLabel.className = 'alarm-enabled-label';
        const enabledCheck = createEl('input');
        enabledCheck.type = 'checkbox';
        enabledCheck.className = 'alarm-enabled';
        enabledCheck.checked = alarm.enabled;
        const enabledText = createEl('span');
        enabledText.setAttribute('data-i18n', 'alarm-label-enabled');
        enabledText.textContent = t('alarm-label-enabled');
        enabledLabel.appendChild(enabledCheck);
        enabledLabel.appendChild(enabledText);

        const timeText = createEl('span');
        timeText.className = 'alarm-field-value alarm-time';
        timeText.textContent = alarm.time || '09:00';
        timeText.style.cursor = 'default';
        timeText.style.fontWeight = 'bold';
        timeText.style.fontSize = '1.1rem';

        const confirmIcon = createEl('span');
        confirmIcon.className = 'material-symbols-outlined';
        confirmIcon.textContent = 'task_alt';

        const confirmValue = createEl('span');
        confirmValue.className = 'alarm-field-value alarm-confirm';
        confirmValue.style.cursor = 'default';
        if (alarm.requireConfirmation) {
            confirmValue.appendChild(confirmIcon);
        } else {
            confirmValue.textContent = '-';
        }

        row1.appendChild(enabledLabel);
        row1.appendChild(timeText);
        row1.appendChild(confirmValue);

        // Row 2: Type Selection
        const rowType = createEl('div');
        rowType.className = 'alarm-row';
        const typeLabel = createEl('span');
        typeLabel.className = 'alarm-label';
        typeLabel.setAttribute('data-i18n', 'alarm-label-type');
        typeLabel.textContent = t('alarm-label-type');
        const typeText = createEl('span');
        typeText.className = 'alarm-field-value alarm-type';
        typeText.textContent = t(`alarm-type-${alarm.type || 'daily'}`);
        typeText.style.cursor = 'default';
        rowType.appendChild(typeLabel);
        rowType.appendChild(typeText);

        // Row Weekly: Days Selection
        const rowWeekly = createEl('div');
        rowWeekly.className = 'alarm-row' + (alarm.type !== 'weekly' ? ' hidden' : '');
        const weeklyLabel = createEl('span');
        weeklyLabel.className = 'alarm-label';
        weeklyLabel.setAttribute('data-i18n', 'tab-alarms');
        weeklyLabel.textContent = t('tab-alarms');
        const weeklyContainer = createEl('div');
        weeklyContainer.className = 'filter-chips';
        const currentLang = getLanguage();
        const formatter = new Intl.DateTimeFormat(currentLang === 'auto' ? undefined : currentLang, {
            weekday: 'narrow',
        });
        [0, 1, 2, 3, 4, 5, 6].forEach((day) => {
            const d = new Date(2024, 0, 7 + day);
            const chip = createEl('button');
            chip.className = 'filter-chip' + ((alarm.daysOfWeek || []).includes(day) ? ' active' : '');
            if (day === 0) chip.classList.add('sunday');
            if (day === 6) chip.classList.add('saturday');
            const label = formatter.format(d);
            chip.textContent = label;
            chip.disabled = true;
            chip.setAttribute('aria-disabled', 'true');
            const isActive = (alarm.daysOfWeek || []).includes(day);
            chip.setAttribute('aria-label', `${label} (${isActive ? 'active' : 'inactive'})`);
            chip.style.cursor = 'default';
            weeklyContainer.appendChild(chip);
        });
        rowWeekly.appendChild(weeklyLabel);
        rowWeekly.appendChild(weeklyContainer);

        // Row Monthly Date
        const rowMonthlyDate = createEl('div');
        rowMonthlyDate.className = 'alarm-row' + (alarm.type !== 'monthly_date' ? ' hidden' : '');
        const mDateLabel = createEl('span');
        mDateLabel.className = 'alarm-label';
        mDateLabel.setAttribute('data-i18n', 'label-day');
        mDateLabel.textContent = t('label-day');
        const mDateText = createEl('span');
        mDateText.className = 'alarm-field-value alarm-day-of-month';
        mDateText.textContent = alarm.dayOfMonth || 1;
        mDateText.style.cursor = 'default';
        rowMonthlyDate.appendChild(mDateLabel);
        rowMonthlyDate.appendChild(mDateText);

        // Row Monthly End
        const rowMonthlyEnd = createEl('div');
        rowMonthlyEnd.className = 'alarm-row' + (alarm.type !== 'monthly_end_relative' ? ' hidden' : '');
        const mEndPreLabel = createEl('span');
        mEndPreLabel.className = 'alarm-label';
        mEndPreLabel.setAttribute('data-i18n', 'label-before-end-1');
        mEndPreLabel.textContent = t('label-before-end-1');
        const mEndText = createEl('span');
        mEndText.className = 'alarm-field-value alarm-days-before-end';
        mEndText.textContent = alarm.daysBeforeEnd || 0;
        mEndText.style.cursor = 'default';
        const mEndPostLabel = createEl('span');
        mEndPostLabel.setAttribute('data-i18n', 'label-before-end-2');
        mEndPostLabel.textContent = t('label-before-end-2');
        rowMonthlyEnd.appendChild(mEndPreLabel);
        rowMonthlyEnd.appendChild(mEndText);
        rowMonthlyEnd.appendChild(mEndPostLabel);

        // Row Holiday Adjustment
        const rowHoliday = createEl('div');
        rowHoliday.className = 'alarm-row' + (alarm.type === 'none' ? ' hidden' : '');
        const holidayLabel = createEl('span');
        holidayLabel.className = 'alarm-label';
        holidayLabel.setAttribute('data-i18n', 'alarm-label-holiday-adjustment');
        holidayLabel.textContent = t('alarm-label-holiday-adjustment');
        const holidayText = createEl('span');
        holidayText.className = 'alarm-field-value alarm-holiday-adj';
        holidayText.textContent = t(`alarm-adj-${alarm.holidayAdjustment || 'none'}`);
        holidayText.style.cursor = 'default';
        rowHoliday.appendChild(holidayLabel);
        rowHoliday.appendChild(holidayText);

        // Row Message
        const rowMsg = createEl('div');
        rowMsg.className = 'alarm-row';
        const msgLabel = createEl('span');
        msgLabel.className = 'alarm-label';
        msgLabel.setAttribute('data-i18n', 'alarm-label-message');
        msgLabel.textContent = t('alarm-label-message');
        const msgText = createEl('span');
        msgText.className = 'alarm-field-value alarm-message';
        msgText.textContent = alarm.message || '';
        msgText.style.cursor = 'default';
        rowMsg.appendChild(msgLabel);
        rowMsg.appendChild(msgText);

        // Row Action
        const rowAction = createEl('div');
        rowAction.className = 'alarm-row';
        const actionLabel = createEl('span');
        actionLabel.className = 'alarm-label';
        actionLabel.setAttribute('data-i18n', 'alarm-label-action');
        actionLabel.textContent = t('alarm-label-action');
        const actionText = createEl('span');
        actionText.className = 'alarm-field-value alarm-action';
        actionText.textContent = t(`alarm-action-${alarm.action || 'none'}`);
        actionText.style.cursor = 'default';
        rowAction.appendChild(actionLabel);
        rowAction.appendChild(actionText);

        // Row Category
        const rowCategory = createEl('div');
        rowCategory.className = 'alarm-row' + (alarm.action !== 'start' ? ' hidden' : '');
        const catLabel = createEl('span');
        catLabel.className = 'alarm-label';
        catLabel.setAttribute('data-i18n', 'alarm-label-action-category');
        catLabel.textContent = t('alarm-label-action-category');
        const catText = createEl('span');
        catText.className = 'alarm-field-value alarm-category';
        catText.textContent = alarm.actionCategory || '';
        catText.style.cursor = 'default';
        rowCategory.appendChild(catLabel);
        rowCategory.appendChild(catText);

        item.appendChild(row1);
        item.appendChild(rowType);
        item.appendChild(rowWeekly);
        item.appendChild(rowMonthlyDate);
        item.appendChild(rowMonthlyEnd);
        item.appendChild(rowHoliday);
        item.appendChild(rowMsg);
        item.appendChild(rowAction);
        item.appendChild(rowCategory);

        enabledCheck.onchange = async () => {
            alarm.enabled = enabledCheck.checked;
            await dbPut(STORE_ALARMS, alarm);
            broadcastSync('alarms-updated');
        };

        list.appendChild(item);
    });
}

// --- Category Editor ---

function getColorCode(color) {
    // These are fallback codes for the editor, matching the refined palette in css/m3-theme.css.
    const codes = {
        primary: '#1976d2',
        secondary: '#7cb342',
        tertiary: '#8e24aa',
        error: '#d32f2f',
        neutral: '#546e7a',
        outline: '#9e9e9e',
        teal: '#0097a7',
        green: '#388e3c',
        yellow: '#fbc02d',
        orange: '#ffa000',
        pink: '#d81b60',
        indigo: '#5e35b1',
        brown: '#6d4c41',
        cyan: '#039be5',
        'retro-lcd': '#9bbc0f',
        'retro-crt': '#33ff33',
        'retro-nixie': '#ff5500',
    };
    return codes[color] || '#1976d2';
}

async function updateBackupUI() {
    const hasHandle = !!backupManager.directoryHandle;

    const dirNameEl = getEl('backup-directory-name');
    if (dirNameEl) {
        dirNameEl.textContent = backupManager.directoryHandle
            ? backupManager.directoryHandle.name
            : t('backup-not-selected');
    }

    const lastTimeDisplay = getEl(ID_BACKUP_LAST_TIME_DISPLAY);
    if (lastTimeDisplay) {
        const config = backupManager.config;
        lastTimeDisplay.textContent = config.lastBackupTime ? new Date(config.lastBackupTime).toLocaleString() : '-';
    }

    const statusIndicator = getEl(ID_BACKUP_STATUS_INDICATOR);
    if (statusIndicator) {
        if (backupManager.status === 'success') {
            statusIndicator.textContent = t('backup-status-success');
        } else if (backupManager.status === 'failed') {
            statusIndicator.textContent = t('backup-status-failed');
        } else if (backupManager.status === 'syncing') {
            statusIndicator.textContent = t('backup-status-syncing');
        } else {
            statusIndicator.textContent = '';
        }
    }

    const executeBtn = getEl(ID_BACKUP_EXECUTE_BTN);
    if (executeBtn) {
        executeBtn.disabled = !hasHandle || backupManager.isSyncing;
    }

    const changeDirBtn = getEl(ID_BACKUP_CHANGE_DIR_BTN);
    if (changeDirBtn) {
        changeDirBtn.disabled = backupManager.isSyncing;
    }

    const restoreBtn = getEl('restore-configured-btn');
    if (restoreBtn) {
        restoreBtn.disabled = !hasHandle || backupManager.isSyncing;
    }

    backupManager.getFileCount().then((count) => {
        const fileCountDisplay = getEl(ID_BACKUP_FILE_COUNT_DISPLAY);
        if (fileCountDisplay) {
            fileCountDisplay.textContent = `${count} ${t('backup-file-count-unit')}`;
        }
    });
}

async function renderCategoryList() {
    const makerExtensionNotice = getEl('maker-extension-notice');
    const launchMakerBtn = getEl('launch-maker-btn');
    if (makerExtensionNotice) {
        if (isPWAMode()) {
            makerExtensionNotice.classList.remove('hidden');
            if (launchMakerBtn) {
                launchMakerBtn.disabled = true;
                launchMakerBtn.style.opacity = '0.5';
                launchMakerBtn.style.pointerEvents = 'none';
            }
        } else {
            makerExtensionNotice.classList.add('hidden');
            if (launchMakerBtn) {
                launchMakerBtn.disabled = false;
                launchMakerBtn.style.opacity = '1';
                launchMakerBtn.style.pointerEvents = 'auto';
            }
        }
    }

    const list = getEl(ID_CATEGORY_EDITOR_LIST);
    if (!list) return;
    let categories = [];
    try {
        categories = await dbGetAll(STORE_CATEGORIES);
    } catch (err) {
        console.error('QuickLog-Solo: Failed to get categories:', err);
    }
    categories = categories
        .filter((c) => c.name !== SYSTEM_CATEGORY_IDLE)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    list.replaceChildren();

    const lang = getLanguage();
    const customAnims = await getCustomAnimationMetadataMap();

    categories.forEach((cat) => {
        const item = createEl('div');
        const isPageBreak = (cat.name || '').startsWith(SYSTEM_CATEGORY_PAGE_BREAK);
        item.className = 'category-editor-item category-readonly-item' + (isPageBreak ? ' page-break-item' : '');
        item.style.cursor = 'default';
        item.dataset.id = cat.id;

        if (isPageBreak) {
            const row = createEl('div');
            row.className = 'cat-editor-row row-1';

            const pbLabel = createEl('span');
            pbLabel.className = 'page-break-label';
            const pbIcon = createEl('span');
            pbIcon.className = 'material-symbols-outlined';
            pbIcon.style.verticalAlign = 'middle';
            pbIcon.style.marginRight = '4px';
            pbIcon.textContent = 'insert_page_break';
            const pbText = createEl('span');
            pbText.style.verticalAlign = 'middle';
            pbText.textContent = t('page-break');
            pbLabel.appendChild(pbIcon);
            pbLabel.appendChild(pbText);
            row.appendChild(pbLabel);
            item.appendChild(row);
        } else {
            // Row 1: Color swatch + Name
            const row1 = createEl('div');
            row1.className = 'cat-editor-row row-1';
            row1.style.display = 'flex';
            row1.style.alignItems = 'center';
            row1.style.gap = '8px';

            const swatch = createEl('span');
            swatch.className = 'category-readonly-swatch';
            swatch.style.backgroundColor = getColorCode(cat.color);

            const retroMap = { 'retro-lcd': 'L', 'retro-crt': 'C', 'retro-nixie': 'N' };
            const retroTextColor = { 'retro-lcd': '#0f380f', 'retro-crt': '#030c04', 'retro-nixie': '#1a0800' };
            if (retroMap[cat.color]) {
                swatch.textContent = retroMap[cat.color];
                swatch.style.color = retroTextColor[cat.color];
            }

            const nameSpan = createEl('span');
            nameSpan.className = 'category-readonly-name';
            nameSpan.textContent = cat.name;

            row1.appendChild(swatch);
            row1.appendChild(nameSpan);

            // Row 2: Tags
            const tagsRow = createEl('div');
            tagsRow.className = 'cat-detail-row row-2';
            tagsRow.style.paddingLeft = '32px'; // Swatch 24px + gap 8px

            const tagIcon = createEl('span');
            tagIcon.className = 'material-symbols-outlined';
            tagIcon.textContent = 'sell';

            const tagValue = createEl('span');
            tagValue.className = 'category-readonly-detail-value';
            const tagStr = cat.tags || '';
            const tagList = tagStr
                ? tagStr
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean)
                      .join(', ')
                : '';
            tagValue.textContent = tagList;

            tagsRow.appendChild(tagIcon);
            tagsRow.appendChild(tagValue);

            // Row 3: Animation
            const animRow = createEl('div');
            animRow.className = 'cat-detail-row row-3';
            animRow.style.paddingLeft = '32px'; // Swatch 24px + gap 8px

            const animIcon = createEl('span');
            animIcon.className = 'material-symbols-outlined';
            animIcon.textContent = 'animation';

            const animValue = createEl('span');
            animValue.className = 'category-readonly-detail-value';

            const anim = cat.animation || 'none';
            if (anim === 'none') {
                animValue.textContent = t('anim-none');
            } else if (anim === 'default') {
                animValue.textContent = t('anim-default');
            } else {
                const stdAnim = animations.find((a) => a.id === anim);
                if (stdAnim) {
                    if (typeof stdAnim.metadata.name === 'object') {
                        animValue.textContent =
                            stdAnim.metadata.name[lang] || stdAnim.metadata.name['en'] || stdAnim.id;
                    } else {
                        animValue.textContent = stdAnim.metadata.name;
                    }
                } else if (customAnims[anim]) {
                    animValue.textContent = customAnims[anim].name;
                } else {
                    animValue.textContent = anim;
                }
            }

            animRow.appendChild(animIcon);
            animRow.appendChild(animValue);

            item.appendChild(row1);
            item.appendChild(tagsRow);
            item.appendChild(animRow);
        }

        list.appendChild(item);
    });
}

// --- Initialization & Event Listeners ---

async function loadVersion() {
    try {
        const response = await fetch('version.json');
        const data = await response.json();
        const el = getEl(ID_VERSION_DISPLAY);
        if (el) el.textContent = `v${data.version}`;
    } catch (e) {
        console.error('Failed to load version:', e);
    }
}

async function renderCustomAnimationsTab() {
    const select = getEl('custom-anim-select');
    if (!select) return;

    const customAnims = await getCustomAnimationMetadataMap();

    select.replaceChildren();

    const keys = Object.keys(customAnims);
    if (keys.length === 0) {
        const opt = createEl('option');
        opt.value = '';
        opt.textContent = t('anim-none');
        select.appendChild(opt);
        getEl('custom-anim-name').textContent = '-';
        getEl('custom-anim-desc').textContent = '-';
        return;
    }

    keys.forEach((id) => {
        const opt = createEl('option');
        opt.value = id;
        opt.textContent = customAnims[id].name;
        select.appendChild(opt);
    });

    const selectedId = select.value;
    if (selectedId && customAnims[selectedId]) {
        getEl('custom-anim-name').textContent = customAnims[selectedId].name;
        getEl('custom-anim-desc').textContent = customAnims[selectedId].description || '-';
    } else {
        getEl('custom-anim-name').textContent = '-';
        getEl('custom-anim-desc').textContent = '-';
    }
}

async function importCustomAnimation(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (err) {
        throw new Error('Invalid JSON', { cause: err });
    }

    if (!data || typeof data !== 'object' || data.format !== 'quicklog-animation-package') {
        throw new Error('Invalid format');
    }

    const { id, metadata, config, payload } = data;
    if (
        !metadata ||
        typeof metadata !== 'object' ||
        !metadata.name ||
        typeof metadata.name !== 'string' ||
        !payload ||
        typeof payload !== 'object' ||
        !payload.imageData ||
        typeof payload.imageData !== 'string' ||
        !payload.renderSpec ||
        typeof payload.renderSpec !== 'object'
    ) {
        throw new Error('Missing fields');
    }

    const custom_animation_metadata_map = await getCustomAnimationMetadataMap();

    // Security: Validate id format against RFC 4122 UUID pattern (versions 1-8, variant 8/9/a/b) to prevent key pollution/injection
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const isValidId = id && typeof id === 'string' && uuidPattern.test(id);
    const finalId = isValidId && !custom_animation_metadata_map[id] ? id : generateUUID();

    // Security: Validate data URL structure before decoding
    if (!payload.imageData.startsWith('data:') || !payload.imageData.includes(',')) {
        throw new Error('Invalid image data format');
    }

    const base64 = (payload.imageData.split(',')[1] || '').replace(/[\t\n\f\r ]/g, '');
    const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
    const decodedSize = Math.floor(((base64.length - padding) * 3) / 4);
    if (decodedSize > 5242880) {
        throw new Error('GIF file size exceeds 5MB limit');
    }
    const byteString = atob(base64);
    const mimeString = payload.imageData.split(',')[0].split(':')[1]?.split(';')[0] || 'image/gif';
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
    }
    const blob = new Blob([ab], { type: mimeString });

    if (blob.size > 5242880) {
        throw new Error('GIF file size exceeds 5MB limit');
    }

    const safeRenderSpec = sanitizeRenderSpec(payload.renderSpec);

    const safeConfig = config && typeof config === 'object' ? config : { exclusionStrategy: 'freedom' };
    await saveAnimationBlob(finalId, blob, safeRenderSpec, safeConfig);

    // Resolve name duplicate by appending sequence numbering (1), (2), etc., reserving space for suffix within 100 chars
    const baseName = metadata.name.trim() || 'My Animation';
    let finalName = baseName.slice(0, 100);
    const finalDesc = typeof metadata.description === 'string' ? metadata.description.trim().slice(0, 500) : '';

    const existingNames = new Set(Object.values(custom_animation_metadata_map).map((item) => item.name));
    if (existingNames.has(finalName)) {
        let suffix = 1;
        let suffixStr = ` (${suffix})`;
        let candidateName = `${baseName.slice(0, 100 - suffixStr.length)}${suffixStr}`;
        while (existingNames.has(candidateName)) {
            suffix++;
            suffixStr = ` (${suffix})`;
            candidateName = `${baseName.slice(0, 100 - suffixStr.length)}${suffixStr}`;
        }
        finalName = candidateName;
    }

    custom_animation_metadata_map[finalId] = {
        name: finalName,
        description: finalDesc,
        config: safeConfig,
        payload: {
            renderSpec: safeRenderSpec,
        },
    };

    await setCustomAnimationMetadataMap(custom_animation_metadata_map);

    showToast(t('toast-custom-anim-imported') || 'Imported!');

    await renderCustomAnimationsTab();
    await updateAnimationSelect();
    await renderCategoryList();
    await updateUI();
    broadcastSync();
}
window.importCustomAnimation = importCustomAnimation;

function setupEventListeners() {
    getEl(ID_PAUSE_BTN)?.addEventListener('click', () => {
        if (!activeTask) return;
        if (activeTask.category === SYSTEM_CATEGORY_IDLE) {
            startTask(activeTask.resumableCategory);
        } else {
            pauseTask();
        }
    });
    getEl(ID_END_BTN)?.addEventListener('click', endTask);
    getEl('pin-window-btn')?.addEventListener('click', togglePinWindow);
    getEl(ID_COPY_REPORT_BTN)?.addEventListener('click', openReportModal);
    getEl(ID_COPY_AGGREGATION_BTN)?.addEventListener('click', openTagAggregationModal);

    // Category Wheel Pagination
    const categorySection = getEl(ID_CATEGORY_SECTION);
    categorySection?.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            dbGetAll(STORE_CATEGORIES).then((categories) => {
                const itemsPerPage = currentCategoryLayout === '2x4' ? 8 : 16;
                const pages = splitCategoriesIntoPages(categories, itemsPerPage);
                const totalPages = pages.length;
                if (e.deltaY > 0) {
                    // Scroll down -> next page
                    if (currentCategoryPage < totalPages - 1) {
                        currentCategoryPage++;
                        renderCategories();
                    }
                } else {
                    // Scroll up -> prev page
                    if (currentCategoryPage > 0) {
                        currentCategoryPage--;
                        renderCategories();
                    }
                }
            });
        },
        { passive: false }
    );

    // Category Touch Flick Pagination
    let touchStartY = 0;
    let touchStartX = 0;
    let isFlick = false;
    const FLICK_THRESHOLD = 30;

    categorySection?.addEventListener(
        'touchstart',
        (e) => {
            if (e.touches.length === 1) {
                touchStartY = e.touches[0].clientY;
                touchStartX = e.touches[0].clientX;
                isFlick = false;
            }
        },
        { passive: true }
    );

    categorySection?.addEventListener(
        'touchmove',
        (e) => {
            if (e.touches.length === 1) {
                const diffY = touchStartY - e.touches[0].clientY;
                const diffX = touchStartX - e.touches[0].clientX;
                if (Math.abs(diffY) > FLICK_THRESHOLD && Math.abs(diffY) > Math.abs(diffX)) {
                    isFlick = true;
                    if (e.cancelable) {
                        e.preventDefault();
                    }
                }
            }
        },
        { passive: false }
    );

    categorySection?.addEventListener(
        'touchend',
        (e) => {
            if (isFlick && e.changedTouches.length > 0) {
                if (e.cancelable) {
                    e.preventDefault();
                }
                const touchEndY = e.changedTouches[0].clientY;
                const diffY = touchStartY - touchEndY;
                if (Math.abs(diffY) >= FLICK_THRESHOLD) {
                    dbGetAll(STORE_CATEGORIES).then((categories) => {
                        const itemsPerPage = currentCategoryLayout === '2x4' ? 8 : 16;
                        const pages = splitCategoriesIntoPages(categories, itemsPerPage);
                        const totalPages = pages.length;
                        if (diffY > 0) {
                            // Flick up -> next page
                            if (currentCategoryPage < totalPages - 1) {
                                currentCategoryPage++;
                                renderCategories();
                            }
                        } else {
                            // Flick down -> prev page
                            if (currentCategoryPage > 0) {
                                currentCategoryPage--;
                                renderCategories();
                            }
                        }
                    });
                }
                isFlick = false;
            }
        },
        { passive: false }
    );

    // Modals
    const popups = {
        settings: getEl(ID_SETTINGS_POPUP),
        report: getEl(ID_REPORT_MODAL),
        tagAggregation: getEl(ID_TAG_AGGREGATION_MODAL),
        multiChoice: getEl('multi-choice-modal'),
        syncSetup: getEl('sync-setup-modal'),
        historyAction: getEl('history-action-modal'),
        historyEdit: getEl('history-edit-modal'),
        pinSync: getEl('pin-sync-modal'),
    };

    getEl(ID_SETTINGS_TOGGLE)?.addEventListener('click', async () => {
        popups.settings?.classList.remove('hidden');
        try {
            await updateAnimationSelect();
            await renderCategoryList();
        } catch (err) {
            console.error('Failed to update settings UI:', err);
            showToast(t('alert-error') || 'Operation failed');
        }
    });

    queryAll(
        '.settings-close-btn, .report-close-btn, .tag-aggregation-close-btn, .history-action-close-btn, .history-edit-close-btn, .pin-sync-close-btn'
    ).forEach((btn) => {
        btn.onclick = async (e) => {
            e.stopPropagation(); // Avoid triggering window.onclick
            const settingsWasVisible = popups.settings && !popups.settings.classList.contains('hidden');
            if (popups.pinSync && !popups.pinSync.classList.contains('hidden')) {
                closePinSyncModal();
            } else {
                Object.values(popups).forEach((p) => p?.classList.add('hidden'));
                if (settingsWasVisible) {
                    stopPusherTransferProcess();
                    const accordion = getEl('pwa-settings-pin-accordion') || getEl('pwa-settings-qr-accordion');
                    if (accordion) accordion.open = false;
                    lastCategoryRenderData = null;
                    await syncState();
                }
            }
        };
    });

    window.onclick = async (event) => {
        if (!event || !event.target) return;
        let closedSettings = false;
        Object.values(popups).forEach((p) => {
            if (p && event.target === p) {
                if (p === popups.settings) closedSettings = true;
                p.classList.add('hidden');
            }
        });
        if (closedSettings) {
            stopPusherTransferProcess();
            const accordion = getEl('pwa-settings-pin-accordion') || getEl('pwa-settings-qr-accordion');
            if (accordion) accordion.open = false;
            lastCategoryRenderData = null;
            await syncState();
        }
        // Close custom dropdowns when clicking outside
        const targetEl = event.target.closest ? event.target : event.target.parentElement || null;
        if (targetEl && typeof targetEl.closest === 'function') {
            if (!targetEl.closest('.custom-color-dropdown')) {
                queryAll('.color-dropdown-menu').forEach((m) => m.classList.add('hidden'));
            }
            if (!targetEl.closest('#report-date-display-box')) {
                getEl(ID_REPORT_CALENDAR_CONTAINER)?.classList.add('hidden');
            }
            if (!targetEl.closest('#tag-aggregation-date-display-box')) {
                getEl(ID_TAG_AGGREGATION_CALENDAR_CONTAINER)?.classList.add('hidden');
            }
        }
    };

    // Report Modal events
    getEl(ID_REPORT_DATE_PREV)?.addEventListener('click', () => moveReportDate(-1));
    getEl(ID_REPORT_DATE_NEXT)?.addEventListener('click', () => moveReportDate(1));
    getEl(ID_REPORT_DATE_DISPLAY)?.addEventListener('click', (e) => {
        e.stopPropagation();
        const container = getEl(ID_REPORT_CALENDAR_CONTAINER);
        if (container.classList.contains('hidden')) {
            renderReportCalendar();
            container.classList.remove('hidden');
        } else {
            container.classList.add('hidden');
        }
    });

    getEl(ID_REPORT_DATE_DISPLAY)?.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            moveReportDate(-1);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            moveReportDate(1);
        }
    });

    // Tag Aggregation Modal events
    getEl(ID_TAG_AGGREGATION_DATE_PREV)?.addEventListener('click', () => moveTagAggregationDate(-1));
    getEl(ID_TAG_AGGREGATION_DATE_NEXT)?.addEventListener('click', () => moveTagAggregationDate(1));
    getEl(ID_TAG_AGGREGATION_DATE_DISPLAY)?.addEventListener('click', (e) => {
        e.stopPropagation();
        const container = getEl(ID_TAG_AGGREGATION_CALENDAR_CONTAINER);
        if (container.classList.contains('hidden')) {
            renderTagAggregationCalendar();
            container.classList.remove('hidden');
        } else {
            container.classList.add('hidden');
        }
    });

    getEl(ID_TAG_AGGREGATION_DATE_DISPLAY)?.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            moveTagAggregationDate(-1);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            moveTagAggregationDate(1);
        }
    });

    [
        ID_REPORT_FORMAT_SELECT,
        ID_REPORT_EMOJI_SELECT,
        ID_REPORT_ENDTIME_SELECT,
        ID_REPORT_DURATION_SELECT,
        ID_REPORT_ADJUST_SELECT,
    ].forEach((id) => {
        getEl(id)?.addEventListener('change', (e) => {
            const key = e.target.dataset.key || id.replace('report-', '').replace('-select', '');
            reportSettings[key] = e.target.value;

            if (id === ID_REPORT_FORMAT_SELECT) {
                updateDurationSelectOptions(e.target.value);
            }

            updateReportUI();
            saveReportSettings();
        });
    });

    getEl(ID_REPORT_COPY_CONFIRM_BTN)?.addEventListener('click', async () => {
        const text = getEl(ID_REPORT_PREVIEW).textContent;
        const isHtml = reportSettings.format === 'html';
        const success = await copyToClipboard(text, isHtml);
        if (success) {
            showToast(t('toast-copied'));
        } else {
            console.error('Failed to copy daily report');
            showToast(t('alert-error') || 'コピーに失敗しました');
        }
    });

    // Tabs
    queryAll('.tab-btn').forEach((btn) => {
        btn.onclick = () => {
            queryAll('.tab-btn').forEach((b) => b.classList.remove('active'));
            queryAll('.tab-content').forEach((c) => c.classList.add('hidden'));

            let tabName = btn.dataset.tab;
            btn.classList.add('active');

            const target = getEl(`${tabName}-tab`);
            if (target) target.classList.remove('hidden');
            if (tabName === 'alarms') {
                renderBusinessDays();
                renderAlarmList();
            }
            if (tabName === 'categories') renderCategoryList();
            if (tabName === 'maintenance') updateBackupUI();
            if (tabName === 'about') {
                updateAboutStats();
                renderAboutQRCodes();
            }
        };
    });

    // Backup & Maintenance tab listeners
    const handleBackupChangeDir = async () => {
        if (backupManager.isSyncing) return;
        try {
            const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
            await backupManager.setDirectory(handle);
            updateBackupUI();
            broadcastSync();
        } catch (err) {
            console.warn('QuickLog-Solo: Directory selection cancelled or failed', err);
        }
    };

    getEl(ID_BACKUP_CHANGE_DIR_BTN)?.addEventListener('click', handleBackupChangeDir);

    getEl(ID_BACKUP_EXECUTE_BTN)?.addEventListener('click', async () => {
        if (!(await backupManager.hasPermission())) {
            const granted = await backupManager.requestPermission();
            if (!granted) return;
        }
        await backupManager.sync();
        updateBackupUI();
        broadcastSync();
    });

    // Delete/Initialize checkbox handler
    const deleteInitCheckboxes = queryAll('#delete-initialize-section input[type="checkbox"]');
    const deleteInitBtn = getEl(ID_DELETE_INITIALIZE_BTN);
    deleteInitCheckboxes.forEach((cb) => {
        cb.addEventListener('change', () => {
            const anyChecked = [...deleteInitCheckboxes].some((c) => c.checked);
            if (deleteInitBtn) deleteInitBtn.disabled = !anyChecked;
        });
    });

    // Delete/Initialize execute handler
    getEl(ID_DELETE_INITIALIZE_BTN)?.addEventListener('click', async () => {
        const checked = [...deleteInitCheckboxes].filter((c) => c.checked);
        if (checked.length === 0) return;

        const itemNameMap = {
            logs: t('maintenance-clear-logs'),
            categories: t('maintenance-clear-categories'),
            settings: t('maintenance-clear-settings'),
            alarms: t('maintenance-clear-alarms'),
            animations: t('maintenance-clear-animations'),
        };

        const selectedItems = checked.map((c) => itemNameMap[c.value] || c.value);
        const confirmMsg = t('confirm-delete-initialize').replace('{items}', selectedItems.join('\n'));

        if (!(await showConfirm(confirmMsg))) return;

        if (activeTask) {
            await stopTask();
            updateUI();
        }

        if (deleteInitBtn) deleteInitBtn.disabled = true;

        try {
            for (const cb of checked) {
                const itemKey = cb.value;
                const itemName = itemNameMap[itemKey] || itemKey;
                try {
                    if (itemKey === 'logs') {
                        await dbClear(STORE_LOGS);
                    } else if (itemKey === 'categories') {
                        await dbClear(STORE_CATEGORIES);
                    } else if (itemKey === 'settings') {
                        await dbClear(STORE_SETTINGS);
                    } else if (itemKey === 'alarms') {
                        await dbClear(STORE_ALARMS);
                    } else if (itemKey === 'animations') {
                        const animDb = await initAnimationDB();
                        await new Promise((resolve, reject) => {
                            const tx = animDb.transaction('blobs', 'readwrite');
                            const store = tx.objectStore('blobs');
                            const request = store.clear();
                            request.onsuccess = () => resolve();
                            request.onerror = () => reject(request.error);
                        });
                        await setCustomAnimationMetadataMap({});
                    }
                } catch (err) {
                    console.error(`QuickLog-Solo: Failed to clear ${itemKey}:`, err);
                    showToast(t('maintenance-delete-error').replace('{item}', itemName));
                    return;
                }
            }

            // Reset all checkboxes and disable button
            deleteInitCheckboxes.forEach((c) => {
                c.checked = false;
            });
            if (deleteInitBtn) deleteInitBtn.disabled = true;

            showToast(t('maintenance-delete-success'));
            await updateUI();
            broadcastSync('reload');
        } catch (err) {
            console.error('QuickLog-Solo: Delete/Initialize failed:', err);
            showToast(t('alert-error') || 'Operation failed');
        } finally {
            // Re-evaluate button state based on current checkbox selection
            if (deleteInitBtn) {
                const anyChecked = [...deleteInitCheckboxes].some((c) => c.checked);
                deleteInitBtn.disabled = !anyChecked;
            }
        }
    });

    // Status update callback
    backupManager.onStatusChange = () => {
        updateBackupUI();
    };

    // Restore button
    const handleRestore = async () => {
        if (backupManager.isSyncing) return;

        let dirHandle = backupManager.directoryHandle;
        if (dirHandle) {
            try {
                // If we have a backup directory, make sure we have read permission
                const permission = await dirHandle.queryPermission({ mode: 'read' });
                if (permission !== 'granted') {
                    const reqResult = await dirHandle.requestPermission({ mode: 'read' });
                    if (reqResult !== 'granted') {
                        // If user denies permission, fallback to showing directory picker
                        dirHandle = null;
                    }
                }
            } catch (err) {
                console.warn('QuickLog-Solo: Failed to query/request read permission, falling back to picker', err);
                dirHandle = null;
            }
        }

        const restoredHandle = await restoreManager.restoreFromDirectory(showConfirm, showToast, t, dirHandle);
        if (restoredHandle) {
            await backupManager.setDirectory(restoredHandle);
            location.reload();
        }
    };
    getEl('restore-configured-btn')?.addEventListener('click', handleRestore);

    getEl('advanced-editor-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        launchEditor('projects/category-editor/index.html', CATEGORY_EDITOR_URL, 'quicklog_category_editor');
    });

    getEl('launch-maker-btn')?.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.id) {
            return;
        }
        const lang = getLanguage();
        const resolvedTheme = document.body.classList.contains('theme-dark') ? 'dark' : 'light';

        launchOrFocusTab(
            'projects/animation-maker/index.html',
            '../animation-maker/index.html',
            { lang, theme: resolvedTheme },
            'quicklog_animation_maker'
        );
    });

    getEl('alarm-editor-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        launchEditor('projects/alarm-editor/index.html', ALARM_EDITOR_URL, 'quicklog_alarm_editor');
    });

    getEl('test-notification-btn')?.addEventListener('click', async () => {
        if (typeof chrome !== 'undefined' && (chrome.notifications || chrome.alarms)) {
            // 1. Immediate notification test
            if (chrome.notifications) {
                chrome.notifications.create(
                    {
                        type: 'basic',
                        iconUrl: 'shared/assets/icon128.png',
                        title: t('title'),
                        message: t('test-notification-message') + ' (Immediate)',
                        priority: 2,
                    },
                    (_id) => {
                        if (chrome.runtime.lastError) {
                            console.error('QuickLog-Solo: Test notification failed:', chrome.runtime.lastError);
                        } else {
                            showToast(t('test-notification-message'));
                        }
                    }
                );
            }

            // 2. Background alarm test (schedules an alarm for 1 minute in the future)
            if (chrome.alarms) {
                const testAlarmName = 'ql_test_alarm';
                await chrome.alarms.clear(testAlarmName);
                chrome.alarms.create(testAlarmName, { delayInMinutes: 1.0 });
                showToast('Background test scheduled. Please wait 60s.');
            }
        } else if (typeof Notification !== 'undefined') {
            const sendPWANotif = () => {
                try {
                    new Notification(t('title') || 'QuickLog-Solo', {
                        body: t('test-notification-message'),
                        icon: 'shared/assets/icon128.png',
                    });
                    showToast(t('test-notification-message'));
                } catch (err) {
                    console.error('PWA Notification creation failed:', err);
                    showToast(t('alert-error') || 'Notification creation failed');
                }
            };

            if (Notification.permission === 'granted') {
                sendPWANotif();
            } else if (Notification.permission !== 'denied') {
                try {
                    const permission = await Notification.requestPermission();
                    if (permission === 'granted') {
                        sendPWANotif();
                    } else {
                        showToast(t('alarm-editor-note-extension-only') || 'Notification permission denied');
                    }
                } catch (err) {
                    console.error('Notification permission request failed:', err);
                }
            } else {
                showToast(t('alarm-editor-note-extension-only') || 'Notification permission denied');
            }
        } else {
            showToast(t('alert-error') || 'Notifications not supported');
        }
    });

    backupManager.onStatusChange = () => {
        updateBackupUI();
    };

    backupManager.onConfirm = async (key, params) => {
        const choice = await showMultiChoice(t(key, params), [
            { label: t('backup-btn-ignore-continue'), value: true, class: 'primary-btn' },
            { label: t('backup-btn-abort-investigate'), value: false, class: 'danger-btn' },
        ]);
        return choice;
    };

    // Settings listeners
    getEl(ID_LANGUAGE_SELECT)?.addEventListener('change', async (e) => {
        const lang = e.target.value;
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_LANGUAGE, value: lang });
        setLanguage(lang);
        applyLanguage();
        updateBackupUI();

        // Update selectors based on the new language
        await updateAnimationSelect();
        updateFontSelect();
        // Save the font change if updateFontSelect had to fallback
        const newFontValue = getEl(ID_FONT_SELECT).value;
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_FONT, value: newFontValue });

        await updateUI();
        broadcastSync();
    });

    getEl(ID_THEME_SELECT)?.addEventListener('change', async (e) => {
        const theme = e.target.value;
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_THEME, value: theme });
        applyTheme(theme);
        await updateUI();
        broadcastSync();
    });

    const fontSelect = getEl(ID_FONT_SELECT);
    if (fontSelect) {
        fontSelect.addEventListener('change', async (e) => {
            const fontValue = e.target.value;
            await dbPut(STORE_SETTINGS, { key: SETTING_KEY_FONT, value: fontValue });
            applyFont(fontValue);
            await updateUI();
            broadcastSync();
        });
    }

    const pauseAnimSelect = getEl(ID_PAUSE_ANIMATION_SELECT);
    if (pauseAnimSelect) {
        pauseAnimSelect.addEventListener('change', async (e) => {
            const val = e.target.value;
            currentPauseAnimation = val;
            await dbPut(STORE_SETTINGS, { key: SETTING_KEY_PAUSE_ANIMATION, value: val });
            await updateUI();
            broadcastSync();
        });
    }

    const fontWeightSelect = getEl(ID_FONT_WEIGHT_SELECT);
    if (fontWeightSelect) {
        fontWeightSelect.addEventListener('change', async (e) => {
            const weightValue = e.target.value;
            await dbPut(STORE_SETTINGS, { key: SETTING_KEY_FONT_WEIGHT, value: weightValue });
            applyFontWeight(weightValue);
            await updateUI();
            broadcastSync();
        });
    }

    getEl(ID_TIMER_HEIGHT_SELECT)?.addEventListener('change', async (e) => {
        const height = e.target.value;
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_TIMER_HEIGHT, value: height });
        applyTimerHeight(height);
        broadcastSync();
    });

    getEl(ID_CATEGORY_LAYOUT_SELECT)?.addEventListener('change', async (e) => {
        const layout = e.target.value;
        await dbPut(STORE_SETTINGS, { key: SETTING_KEY_CATEGORY_LAYOUT, value: layout });
        applyCategoryLayout(layout);
        await updateUI();
        broadcastSync();
    });

    const animSelect = getEl(ID_ANIMATION_SELECT);
    if (animSelect) {
        animSelect.addEventListener('change', async (e) => {
            const animType = e.target.value;
            currentAnimationType = animType;
            await dbPut(STORE_SETTINGS, { key: SETTING_KEY_ANIMATION, value: animType });
            await updateUI();
            broadcastSync();
        });
    }

    getEl(ID_SESSION_SYNC_TOGGLE)?.addEventListener('change', async (e) => {
        const enabled = e.target.checked;
        if (enabled) {
            const result = await showSyncSetupModal();
            if (result) {
                try {
                    await dbPut(STORE_SETTINGS, { key: SETTING_KEY_SESSION_SYNC, value: true });
                    await performInitialSync(result.settingsMode, result.historyMode);
                    await syncState();
                    broadcastSync();
                } catch (err) {
                    console.error('Initial sync failed:', err);
                    showToast(t('alert-import-error') || 'Sync failed');
                    await dbPut(STORE_SETTINGS, { key: SETTING_KEY_SESSION_SYNC, value: false });
                    e.target.checked = false;
                    await syncState();
                }
            } else {
                e.target.checked = false;
            }
        } else {
            if (await showConfirm(t('confirm-disable-session-sync'))) {
                await dbPut(STORE_SETTINGS, { key: SETTING_KEY_SESSION_SYNC, value: false });
                await syncState();
                broadcastSync();
            } else {
                e.target.checked = true;
            }
        }
    });

    // Maintenance helpers
    async function performMaintenanceAction(confirmMessage, action) {
        if (await showConfirm(confirmMessage)) {
            try {
                if (activeTask) {
                    await stopTask();
                    updateUI();
                }
                await action();
            } catch (err) {
                console.error('QuickLog-Solo: Maintenance action aborted:', err);
            }
        }
    }

    getEl('sync-pull-btn')?.addEventListener('click', () => {
        performMaintenanceAction(t('confirm-sync-pull'), async () => {
            try {
                // Add a slight delay to avoid race conditions with async stopTask push
                await new Promise((resolve) => setTimeout(resolve, 200));
                await performInitialSync('none', 'cloud-to-local');
                await broadcastSync('reload');
                location.reload();
            } catch (error) {
                console.error('Failed to pull sync data:', error);
                showToast(t('error-sync-pull') || 'Failed to sync');
            }
        });
    });

    getEl('sync-clear-cloud-btn')?.addEventListener('click', () => {
        performMaintenanceAction(t('confirm-sync-clear-cloud'), async () => {
            try {
                // Stop the active task first to ensure consistency across devices
                if (activeTask) {
                    await stopTask();
                }
                // Add a slight delay to avoid race conditions with async stopTask push
                await new Promise((resolve) => setTimeout(resolve, 200));
                await clearCloudHistory();
                await dbClear(STORE_LOGS);
                // Force idle state in settings (using literal to avoid import issues in CI/extension context)
                await dbDelete(STORE_SETTINGS, 'pauseState');
                activeTask = null;

                await updateUI();
                // Ensure animations and timer UI are reset
                if (animationEngine) animationEngine.stop();

                await broadcastSync('reload');
                showToast(t('toast-deleted'));
            } catch (error) {
                console.error('Failed to clear cloud history:', error);
                showToast(t('error-clear-cloud') || 'Failed to clear cloud history');
            }
        });
    });
}

// --- PWA Active Alarm Execution ---

const executedPWAAlarms = new Set();
let lastPWAAlarmCheckTime = 0;

/**
 * Attempts to claim a PWA alarm occurrence across tabs using localStorage.
 * Writes a timestamp/UUID token and reads it back as a best-effort, non-atomic check.
 *
 * @param {string} key - Alarm occurrence key combining its ID, local date, and time.
 * @returns {boolean} True if localStorage is unavailable or the token matches on read-back;
 *     false if a claim already exists or another tab overwrites the token before read-back.
 */
function claimPWAAlarmExecution(key) {
    if (typeof localStorage === 'undefined') return true;
    const storageKey = `ql_pwa_executed_alarm_${key}`;
    const claimVal = `${Date.now()}_${generateUUID()}`;
    const existing = localStorage.getItem(storageKey);
    if (existing) return false;

    localStorage.setItem(storageKey, claimVal);
    const readBack = localStorage.getItem(storageKey);
    return readBack === claimVal;
}

export async function checkPWAAlarms() {
    if (!isAppInitialized) return;
    try {
        const state = await getCurrentAppState();
        activeTask = state.activeTask;
        const alarms = state.alarms || [];
        const businessDays = state.businessDays || [1, 2, 3, 4, 5];
        const now = Date.now();
        const d = new Date(now);
        const dateKey = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

        // Look back up to 2 minutes or since last check
        const checkWindowMs = lastPWAAlarmCheckTime > 0 ? Math.min(now - lastPWAAlarmCheckTime, 120000) : 60000;
        lastPWAAlarmCheckTime = now;

        for (const alarm of alarms) {
            if (!alarm.enabled || !alarm.time) continue;

            const [alarmH, alarmM] = alarm.time.split(':').map(Number);
            const alarmToday = new Date(now);
            alarmToday.setHours(alarmH, alarmM, 0, 0);
            const alarmTimeMs = alarmToday.getTime();

            if (alarmTimeMs <= now && now - alarmTimeMs <= checkWindowMs) {
                const key = `${alarm.id}_${dateKey}_${alarm.time}`;
                // Evaluate next alarm timestamp relative to 1ms before today's scheduled alarm time
                const targetTime = calculateNextAlarmTime(alarm, businessDays, alarmToday.getTime() - 1);
                if (targetTime) {
                    const targetD = new Date(targetTime);
                    const targetDateKey = `${targetD.getFullYear()}-${targetD.getMonth() + 1}-${targetD.getDate()}`;
                    if (targetDateKey === dateKey) {
                        if (!executedPWAAlarms.has(key) && claimPWAAlarmExecution(key)) {
                            executedPWAAlarms.add(key);

                            try {
                                const runAlarmAction = async () => {
                                    let actionExecuted = false;
                                    if (alarm.action === 'stop') {
                                        if (activeTask) {
                                            await stopTask();
                                            actionExecuted = true;
                                        }
                                    } else if (alarm.action === 'pause') {
                                        if (activeTask && activeTask.category !== SYSTEM_CATEGORY_IDLE) {
                                            await pauseTask();
                                            actionExecuted = true;
                                        }
                                    } else if (alarm.action === 'start' && alarm.actionCategory) {
                                        await startTask(alarm.actionCategory);
                                        actionExecuted = true;
                                    }

                                    if (actionExecuted) {
                                        await updateUI();
                                    }
                                };

                                const msg = alarm.message || alarm.name || t('title');

                                if (alarm.requireConfirmation) {
                                    const confirmed = await showConfirm(`${alarm.time} ${msg}`);
                                    if (confirmed) {
                                        await runAlarmAction();
                                    }
                                } else {
                                    await runAlarmAction();
                                }

                                // Notification
                                if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                                    try {
                                        new Notification(t('title') || 'QuickLog-Solo', {
                                            body: msg,
                                            icon: 'shared/assets/icon128.png',
                                        });
                                    } catch (err) {
                                        console.warn('PWA Notification failed:', err);
                                    }
                                }

                                showToast(`${alarm.time} ${msg}`);
                            } catch (alarmErr) {
                                console.error('QuickLog-Solo: Failed to execute PWA alarm:', alarmErr);
                                continue;
                            }
                        }
                    }
                }
            }
        }
    } catch (err) {
        console.error('QuickLog-Solo: PWA Alarm check error:', err);
    }
}

async function initApp() {
    const urlParams = new URLSearchParams(window.location.search);
    const dbParam = urlParams.get('db');
    if (dbParam) {
        // Strict validation for database name: alphanumeric and underscores only, max 50 chars
        if (/^[a-zA-Z0-9_]{1,50}$/.test(dbParam)) {
            console.log(`QuickLog-Solo: Using custom database: ${dbParam}`);
            setDatabaseName(dbParam);
        } else {
            console.warn('QuickLog-Solo: Invalid database name parameter ignored.');
        }
    }

    try {
        await loadVersion();
    } catch (e) {
        console.error('Failed to load version:', e);
    }

    try {
        try {
            await initDB();
        } catch (initErr) {
            console.warn('QuickLog-Solo: Initial initDB failed. Resetting DB handle and retrying once...', initErr);
            try {
                closeDatabase();
            } catch {
                // Ignore close errors
            }
            await new Promise((res) => setTimeout(res, 300));
            await initDB();
        }

        // Set up animation sync progress callback (non-blocking UI update)
        setAnimSyncProgressCallback((completed, total) => {
            const indicator = getEl('anim-sync-progress');
            if (indicator) {
                if (completed >= total) {
                    indicator.textContent = '';
                    indicator.style.display = 'none';
                } else {
                    indicator.textContent = `${completed} / ${total}`;
                    indicator.style.display = '';
                }
            }
        });

        if (await isSessionSyncEnabled()) {
            await pullFromCloud().catch((err) =>
                console.error('Failed to pull from cloud during initialization:', err)
            );
        }

        initAnimationEngine();
        await backupManager.init();
        setupBroadcastChannel(handleSyncMessage);
        setupEventListeners();
        setupPinSync();
        await handleTestParameters();

        isAppInitialized = true;
        document.body.classList.add('app-initialized');
        await syncState();

        // Start PWA alarm runner only when in PWA mode
        if (isPWAMode()) {
            setInterval(checkPWAAlarms, 10000);
            checkPWAAlarms();
        }
    } catch (e) {
        console.error('Failed to initialize application:', e);
        const appContainer = getEl('app') || getBody();
        if (appContainer) {
            const errorMsg = e && e.message ? e.message : String(e);
            const banner = document.createElement('div');
            banner.className = 'init-error-banner';
            banner.style.cssText =
                'position:fixed;top:0;left:0;right:0;bottom:0;background:var(--md-sys-color-surface, #121212);color:var(--md-sys-color-on-surface, #ffffff);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;box-sizing:border-box;';

            const icon = document.createElement('span');
            icon.className = 'material-symbols-outlined';
            icon.style.cssText = 'font-size:48px;color:var(--md-sys-color-error, #ff5449);margin-bottom:16px;';
            icon.textContent = 'warning';

            const title = document.createElement('h3');
            title.style.cssText = 'margin:0 0 12px 0;font-size:18px;';
            title.textContent = t('alert-init-error') || 'アプリの初期化に失敗しました。';

            const detail = document.createElement('p');
            detail.style.cssText =
                'margin:0 0 24px 0;font-size:13px;opacity:0.8;max-width:320px;word-break:break-word;';
            detail.textContent = errorMsg;

            const reloadBtn = document.createElement('button');
            reloadBtn.className = 'm3-btn primary-btn';
            reloadBtn.style.cssText = 'padding:10px 24px;font-size:14px;cursor:pointer;';
            reloadBtn.textContent = '再読み込み';
            reloadBtn.onclick = () => window.location.reload();

            banner.appendChild(icon);
            banner.appendChild(title);
            banner.appendChild(detail);
            banner.appendChild(reloadBtn);

            const existingBanner = document.querySelector('.init-error-banner');
            if (existingBanner) existingBanner.remove();
            appContainer.appendChild(banner);
        }
    }

    console.log('QuickLog-Solo Initialized');

    // State Synchronization: Sync when tab becomes visible or window gets focus
    const delayedSync = () => {
        if (syncTimeout) clearTimeout(syncTimeout);
        // Delay sync slightly to allow local interactions (like clicks) to take precedence
        syncTimeout = setTimeout(async () => {
            if (document.visibilityState === 'visible' || pipWindow) {
                // Concurrency control: Wait for ongoing sync to complete to prevent race conditions
                if (delayedSync.activePromise) {
                    await delayedSync.activePromise.catch(() => {});
                }
                delayedSync.activePromise = (async () => {
                    try {
                        if (await isSessionSyncEnabled()) {
                            await pullFromCloud().catch(() => false);
                        }
                        // Always sync UI state to pick up changes that might have been applied by the background script
                        await syncState();
                    } finally {
                        delayedSync.activePromise = null;
                    }
                })();
                await delayedSync.activePromise.catch((err) => {
                    console.error('QuickLog-Solo: Sync failed', err);
                });
            }
        }, 100);
    };

    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' || pipWindow) {
                delayedSync();
            }
        });
    }
    if (typeof window !== 'undefined') {
        window.addEventListener('focus', delayedSync);
        window.addEventListener('online', delayedSync);
        window.addEventListener('storage', (e) => {
            if (e.key === 'ql_pwa_session_sync' || e.key?.startsWith('ql_pwa_session_sync:')) {
                delayedSync();
            }
        });
    }

    // Deep Sleep / Wake detection: Monitor for significant time jumps
    let lastTick = Date.now();
    setInterval(() => {
        const now = Date.now();
        if (now - lastTick > 10000) {
            // Jump > 10s detected (e.g. PC wake)
            console.log('QuickLog-Solo: Wake detected, triggering sync.');
            delayedSync();
        }
        lastTick = now;
    }, 2000);

    // Direct background message detection
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((message) => {
            if (
                message?.type === 'sync' ||
                message?.type === 'categories-updated' ||
                message?.type === 'alarms-updated'
            ) {
                delayedSync();
            }
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

async function handleTestParameters() {
    const urlParams = new URLSearchParams(window.location.search);

    // テスト用のタスク開始: ?test_cat=Dev&test_elapsed=60000&test_resumable=Dev
    let testCat = urlParams.get(URL_PARAM_TEST_CAT);
    if (testCat) {
        if (testCat.length > 50) testCat = testCat.substring(0, 50);
        const elapsed = parseInt(urlParams.get(URL_PARAM_TEST_ELAPSED) || '0');
        const resumable = urlParams.get(URL_PARAM_TEST_RESUMABLE);
        const startTime = Date.now() - elapsed;

        // 既存のタスクを強制終了
        if (activeTask) {
            await stopTaskLogic(activeTask);
        }

        // 指定された状態をDBに直接注入
        const cat = await dbGetByName(STORE_CATEGORIES, testCat);
        const newLog = {
            category: testCat,
            startTime: startTime,
            endTime: null,
            resumableCategory: resumable,
            color: cat ? cat.color || 'primary' : 'primary',
            tags: cat ? cat.tags || '' : '',
        };
        const id = await dbAdd(STORE_LOGS, newLog);
        newLog.id = id;
        activeTask = newLog;

        // URLをクリーンアップして再読み込み時にループしないようにする
        // test_* パラメータのみを削除し、langやdbは維持する
        const params = new URLSearchParams(window.location.search);
        params.delete(URL_PARAM_TEST_CAT);
        params.delete(URL_PARAM_TEST_ELAPSED);
        params.delete(URL_PARAM_TEST_RESUMABLE);

        const queryString = params.toString();
        const newUrl = window.location.pathname + (queryString ? '?' + queryString : '');
        window.history.replaceState({}, '', newUrl);
    }
}
