document.addEventListener('DOMContentLoaded', () => {

    // resolve the persist data state FIRST: when persistence is off this wipes local storage,
    // and everything below (pentest parameters, checklists, code elements, accordion, modal)
    // reads local storage while building itself. Deciding this any later means part of the UI
    // renders from data that is deleted moments afterwards.
    initPersistDataState();

    // highlight all static code elements (dynamically built CodeElement instances highlight themselves)
    document.querySelectorAll("pre code").forEach((block) => {
        hljs.highlightElement(block);
        hljs.lineNumbersBlock(block);
    });

    // initialize the pentest parameters single select elements
    initPentestParametersMultiple()

    // init the virtual select elements
    initVirtualSelect();

    // init the event listeners
    initEventListeners([
        initReplaceHoverApp,
        initTabPersistence,
        initCopyContentByClass,
        initResetContentByClass,
        initRefreshControl,
        initApplyPentestParameters,
    ]);

    // init the message manager (global)
    sendMessageManager();
    recieveMessageManager();

    // init/build the content for the shell assistant tabs (reverse, bind, transfer)
    initShellAssistantContent();

    // init checklist assistant content
    initChecklistAssistantContent();

    // init usefull command list content
    initUsefulCommandListContent();

    // init the resources list
    initResourcesList();

    // make all tables sortable
    initTableSortable();

    // search functionality for tables
    searchTable("search-resource-input", "resources-table");

    // manage the state of all accordions
    initAccordionPersistence();

    // restore the stored element values and start monitoring changes (state was resolved above)
    initPersistDataMonitor();

    // add bootstrap tooltip
    initTooltip()

    // init the active modal if there is anything saved
    initModalPersistence();
});

