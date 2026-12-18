"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stopWindowsTTS = stopWindowsTTS;
exports.speakWithWindowsTTS = speakWithWindowsTTS;
exports.stopWindowsDictation = stopWindowsDictation;
exports.startWindowsDictation = startWindowsDictation;
exports.stopWindowsWakeWord = stopWindowsWakeWord;
exports.startWindowsWakeWord = startWindowsWakeWord;
exports.cleanupSpeechEngine = cleanupSpeechEngine;
const child_process_1 = require("child_process");
let ttsProc = null;
let dictationProc = null;
let wakeProc = null;
function isWin() {
    return process.platform === 'win32';
}
function stopWindowsTTS() {
    if (ttsProc) {
        try {
            ttsProc.kill();
        }
        catch {
            // ignore
        }
        ttsProc = null;
    }
}
function speakWithWindowsTTS(text, rate = 1.0, onDone) {
    if (!isWin()) {
        onDone?.();
        return false;
    }
    stopWindowsTTS();
    const clean = text.replace(/[`*_#>\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) {
        onDone?.();
        return false;
    }
    // Map 0.6..1.6 to SAPI rate -4..5
    const sapiRate = Math.max(-4, Math.min(5, Math.round((rate - 1) * 8)));
    const script = [
        'Add-Type -AssemblyName System.Speech',
        '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
        `$s.Rate = ${sapiRate}`,
        '$t = [Console]::In.ReadToEnd()',
        'if ($t.Trim().Length -gt 0) { $s.Speak($t) }',
    ].join('; ');
    try {
        const child = (0, child_process_1.spawn)('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
            windowsHide: true,
            stdio: ['pipe', 'ignore', 'ignore'],
        });
        ttsProc = child;
        child.stdin?.write(clean, 'utf-8');
        child.stdin?.end();
        child.on('exit', () => {
            if (ttsProc === child)
                ttsProc = null;
            onDone?.();
        });
        child.on('error', () => {
            if (ttsProc === child)
                ttsProc = null;
            onDone?.();
        });
        return true;
    }
    catch {
        onDone?.();
        return false;
    }
}
function stopWindowsDictation() {
    if (dictationProc) {
        try {
            dictationProc.stdin?.write('STOP\n');
            dictationProc.stdin?.end();
        }
        catch {
            // ignore
        }
        const ref = dictationProc;
        setTimeout(() => {
            try {
                ref.kill();
            }
            catch {
                // ignore
            }
        }, 800);
        dictationProc = null;
    }
}
function startWindowsDictation(handlers) {
    if (!isWin()) {
        handlers.onError('Windows offline speech engine is only available on Windows.');
        return false;
    }
    stopWindowsDictation();
    const script = `
Add-Type -AssemblyName System.Speech
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
  $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine
  $rec.SetInputToDefaultAudioDevice()
  $rec.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
  $script:buf = New-Object System.Collections.Generic.List[string]
  $rec.add_SpeechHypothesized({
    param($s, $e)
    if ($e.Result.Text) {
      Write-Output ("PARTIAL:" + $e.Result.Text)
      [Console]::Out.Flush()
    }
  })
  $rec.add_SpeechRecognized({
    param($s, $e)
    if ($e.Result.Text -and $e.Result.Confidence -ge 0.25) {
      $script:buf.Add($e.Result.Text)
      Write-Output ("PARTIAL:" + ($script:buf -join " "))
      [Console]::Out.Flush()
    }
  })
  $rec.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)
  Write-Output "READY"
  [Console]::Out.Flush()
  $line = [Console]::In.ReadLine()
  $rec.RecognizeAsyncStop()
  Start-Sleep -Milliseconds 180
  $final = ($script:buf -join " ").Trim()
  Write-Output ("FINAL:" + $final)
  [Console]::Out.Flush()
  $rec.Dispose()
} catch {
  Write-Output ("ERR:" + $_.Exception.Message)
  [Console]::Out.Flush()
}
`;
    try {
        const child = (0, child_process_1.spawn)('powershell.exe', ['-NoProfile', '-Command', script], {
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        dictationProc = child;
        let buffer = '';
        let sentFinal = false;
        child.stdout?.setEncoding('utf-8');
        child.stdout?.on('data', (chunk) => {
            buffer += chunk;
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? '';
            for (const raw of lines) {
                const line = raw.trim();
                if (!line)
                    continue;
                if (line.startsWith('PARTIAL:')) {
                    handlers.onPartial(line.slice(8).trim());
                }
                else if (line.startsWith('FINAL:')) {
                    sentFinal = true;
                    handlers.onFinal(line.slice(6).trim());
                }
                else if (line.startsWith('ERR:')) {
                    sentFinal = true;
                    handlers.onError(line.slice(4).trim() || 'Microphone recognition failed.');
                }
            }
        });
        child.on('exit', () => {
            if (dictationProc === child)
                dictationProc = null;
            if (!sentFinal) {
                handlers.onFinal('');
            }
        });
        child.on('error', (err) => {
            if (dictationProc === child)
                dictationProc = null;
            if (!sentFinal)
                handlers.onError(err.message);
        });
        return true;
    }
    catch (err) {
        handlers.onError(err instanceof Error ? err.message : 'Unable to start Windows dictation.');
        return false;
    }
}
function stopWindowsWakeWord() {
    if (wakeProc) {
        try {
            wakeProc.kill();
        }
        catch {
            // ignore
        }
        wakeProc = null;
    }
}
function startWindowsWakeWord(handlers) {
    if (!isWin())
        return false;
    stopWindowsWakeWord();
    const custom = (handlers.wakeWord || 'hey jb').replace(/["'\\;`$|]/g, '').trim() || 'hey jb';
    const script = `
Add-Type -AssemblyName System.Speech
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
  $rec = New-Object System.Speech.Recognition.SpeechRecognitionEngine
  $rec.SetInputToDefaultAudioDevice()
  $choices = New-Object System.Speech.Recognition.Choices
  $choices.Add(@("${custom}", "hey jb", "hey jarvis", "ok jb", "wake up jb"))
  $gb = New-Object System.Speech.Recognition.GrammarBuilder
  $gb.Append($choices)
  $grammar = New-Object System.Speech.Recognition.Grammar($gb)
  $rec.LoadGrammar($grammar)
  $rec.add_SpeechRecognized({
    param($s, $e)
    if ($e.Result.Confidence -ge 0.55) {
      Write-Output ("WAKE:" + $e.Result.Text)
      [Console]::Out.Flush()
    }
  })
  $rec.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)
  Write-Output "WAKE_READY"
  [Console]::Out.Flush()
  while ($true) {
    $in = [Console]::In.ReadLine()
    if ($null -eq $in -or $in -eq "QUIT") { break }
  }
  $rec.RecognizeAsyncStop()
  $rec.Dispose()
} catch {
  Write-Output ("WAKE_ERR:" + $_.Exception.Message)
  [Console]::Out.Flush()
}
`;
    try {
        const child = (0, child_process_1.spawn)('powershell.exe', ['-NoProfile', '-Command', script], {
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'ignore'],
        });
        wakeProc = child;
        let buf = '';
        child.stdout?.setEncoding('utf-8');
        child.stdout?.on('data', (chunk) => {
            buf += chunk;
            const lines = buf.split(/\r?\n/);
            buf = lines.pop() ?? '';
            for (const raw of lines) {
                const line = raw.trim();
                if (line.startsWith('WAKE:')) {
                    handlers.onWake();
                }
                else if (line === 'WAKE_READY') {
                    handlers.onStatus?.('Offline Windows wake-word active');
                }
                else if (line.startsWith('WAKE_ERR:')) {
                    handlers.onStatus?.(line.slice(9));
                }
            }
        });
        child.on('exit', () => {
            if (wakeProc === child)
                wakeProc = null;
        });
        return true;
    }
    catch {
        return false;
    }
}
function cleanupSpeechEngine() {
    stopWindowsTTS();
    stopWindowsDictation();
    stopWindowsWakeWord();
}
