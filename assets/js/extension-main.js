/**
 * safeStep()
 *
 * Runs one initialisation step in isolation.
 *
 * The whole popup is built from the single DOMContentLoaded handler below, so an exception thrown
 * by any step used to abort every step after it - one corrupted local storage value was enough to
 * leave a popup with no checklists, no persistence monitor and no tooltips, with no way back
 * because the switch that would have wiped the value was in the dead UI. A failing step is now
 * reported and skipped, so the rest of the popup still comes up.
 *
 * @param label name of the step, used to identify it in the console
 * @param step the step to run
 */
function safeStep(label, step) {
    try {
        step();
    } catch (error) {
        console.error(`Initialisation step '${label}' failed:`, error);
    }
}

document.addEventListener('DOMContentLoaded', () => {

    // resolve the persist data state FIRST: when persistence is off this wipes local storage,
    // and everything below (pentest parameters, checklists, code elements, accordion, modal)
    // reads local storage while building itself. Deciding this any later means part of the UI
    // renders from data that is deleted moments afterwards.
    safeStep('persist data state', initPersistDataState);

    // highlight all static code elements (dynamically built CodeElement instances highlight themselves)
    safeStep('highlight static code', () => {
        document.querySelectorAll("pre code").forEach((block) => {
            hljs.highlightElement(block);
            hljs.lineNumbersBlock(block);
        });
    });

    // initialize the pentest parameters single select elements
    safeStep('pentest parameters', initPentestParametersMultiple);

    // init the virtual select elements
    safeStep('virtual select', initVirtualSelect);

    // init the event listeners
    safeStep('event listeners', () => initEventListeners([
        initReplaceHoverApp,
        initTabPersistence,
        initCopyContentByClass,
        initResetContentByClass,
        initRefreshControl,
        initApplyPentestParameters,
    ]));

    // init the message manager (global)
    safeStep('message manager', () => {
        sendMessageManager();
        recieveMessageManager();
    });

    // init/build the content for the shell assistant tabs (reverse, bind, transfer)
    safeStep('shell assistant content', initShellAssistantContent);

    // init checklist assistant content
    safeStep('checklist assistant content', initChecklistAssistantContent);

    // init usefull command list content
    safeStep('useful command list content', initUsefulCommandListContent);

    // init the resources list
    safeStep('resources list', initResourcesList);

    // make all tables sortable
    safeStep('sortable tables', initTableSortable);

    // search functionality for tables
    safeStep('resource search', () => searchTable("search-resource-input", "resources-table"));

    // manage the state of all accordions
    safeStep('accordion persistence', initAccordionPersistence);

    // restore the stored element values and start monitoring changes (state was resolved above)
    safeStep('persist data monitor', initPersistDataMonitor);

    // add bootstrap tooltip
    safeStep('tooltips', initTooltip);

    // init the active modal if there is anything saved
    safeStep('modal persistence', initModalPersistence);
});
