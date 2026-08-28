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

// keys that survive a wipe: the switch itself
const PERSIST_PROTECTED_KEYS = [PERSIST_SWITCH_KEY];

// Elements whose value is owned by something else opt out with this marker, which is part of the
// selectors below so that every path - save, sweep, restore, resolvePersistTarget - honours it
// without having to be told.
//
// NOTE: on a <select class="virtual-select-*"> use the CLASS. VirtualSelect replaces the <select>
// with a <div> and copies only a fixed set of attributes onto it (autofocus, class, disabled, id,
// multiple, name, placeholder, required) plus its own data-* props, so a data-no-persist attribute
// is silently dropped during init while the class survives.
const PERSIST_OPT_OUT = ':not([data-no-persist]):not(.no-persist)';

// ---------------------------------------------------------------------------------------------
// PERSIST_TARGETS - the single source of truth for what is persisted and how. Save, sweep and
// restore all walk this list, which is what keeps them from drifting apart.
//
//   selector - matches the element; the first match wins, so the VirtualSelect entries come first
//   property - the property holding the persistable value
//   sweep    - false when the value cannot be set programmatically without a DOM mutation
//   read     - optional: live property -> stored string (defaults to String(element[property]))
//   restore  - stored string -> element
// ---------------------------------------------------------------------------------------------
const PERSIST_TARGETS = [
    {
        selector: '.virtual-select-google-dork' + PERSIST_OPT_OUT,
        property: 'value',
        sweep: false,
        read: readVirtualSelectValue,
        restore: (element, value) => restoreVirtualSelect(element, value, true)
    },
    {
        selector: '.virtual-select-general' + PERSIST_OPT_OUT,
        property: 'value',
        sweep: false,
        read: readVirtualSelectValue,
        restore: (element, value) => restoreVirtualSelect(element, value, false)
    },
    {
        selector: 'textarea' + PERSIST_OPT_OUT,
        property: 'value',
        restore: restoreTextareaValue
    },
    {
        selector: 'input[type="checkbox"]:not(#persist-data-checkbox)' + PERSIST_OPT_OUT,
        property: 'checked',
        restore: (element, value) => {
            element.checked = value === 'true';
        }
    },
    {
        selector: 'select' + PERSIST_OPT_OUT,
        property: 'value',
        restore: (element, value) => {
            element.value = value;
        }
    },
    {
        // opt-in rather than opt-out: almost every id'd <button> in this popup carries a background
        // command name in its value, which sendMessageManager() passes straight to
        // browser.runtime.sendMessage({command: ...}). Restoring those from local storage would let
        // a stored value decide which command a click dispatches. Only the two spider view buttons
        // actually hold data in .value.
        selector: 'button.persist-value',
        property: 'value',
        restore: (element, value) => {
            element.value = value;
        }
    },
    {
        // opt-in: the other id'd <code> blocks are rebuilt by their own tab script after the
        // restore, and hljs line numbering wraps the code in a <table> whose textContent
        // concatenates the lines without newlines - so persisting them stored a mangled blob.
        selector: 'code.persist-text',
        property: 'textContent',
        sweep: false,
        restore: restoreHighlightedCode
    }
];

const PERSIST_TARGET_SELECTOR = PERSIST_TARGETS.map(target => target.selector).join(', ');

// Input-like elements are swept on each flush, because their value can be set programmatically
// (`textarea.value = ...` on an output field) without firing an event or mutating the DOM, so a
// mutation record never arrives for them. Entries marked sweep:false are excluded: <code> blocks
// are the bulk of the document and always show up as characterData/childList mutations anyway, and
// the VirtualSelect elements have their own change event.
const PERSIST_SWEEP_SELECTOR = PERSIST_TARGETS
    .filter(target => target.sweep !== false)
    .map(target => target.selector)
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

    // Use addGlobalEventListener for dynamic elements. The VirtualSelect elements go through the
    // same queue as everything else now: serialising their value is the job of the read() in their
    // PERSIST_TARGETS entry, and routing them here is what makes the opt-out marker apply to them
    // too. setValue() assigns .value before it dispatches change, so the flush reads the new value.
    addGlobalEventListener('change',
        'input[type="checkbox"], select, textarea, .virtual-select-general, .virtual-select-google-dork',
        event => queueElementSave(event.target));
    addGlobalEventListener('input', 'textarea', event => queueElementSave(event.target));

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
        if (!isPersistProtectedKey(key)) {
            localStorage.removeItem(key);
        }
    }
}

/**
 * isPersistProtectedKey()
 *
 * Single predicate for "must survive removeElementsFromLocalStorage()". This function is the user's
 * erasure control, so the rule for what it spares lives in exactly one place.
 *
 * @param key the local storage key
 * @returns {boolean}
 */
function isPersistProtectedKey(key) {
    // The tab position keys are named per nav group, so their exact names are not known up front
    // and they are matched by prefix - listing them literally is what made the previous scheme
    // impossible to extend.
    //
    // The prefix is read here at call time rather than into a module-level constant on purpose: it
    // is owned by tabsPersistence.js, and resolving it while this file is still loading would make
    // the whole persistence layer depend on the order of two <script> tags.
    const protectedPrefixes = [TAB_POSITION_KEY_PREFIX];

    return PERSIST_PROTECTED_KEYS.includes(key)
        || protectedPrefixes.some(prefix => key.startsWith(prefix));
}

