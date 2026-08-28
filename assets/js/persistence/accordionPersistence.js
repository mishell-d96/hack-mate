// One open item per accordion CONTAINER. Bootstrap already enforces that exclusivity through the
// data-bs-parent attribute the builders set, so one slot per accordion mirrors the UI exactly -
// where the previous single global key made every command list in tab 6 compete for one position,
// and opening a chapter in one list forgot the chapter open in another.
const ACCORDION_POSITION_KEY_PREFIX = "accordion-position:";

// the pre-rewrite key, migrated once by migrateLegacyAccordionPosition()
const LEGACY_ACCORDION_KEY = "active-accordion-item";

/**
 * accordionPositionKey()
 *
 * @param accordionId id of the accordion container
 * @returns {string} the local storage key holding that accordion's open item
 */
function accordionPositionKey(accordionId) {
    return ACCORDION_POSITION_KEY_PREFIX + accordionId;
}

/**
 * initAccordionPersistence()
 *
 * Remembers which item is open in each accordion, so reopening the popup restores it.
 */
function initAccordionPersistence() {
    // Delegated on document and driven by bootstrap's own collapse events rather than a click
    // handler per button: it needs no data-bs-target lookup (so a button using href= cannot throw),
    // it also sees the item an accordion closes by itself through data-bs-parent, and it keeps
    // working for accordions that are built after this runs.
    document.addEventListener("shown.bs.collapse", handleAccordionStateChange);
    document.addEventListener("hidden.bs.collapse", handleAccordionStateChange);

    migrateLegacyAccordionPosition();
    restoreAccordionPositions();
}

/**
 * handleAccordionStateChange()
 *
 * Records or clears the open item of the accordion the event came from.
 * @param event the shown.bs.collapse or hidden.bs.collapse event
 */
function handleAccordionStateChange(event) {
    const item = event.target;
    if (!item || !item.id || !item.classList.contains("accordion-collapse")) {
        return;
    }

    const accordion = item.closest(".accordion");
    if (!accordion || !accordion.id) {
        return;
    }

    const key = accordionPositionKey(accordion.id);

    if (item.classList.contains("show")) {
        // The switch is a privacy control, and this file used to write straight through it - so
        // "off" still recorded the user's position for the rest of the session. Closing an item is
        // deliberately NOT guarded below: removing a key is always allowed.
        if (isPersistDataEnabled()) {
            writeToLocalStorage(key, item.id);
        }
        return;
    }

    // Only clear when the item that closed is the one that was remembered. Switching items fires
    // 'hidden' for the old one, which can land after 'shown' for the new one - clearing
    // unconditionally would throw away the position that was just recorded.
    if (localStorage.getItem(key) === item.id) {
        localStorage.removeItem(key);
    }
}

/**
 * restoreAccordionPositions()
 *
 * Reopens the stored item of every accordion.
 */
function restoreAccordionPositions() {
    document.querySelectorAll(".accordion[id]").forEach(function (accordion) {
        const key = accordionPositionKey(accordion.id);
        const storedItemId = localStorage.getItem(key);

        if (!storedItemId) {
            return;
        }

        const item = document.getElementById(storedItemId);

        // The item has to still exist AND still belong to this accordion: an id stored by an older
        // version of the command data would otherwise open something unrelated.
        if (!item || item.closest(".accordion") !== accordion) {
            localStorage.removeItem(key);
            return;
        }

        // Passing the parent lets bootstrap update the 'collapsed' class and aria-expanded on every
        // button of this accordion, so the chevron matches the item that is open. Opening the item
        // directly left those stale.
        new bootstrap.Collapse(item, {toggle: false, parent: "#" + accordion.id}).show();
    });
}

/**
 * migrateLegacyAccordionPosition()
 *
 * One-off move from the single global key to the per-accordion keys. The legacy key is dropped
 * afterwards, so this runs at most once.
 */
function migrateLegacyAccordionPosition() {
    const legacyItemId = localStorage.getItem(LEGACY_ACCORDION_KEY);
    localStorage.removeItem(LEGACY_ACCORDION_KEY);

    if (!legacyItemId) {
        return;
    }

    const item = document.getElementById(legacyItemId);
    const accordion = item ? item.closest(".accordion") : null;

    if (!accordion || !accordion.id) {
        return;
    }

    const key = accordionPositionKey(accordion.id);
    if (localStorage.getItem(key) === null) {
        writeToLocalStorage(key, legacyItemId);
    }
}
