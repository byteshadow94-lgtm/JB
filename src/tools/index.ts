import type { ToolDefinition } from '../agent/types';
import { screenshotTool } from './screenshot';
import { mouseMoveTool } from './mouseMove';
import { clickTool } from './click';
import { doubleClickTool } from './doubleClick';
import { rightClickTool } from './rightClick';
import { dragTool } from './drag';
import { scrollTool } from './scroll';
import { typeTextTool } from './typeText';
import { pressKeyTool } from './pressKey';
import { hotkeyTool } from './hotkey';
import { openAppTool } from './openApp';
import { closeAppTool } from './closeApp';
import { listRunningAppsTool } from './listRunningApps';
import { focusWindowTool } from './focusWindow';
import { windowManageTool } from './windowManage';
import { listMonitorsTool } from './listMonitors';
import { runShellTool } from './runShell';
import { fileReadTool } from './fileRead';
import { fileWriteTool } from './fileWrite';
import { fileListTool } from './fileList';
import { fileSearchTool } from './fileSearch';
import { fileMoveTool } from './fileMove';
import { fileDeleteTool } from './fileDelete';
import { openUrlTool } from './openUrl';
import { webSearchTool } from './webSearch';
import { webFetchTool } from './webFetch';
import { clipboardReadTool } from './clipboardRead';
import { clipboardWriteTool } from './clipboardWrite';
import { volumeControlTool } from './volumeControl';
import { brightnessControlTool } from './brightnessControl';
import { mediaControlTool } from './mediaControl';
import { processManagerTool } from './processManager';
import { systemDiagnosticsTool } from './systemDiagnostics';
import { desktopNotifyTool } from './desktopNotify';
import { powerControlTool } from './powerControl';
import { ocrScreenTool } from './ocrScreen';
import { recallMemoryTool, rememberFactTool } from './memoryTools';
import { createReminderTool, listRemindersTool } from './reminderTools';
import { listNotesTool, saveNoteTool } from './notesTool';

export const ALL_CORE_TOOLS: ToolDefinition[] = [
  screenshotTool,
  listMonitorsTool,
  ocrScreenTool,
  mouseMoveTool,
  clickTool,
  doubleClickTool,
  rightClickTool,
  dragTool,
  scrollTool,
  typeTextTool,
  pressKeyTool,
  hotkeyTool,
  openAppTool,
  closeAppTool,
  listRunningAppsTool,
  focusWindowTool,
  windowManageTool,
  runShellTool,
  fileReadTool,
  fileWriteTool,
  fileListTool,
  fileSearchTool,
  fileMoveTool,
  fileDeleteTool,
  openUrlTool,
  webSearchTool,
  webFetchTool,
  clipboardReadTool,
  clipboardWriteTool,
  volumeControlTool,
  brightnessControlTool,
  mediaControlTool,
  processManagerTool,
  systemDiagnosticsTool,
  desktopNotifyTool,
  powerControlTool,
  rememberFactTool,
  recallMemoryTool,
  createReminderTool,
  listRemindersTool,
  saveNoteTool,
  listNotesTool,
];
