// ── Message listener ─────────────────────────────────────────────────────────

browser.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (tabs.length === 0) return;

    const activeTabId = tabs[0].id;
    const msg = message.hasOwnProperty("value")
        ? { command: message.command, id: message.id, value: message.value, targetSelectValue: message.targetSelectValue }
        : { command: message.command, id: message.id, messageData: message.messageData };

    browser.tabs.sendMessage(activeTabId, msg).catch(() => {});
});

