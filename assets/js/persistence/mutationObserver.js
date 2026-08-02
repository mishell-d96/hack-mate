// Persistence layer for the popup. Two phases, deliberately split:
//
//   1. initPersistDataState()   - runs FIRST in extension-main.js, before any builder
//                                 touches localStorage. Decides on/off and wipes when off.
//   2. initPersistDataMonitor() - runs AFTER the dynamic content is built, restores values
//                                 and starts watching for changes.
//
// Splitting these two is what keeps every consumer (checklists, code elements, accordion,
// modal) looking at the same storage state instead of some reading before the wipe and
// some after it.

const PERSIST_SWITCH_KEY = "persistDataSwitch";

// keys that survive a wipe: the active tab position and the switch itself
const PERSIST_PROTECTED_KEYS = ["layer_1_tab", "layer_2_tab", "layer_3_tab", PERSIST_SWITCH_KEY];

// the property that is persisted per element type
const PERSIST_TARGETS = {
    'textarea': 'value',
    'input[type="checkbox"]:not(#persist-data-checkbox)': 'checked',
    'button': 'value',
    'select': 'value',
    'code': 'textContent'
};
const PERSIST_TARGET_SELECTOR = Object.keys(PERSIST_TARGETS).join(', ');

// Input-like elements are swept on each flush, because their value can be set programmatically
// (`textarea.value = ...` on an output field) without firing an event or mutating the DOM, so a
// mutation record never arrives for them. <code> is deliberately excluded: those are the bulk of
// the document and their changes always show up as characterData/childList mutations.
const PERSIST_SWEEP_SELECTOR = Object.keys(PERSIST_TARGETS)
    .filter(selector => selector !== 'code')
    .join(', ');

// live state, kept at module level so the switch can actually be turned back off again
let persistObserver = null;
let persistGlobalListeners = [];
let pendingElementSaves = new Set();
let pendingFlushHandle = null;

// id -> last value written, so unchanged elements are never re-written
let lastPersistedValues = new Map();

/**
 * isPersistDataEnabled()
 *
 * single source of truth for the persist data switch
 * @returns {boolean}
 */
function isPersistDataEnabled() {
    return localStorage.getItem(PERSIST_SWITCH_KEY) === "true";
}

/**
 * initPersistDataState()
 *
 * Phase 1 - resolve the persist data state before anything else reads localStorage.
 * When persistence is off, storage is wiped here so that every later consumer starts from
 * the same (empty) state instead of rendering values that are about to be deleted.
 *
 * @returns {boolean} whether persistence is enabled
 */
function initPersistDataState() {
    const persistDataSwitch = document.getElementById("persist-data-checkbox");
    const enabled = isPersistDataEnabled();

    if (persistDataSwitch) {
        persistDataSwitch.checked = enabled;
    }

    if (!enabled) {
        removeElementsFromLocalStorage();
    }

    return enabled;
}

/**
 * initPersistDataMonitor()
 *
 * Phase 2 - restore the stored element values and start monitoring for changes.
 * Must run after the dynamic content has been built, otherwise there is nothing to restore.
 */
function initPersistDataMonitor() {
    const persistDataSwitch = document.getElementById("persist-data-checkbox");
    if (!persistDataSwitch) {
        return;
    }

    if (isPersistDataEnabled()) {
        loadElementsFromLocalStorage();
        setupMutationObserver();
    }

    persistDataSwitch.addEventListener("change", function () {
        const isChecked = persistDataSwitch.checked;
        localStorage.setItem(PERSIST_SWITCH_KEY, isChecked);

        if (isChecked) {
            setupMutationObserver();
        } else {
            // off means off: stop watching and drop what was already stored
            teardownMutationObserver();
            removeElementsFromLocalStorage();
        }
    });
}

/**
 * setupMutationObserver()
 *
 * Setup a mutation observer to save elements to local storage when they change.
 *
 * A single observer on the document covers elements that are built or rebuilt later
 * (checklist code elements, command lists), and every mutation is resolved back to the one
 * element it belongs to - only that element is written, not the whole document.
 */