/**
 * loadElementsFromLocalStorage()
 *
 * load all elements from local storage
 */
function loadElementsFromLocalStorage() {
    const restored = new Set();

    PERSIST_TARGETS.forEach(target => {
        document.querySelectorAll(target.selector).forEach(element => {
            // an element can match more than one selector; the first (most specific) entry owns it
            if (!element.id || restored.has(element)) {
                return;
            }

            const savedValue = localStorage.getItem(element.id);
            if (savedValue === null) {
                return;
            }

            restored.add(element);

            try {
                target.restore(element, savedValue);
            } catch (error) {
                // one unusable value must never abort the restore of everything after it
                console.warn(`Unable to restore '${element.id}' from local storage:`, error);
            }
        });
    });
}

/**
 * restoreVirtualSelect()
 *
 * VirtualSelect replaces the original <select> with a <div> and attaches its own API to it. The
 * `value` on that div is a plain data property with no setter, so assigning to it updates the
 * property and nothing else: the widget's selected values, its rendered label and its option state
 * are all untouched, and for a multiple select it leaves a JSON string where the rest of the code
 * expects an array. setValue() is the only way in.
 *
 * The restore is deliberately silent. The tab scripts register their change listeners in their own
 * DOMContentLoaded handlers, which run after extension-main.js, so a change event fired here would
 * reach nobody while still triggering a redundant write - and on an allowNewOption widget, a
 * duplicate stored option.
 *
 * @param element the VirtualSelect element
 * @param savedValue the stored value
 * @param multiple whether the widget holds an array of values
 */
function restoreVirtualSelect(element, savedValue, multiple) {
    // VirtualSelect.init() has not run, or the widget was destroyed and not re-initialised
    if (!element.virtualSelect || typeof element.setValue !== 'function') {
        return;
    }

    if (savedValue === "" || savedValue === "[]") {
        return;
    }

    let value = savedValue;

    if (multiple) {
        if (!Formatter.isValidJSON(savedValue)) {
            return;
        }

        value = JSON.parse(savedValue);

        // a value stored before the array was serialised properly would arrive double encoded;
        // leaving the widget alone lets the next selection heal it
        if (!Array.isArray(value)) {
            return;
        }
    }

    // true = disableEvent
    element.setValue(value, true);
}

/**
 * readVirtualSelectValue()
 *
 * A multiple VirtualSelect exposes an array on `.value`, a single one a string. Storing the array as
 * JSON keeps the two apart, and String() is the fallback so a half-initialised widget can never
 * produce a double-encoded value.
 *
 * @param element the VirtualSelect element
 * @returns {string}
 */
function readVirtualSelectValue(element) {
    const value = element.value;

    if (Array.isArray(value)) {
        return JSON.stringify(value);
    }

    return value === null || value === undefined ? "" : String(value);
}

/**
 * restoreTextareaValue()
 *
 * @param element the textarea
 * @param savedValue the stored value
 */
function restoreTextareaValue(element, savedValue) {
    element.value = savedValue;

    // pretty-print stored JSON payloads (spider and toolbox output). Restricted to objects and
    // arrays on purpose: isValidJSON() also accepts a bare number or the word "null", and
    // reformatting something the user typed by hand is not a restore.
    if (/^\s*[{[]/.test(savedValue) && Formatter.isValidJSON(savedValue)) {
        element.value = Formatter.formatJSON(savedValue);
    }
}

/**
 * restoreHighlightedCode()
 *
 * Restoring textContent replaces the highlight.js markup with a plain text node and nothing
 * re-highlights after loadElementsFromLocalStorage(), so the restore has to do it itself.
 *
 * Line numbering is deliberately not re-applied: hljs-ln wraps the code in a <table>, and the
 * textContent of that table concatenates the lines without newlines - which is what mangled the
 * stored value in the first place.
 *
 * @param element the <code> element
 * @param savedValue the stored code
 */
function restoreHighlightedCode(element, savedValue) {
    element.textContent = savedValue;

    // highlight.js refuses to highlight an element twice unless this marker is cleared
    delete element.dataset.highlighted;
    element.classList.remove('hljs');
    hljs.highlightElement(element);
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

    const target = persistTargetFor(element);
    if (!target) {
        return;
    }

    // skip elements that did not actually change since the last write
    const value = target.read ? target.read(element) : String(element[target.property]);
    if (lastPersistedValues.get(element.id) === value) {
        return;
    }

    lastPersistedValues.set(element.id, value);
    writeToLocalStorage(element.id, value);
}

/**
 * persistTargetFor()
 *
 * looks up the PERSIST_TARGETS entry that owns this element, or null when it is not persisted.
 * Because the opt-out marker is part of the selectors, an element that opted out matches nothing
 * here and is therefore never written.
 *
 * @param element
 * @returns {Object|null}
 */
function persistTargetFor(element) {
    if (!element || typeof element.matches !== 'function') {
        return null;
    }

    return PERSIST_TARGETS.find(target => element.matches(target.selector)) || null;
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
