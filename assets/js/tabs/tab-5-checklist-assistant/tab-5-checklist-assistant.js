/**
 * initChecklistAssistantContent()
 */
function initChecklistAssistantContent() {
    // general checklists
    new CheckList(checklist.osint_general, "checklist-assistant-osint-container", "OSINT").buildChecklist(synt_bash)
    new CheckList(checklist.osint_dark_web, "checklist-assistant-osint-dark-web-container", "Dark web OSINT").buildChecklist(synt_bash)
    new CheckList(checklist.protocol_general, "checklist-assistant-protocol-general-container", "General protocols").buildChecklist(synt_bash)
    new CheckList(checklist.web_pentest_general, "checklist-assistant-web-pentest-general-container", "WEB").buildChecklist(synt_bash)
    new CheckList(checklist.web_api_check, "checklist-assistant-web-api-container", "WEB-API").buildChecklist(synt_bash)
    new CheckList(checklist.windows_privesc, "checklist-assistant-windows-privesc-container", "Windows Privilege Escalation").buildChecklist(synt_powershell)
    new CheckList(checklist.windows_ad, "checklist-assistant-windows-ad-container", "Windows Active Directory").buildChecklist(synt_powershell)
    new CheckList(checklist.windows_post_exploitation, "checklist-assistant-windows-post-exploitation-container", "Windows post-exploitation").buildChecklist(synt_powershell)
    new CheckList(checklist.linux_privesc, "checklist-assistant-linux-privesc-container", "Linux Privilege escalation").buildChecklist(synt_bash)
    new CheckList(checklist.stuck_general, "checklist-assistant-stuck-container", "I'm stuck what the f*ck").buildChecklist(synt_bash)
}

let checklist = {}