"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALL_CORE_TOOLS = void 0;
const screenshot_1 = require("./screenshot");
const mouseMove_1 = require("./mouseMove");
const click_1 = require("./click");
const doubleClick_1 = require("./doubleClick");
const rightClick_1 = require("./rightClick");
const drag_1 = require("./drag");
const scroll_1 = require("./scroll");
const typeText_1 = require("./typeText");
const pressKey_1 = require("./pressKey");
const hotkey_1 = require("./hotkey");
const openApp_1 = require("./openApp");
const closeApp_1 = require("./closeApp");
const listRunningApps_1 = require("./listRunningApps");
const focusWindow_1 = require("./focusWindow");
const windowManage_1 = require("./windowManage");
const listMonitors_1 = require("./listMonitors");
const runShell_1 = require("./runShell");
const fileRead_1 = require("./fileRead");
const fileWrite_1 = require("./fileWrite");
const fileList_1 = require("./fileList");
const fileSearch_1 = require("./fileSearch");
const fileMove_1 = require("./fileMove");
const fileDelete_1 = require("./fileDelete");
const openUrl_1 = require("./openUrl");
const webSearch_1 = require("./webSearch");
const webFetch_1 = require("./webFetch");
const clipboardRead_1 = require("./clipboardRead");
const clipboardWrite_1 = require("./clipboardWrite");
const volumeControl_1 = require("./volumeControl");
const brightnessControl_1 = require("./brightnessControl");
const mediaControl_1 = require("./mediaControl");
const processManager_1 = require("./processManager");
const systemDiagnostics_1 = require("./systemDiagnostics");
const desktopNotify_1 = require("./desktopNotify");
const powerControl_1 = require("./powerControl");
const ocrScreen_1 = require("./ocrScreen");
const memoryTools_1 = require("./memoryTools");
const reminderTools_1 = require("./reminderTools");
const notesTool_1 = require("./notesTool");
const uiAutomation_1 = require("./uiAutomation");
const setOfMarks_1 = require("./setOfMarks");
const systemSettings_1 = require("./systemSettings");
const wingetTool_1 = require("./wingetTool");
const documentRead_1 = require("./documentRead");
const macroTool_1 = require("./macroTool");
const devStudioTools_1 = require("./devStudioTools");
exports.ALL_CORE_TOOLS = [
    screenshot_1.screenshotTool,
    setOfMarks_1.screenshotSomTool,
    uiAutomation_1.uiGetTreeTool,
    uiAutomation_1.uiClickElementTool,
    setOfMarks_1.uiClickMarkTool,
    listMonitors_1.listMonitorsTool,
    ocrScreen_1.ocrScreenTool,
    mouseMove_1.mouseMoveTool,
    click_1.clickTool,
    doubleClick_1.doubleClickTool,
    rightClick_1.rightClickTool,
    drag_1.dragTool,
    scroll_1.scrollTool,
    typeText_1.typeTextTool,
    pressKey_1.pressKeyTool,
    hotkey_1.hotkeyTool,
    openApp_1.openAppTool,
    closeApp_1.closeAppTool,
    listRunningApps_1.listRunningAppsTool,
    focusWindow_1.focusWindowTool,
    windowManage_1.windowManageTool,
    wingetTool_1.wingetTool,
    runShell_1.runShellTool,
    fileRead_1.fileReadTool,
    fileWrite_1.fileWriteTool,
    fileList_1.fileListTool,
    fileSearch_1.fileSearchTool,
    fileMove_1.fileMoveTool,
    fileDelete_1.fileDeleteTool,
    documentRead_1.documentReadTool,
    devStudioTools_1.devScaffoldProjectTool,
    devStudioTools_1.devWriteFileTool,
    devStudioTools_1.devRunTestsTool,
    devStudioTools_1.devGitStatusTool,
    devStudioTools_1.devPlatformConnectTool,
    devStudioTools_1.securityScanSecretsTool,
    openUrl_1.openUrlTool,
    webSearch_1.webSearchTool,
    webFetch_1.webFetchTool,
    clipboardRead_1.clipboardReadTool,
    clipboardWrite_1.clipboardWriteTool,
    volumeControl_1.volumeControlTool,
    brightnessControl_1.brightnessControlTool,
    mediaControl_1.mediaControlTool,
    processManager_1.processManagerTool,
    systemSettings_1.systemSettingsTool,
    systemDiagnostics_1.systemDiagnosticsTool,
    desktopNotify_1.desktopNotifyTool,
    powerControl_1.powerControlTool,
    memoryTools_1.rememberFactTool,
    memoryTools_1.recallMemoryTool,
    reminderTools_1.createReminderTool,
    reminderTools_1.listRemindersTool,
    notesTool_1.saveNoteTool,
    notesTool_1.listNotesTool,
    macroTool_1.macroListTool,
    macroTool_1.macroRunTool,
];
