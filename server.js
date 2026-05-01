import express from 'express';
import cors from 'cors';
import { exec } from 'child_process';

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Helper to run PowerShell commands
function runPowerShell(command, timeout = 30000) {
  return new Promise((resolve, reject) => {
    exec(command, { shell: 'powershell.exe', timeout }, (error, stdout, stderr) => {
      if (error && !error.killed) {
        reject(stderr || error.message);
      } else {
        resolve(stdout || 'Command executed successfully');
      }
    });
  });
}

// General command execution endpoint
app.post('/api/execute', (req, res) => {
  const { command } = req.body;

  if (!command) {
    return res.status(400).json({ error: 'No command provided' });
  }

  console.log(`\n--- Executing Command ---`);
  console.log(command);
  console.log(`-------------------------\n`);

  exec(command, { shell: 'powershell.exe', timeout: 30000 }, (error, stdout, stderr) => {
    if (error) {
      if (error.killed) {
        console.log(`Command timed out (OK for long-running scripts)`);
        return res.json({ success: true, output: 'Command executed (fire-and-forget)' });
      }
      console.error(`Execution error: ${error.message}`);
      return res.status(500).json({ success: false, output: stderr || error.message });
    }
    
    console.log(`Execution success. Output:\n${stdout}`);
    return res.json({ success: true, output: stdout || 'Command executed successfully' });
  });
});

// ============================================
// SPOTIFY: Dedicated endpoint for reliable playback
// ============================================
app.post('/api/spotify/play', async (req, res) => {
  const { query } = req.body;

  if (!query) {
    return res.status(400).json({ error: 'No song query provided' });
  }

  console.log(`\n--- Spotify Play: "${query}" ---`);

  // Step 1: Open Spotify with the search URI
  const spotifySearchScript = `
Start-Process "spotify:search:${query.replace(/"/g, '')}"
`;

  // Step 2: Wait for Spotify to open and focus it, then navigate and play
  const focusAndPlayScript = `
Start-Sleep -Seconds 5

# Bring Spotify window to the foreground
$wshell = New-Object -ComObject wscript.shell
$spotifyProcess = Get-Process -Name "Spotify" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }
if ($spotifyProcess) {
    $wshell.AppActivate($spotifyProcess.Id)
    Start-Sleep -Milliseconds 800
    
    # Send Enter to select the first search result
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
    Start-Sleep -Milliseconds 500
    [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
    
    Write-Output "Spotify: Playing '${ query }'"
} else {
    Write-Output "Spotify process not found. Is Spotify installed?"
}
`;

  try {
    // Fire step 1 immediately
    await runPowerShell(spotifySearchScript, 10000);
    console.log('Spotify search opened');

    // Fire step 2 (focus + play) 
    const output = await runPowerShell(focusAndPlayScript, 15000);
    console.log('Spotify focus + play done:', output);

    return res.json({ success: true, output: output.trim() });
  } catch (err) {
    console.error('Spotify play error:', err);
    return res.status(500).json({ success: false, output: String(err) });
  }
});

// Quick-launch endpoint for common apps
app.post('/api/launch', (req, res) => {
  const { app: appName, args } = req.body;

  const appCommands = {
    'spotify': 'Start-Process "spotify:"',
    'chrome': 'Start-Process "chrome"',
    'notepad': 'Start-Process "notepad"',
    'calculator': 'Start-Process "calc"',
    'explorer': 'Start-Process "explorer"',
    'settings': 'Start-Process "ms-settings:"',
    'youtube': 'Start-Process "https://youtube.com"',
    'github': 'Start-Process "https://github.com"',
  };

  const command = args 
    ? `${appCommands[appName] || `Start-Process "${appName}"`}; ${args}` 
    : appCommands[appName] || `Start-Process "${appName}"`;

  console.log(`\n--- Quick Launch: ${appName} ---`);
  console.log(command);

  exec(command, { shell: 'powershell.exe', timeout: 10000 }, (error, stdout, stderr) => {
    if (error && !error.killed) {
      return res.status(500).json({ success: false, output: stderr || error.message });
    }
    return res.json({ success: true, output: stdout || `${appName} launched` });
  });
});

// Media control endpoint
app.post('/api/media', (req, res) => {
  const { action } = req.body;

  const mediaScript = `
Add-Type -TypeDefinition '
using System; using System.Runtime.InteropServices;
public class MediaKey {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, int dwExtraInfo);
  public static void Play() { keybd_event(0xB3, 0, 0, 0); keybd_event(0xB3, 0, 2, 0); }
  public static void Next() { keybd_event(0xB0, 0, 0, 0); keybd_event(0xB0, 0, 2, 0); }
  public static void Prev() { keybd_event(0xB1, 0, 0, 0); keybd_event(0xB1, 0, 2, 0); }
  public static void VolUp() { keybd_event(0xAF, 0, 0, 0); keybd_event(0xAF, 0, 2, 0); }
  public static void VolDown() { keybd_event(0xAE, 0, 0, 0); keybd_event(0xAE, 0, 2, 0); }
  public static void Mute() { keybd_event(0xAD, 0, 0, 0); keybd_event(0xAD, 0, 2, 0); }
}' -Language CSharp -ErrorAction SilentlyContinue
`;

  const actionMap = {
    'play': '[MediaKey]::Play()',
    'pause': '[MediaKey]::Play()',
    'next': '[MediaKey]::Next()',
    'previous': '[MediaKey]::Prev()',
    'volume_up': '[MediaKey]::VolUp()',
    'volume_down': '[MediaKey]::VolDown()',
    'mute': '[MediaKey]::Mute()',
  };

  const actionCmd = actionMap[action];
  if (!actionCmd) {
    return res.status(400).json({ error: `Unknown media action: ${action}` });
  }

  const fullCommand = mediaScript + actionCmd;
  console.log(`\n--- Media Control: ${action} ---`);

  exec(fullCommand, { shell: 'powershell.exe', timeout: 10000 }, (error, stdout, stderr) => {
    if (error && !error.killed) {
      return res.status(500).json({ success: false, output: stderr || error.message });
    }
    return res.json({ success: true, output: `Media ${action} executed` });
  });
});

app.listen(PORT, () => {
  console.log(`Local AI Execution Server running on http://localhost:${PORT}`);
});