function setupMutationObserver() {
    // never stack observers/listeners when the switch is toggled repeatedly
    if (persistObserver) {
        return;
    }

    persistObserver = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
            queueElementSave(resolvePersistTarget(mutation.target));

            // highlight.js line numbering and rebuilt code elements arrive as new nodes
            mutation.addedNodes.forEach(node => queueElementSave(resolvePersistTarget(node)));
        });
    });

    persistObserver.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,

        // only the attributes that carry persisted state - keeps bootstrap class toggles out
        attributeFilter: ['value', 'checked', 'selected']
    });

    // Use addGlobalEventListener for dynamic elements
    addGlobalEventListener('change', 'input[type="checkbox"], select, textarea', event => queueElementSave(event.target));
    addGlobalEventListener('input', 'textarea', event => queueElementSave(event.target));
    addGlobalEventListener('change', '.virtual-select-general', (event) => {
        writeToLocalStorage(event.target.id, event.target.value)
    });
    addGlobalEventListener('change', '.virtual-select-google-dork', (event) => {
        writeToLocalStorage(event.target.id, JSON.stringify(event.target.value))
    });

    // Interactions are what drive the programmatic value writes described at
    // PERSIST_SWEEP_SELECTOR (an encode button filling an output textarea, the dork builder,
    // "apply changes"), so they schedule a sweep. The sweep itself only writes what changed.
    ['click', 'change', 'input'].forEach(addPersistSweepTrigger);
}

/**
 * teardownMutationObserver()
 *
 * Stop all persistence monitoring: disconnect the observer, remove the global listeners and
 * drop anything still queued for writing.
 */
function teardownMutationObserver() {
    if (persistObserver) {
        persistObserver.disconnect();
        persistObserver = null;
    }

    persistGlobalListeners.forEach(({type, handler, capture}) => document.removeEventListener(type, handler, capture));
    persistGlobalListeners = [];

    if (pendingFlushHandle !== null) {
        clearTimeout(pendingFlushHandle);
        pendingFlushHandle = null;
    }
    pendingElementSaves = new Set();
    lastPersistedValues = new Map();
}

/**
 * resolvePersistTarget()
 *
 * Resolves a mutated node back to the persistable element it belongs to, e.g. a text node
 * inside a <code> block resolves to that <code> element.
 *
 * @param node the mutated node
 * @returns {HTMLElement|null} the element to persist, or null when the mutation is irrelevant
 */
function resolvePersistTarget(node) {
    if (!node) {
        return null;
    }

    const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    if (!element || typeof element.closest !== 'function') {
        return null;
    }

    const candidate = element.closest(PERSIST_TARGET_SELECTOR);
    return candidate && candidate.id ? candidate : null;
}

/**
 * queueElementSave()
 *
 * Queues a single element for saving. Bursts of mutations (highlight.js rebuilding a code
 * block fires many) collapse into one write per element.
 *
 * @param element the element to save
 */
function queueElementSave(element) {
    if (!element || !element.id) {
        return;
    }

    pendingElementSaves.add(element);
    scheduleFlush();
}

/**
 * scheduleFlush()
 *
 * Schedules a single flush for the current tick.
 */
function scheduleFlush() {
    if (pendingFlushHandle === null) {
        pendingFlushHandle = setTimeout(flushPendingElementSaves, 0);
    }
}

/**
 * flushPendingElementSaves()
 *
 * Writes every queued element to local storage and sweeps the input-like elements for values
 * that were set programmatically. Both paths only write values that actually changed.
 */
function flushPendingElementSaves() {
    pendingFlushHandle = null;

    const elements = pendingElementSaves;
    pendingElementSaves = new Set();

    // the switch may have been flipped between queueing and flushing
    if (!isPersistDataEnabled()) {
        return;
    }

    elements.forEach(saveTargetElementToLocalStorage);
    document.querySelectorAll(PERSIST_SWEEP_SELECTOR).forEach(saveTargetElementToLocalStorage);
}

