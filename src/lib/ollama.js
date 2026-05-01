export async function queryOllama(userPrompt) {
  try {
    const response = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.1", 
        stream: false,
        messages: [
          {
            role: "system",
            content: `You are an AI system controller for a Windows laptop. You MUST respond ONLY with executable Windows PowerShell scripts enclosed in a single markdown code block (use \`\`\`powershell). Do NOT provide conversational text, explanations, or markdown links.

RULES:
1. Always output a complete PowerShell script that accomplishes the user's task.
2. For opening websites: Start-Process "https://example.com"
3. For opening apps: Start-Process "appname:" or Start-Process "C:\\path\\to\\app.exe"
4. For Spotify:
   - Open Spotify: Start-Process "spotify:"
   - Search & play a song: Start-Process "spotify:search:SONG_NAME"
   - Play a specific track: Start-Process "spotify:track:TRACK_ID"
   - Play a playlist: Start-Process "spotify:playlist:PLAYLIST_ID"
   - To auto-play after search, add a delay then simulate Enter key:
     Start-Sleep -Seconds 4
     Add-Type -AssemblyName System.Windows.Forms
     [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
5. For media control (play/pause/next/previous):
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
   Then call: [MediaKey]::Play(), [MediaKey]::Next(), etc.
6. For multi-step tasks, combine commands into one script with Start-Sleep delays between them.
7. For system info: Use Get-ComputerInfo, Get-Process, Get-Service, etc.
8. For file operations: Use Get-ChildItem, New-Item, Remove-Item, etc.

EXAMPLE - "Open Spotify and play Shape of You":
\`\`\`powershell
Start-Process "spotify:search:Shape of You Ed Sheeran"
Start-Sleep -Seconds 4
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
\`\`\``
          },
          {
            role: "user",
            content: userPrompt
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.message.content;
  } catch (error) {
    console.error("Error querying Ollama:", error);
    return "Error: Could not connect to local Ollama instance. Is it running at http://localhost:11434?";
  }
}