/**
 * removeElementsFromLocalStorage()
 *
 * Remove all elements from local storage.
 */
function removeElementsFromLocalStorage() {
    for (const key of Object.keys(localStorage)) {
        if (!PERSIST_PROTECTED_KEYS.includes(key)) {
            localStorage.removeItem(key);
        }
    }
}

/**
 * loadElementsFromLocalStorage()
 *
 * load all elements from local storage
 */
function loadElementsFromLocalStorage() {
    const selectors = {
        'textarea': 'value',
        'input[type="checkbox"]:not(#persist-data-checkbox)': 'checked',
        'button': 'value',
        'select': 'value',
        'code': 'textContent',
        '.virtual-select-google-dork': 'value',
        '.virtual-select-general': 'value'
    };


    for (const selector in selectors) {
        document.querySelectorAll(selector).forEach(element => {

            const savedValue = localStorage.getItem(element.id);

            if (savedValue !== null) {
                if (selector === 'input[type="checkbox"]:not(#persist-data-checkbox)') {
                    element.checked = savedValue === 'true';
                } else if (element.classList.contains("virtual-select") && savedValue !== "") {
                    if (Formatter.isValidJSON(savedValue)) {
                        element.setValue(JSON.parse(savedValue))
                    }
                } else {
                    element[selectors[selector]] = savedValue;
                }
                if (selector === 'textarea' && Formatter.isValidJSON(savedValue)) {
                    element.value = Formatter.formatJSON(savedValue);
                }
            }
        });
    }
}

/**
 * saveTargetElementToLocalStorage()
 *
 * save a single element to local storage, using the property that belongs to its type
 * @param element the element to save
 */
function saveTargetElementToLocalStorage(element) {
    if (!element || !element.id) {
        return;
    }

    const property = persistPropertyFor(element);
    if (!property) {
        return;
    }

    // skip elements that did not actually change since the last write
    const value = String(element[property]);
    if (lastPersistedValues.get(element.id) === value) {
        return;
    }

    lastPersistedValues.set(element.id, value);
    writeToLocalStorage(element.id, value);
}

/**
 * persistPropertyFor()
 *
 * looks up which property holds the persistable value for the given element
 * @param element
 * @returns {string|null}
 */
function persistPropertyFor(element) {
    for (const selector in PERSIST_TARGETS) {
        if (element.matches(selector)) {
            return PERSIST_TARGETS[selector];
        }
    }

    return null;
}

/**
 * saveElementToLocalStorage()
 *
 * save a single element to local storage
 */
function saveElementToLocalStorage(id, value) {
    writeToLocalStorage(id, value)
}

/**
 * writeToLocalStorage()
 *
 * Guarded local storage write. A full storage quota must not throw out of a mutation
 * observer callback or an event handler, so it is reported and swallowed here.
 *
 * @param key
 * @param value
 */
function writeToLocalStorage(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.warn(`Unable to persist '${key}' to local storage:`, error);
    }
}

/**
 * addGlobalEventListener()
 *
 * global event listener that listens for a specific event type and selector, and executes a callback function
 * The listener is tracked so teardownMutationObserver() can remove it again.
 *
 * @param type the type of event, e.g.: click, change, input
 * @param selector the selector to match the target element e.g.: input[type="checkbox"]
 * @param callback the callback function to execute
 */
function addGlobalEventListener(type, selector, callback) {
    const handler = e => {
        if (e.target && typeof e.target.matches === 'function' && e.target.matches(selector)) {
            callback(e);
        }
    };

    document.addEventListener(type, handler);
    persistGlobalListeners.push({type, handler, capture: false});
}

/**
 * addPersistSweepTrigger()
 *
 * Schedules a value sweep on every event of the given type. Registered on the capture phase so it
 * still runs when a handler further down stops propagation.
 *
 * @param type the type of event, e.g.: click, change, input
 */
function addPersistSweepTrigger(type) {
    const handler = () => scheduleFlush();

    document.addEventListener(type, handler, true);
    persistGlobalListeners.push({type, handler, capture: true});
}
