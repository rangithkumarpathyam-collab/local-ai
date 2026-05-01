import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from './components/ChatMessage';
import { ChatInput } from './components/ChatInput';
import { queryOllama } from './lib/ollama';
import { Cpu } from 'lucide-react';

// Detects if the user's prompt is a Spotify play command
function extractSpotifyQuery(userText) {
  const lower = userText.toLowerCase();
  
  // Match patterns like "play X on spotify", "open spotify and play X", "play X song", etc.
  const patterns = [
    /(?:open\s+spotify\s+and\s+play|play\s+on\s+spotify|spotify\s+play)\s+(.+)/i,
    /(?:play)\s+(.+?)(?:\s+on\s+spotify|\s+in\s+spotify)/i,
    /(?:open\s+spotify\s+(?:and\s+)?(?:play|start))\s+(.+)/i,
    /(?:play\s+the\s+song|play\s+song|play\s+music|play)\s+(.+)/i,
  ];

  // Only match if the text mentions spotify or music/song/play
  const isSpotifyRelated = /spotify|play.*song|play.*music|play.*track/i.test(lower);
  
  for (const pattern of patterns) {
    const match = userText.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  // If it mentions spotify and play but didn't match above, try a simpler extraction
  if (/spotify/i.test(lower) && /play/i.test(lower)) {
    const afterPlay = lower.split(/play\s+/i)[1];
    if (afterPlay) {
      return afterPlay.replace(/on\s+spotify|in\s+spotify/gi, '').trim();
    }
  }

  return null;
}

function App() {
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'Local AI System Initialized. Awaiting input...' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const chatAreaRef = useRef(null);

  useEffect(() => {
    if (chatAreaRef.current) {
      chatAreaRef.current.scrollTop = chatAreaRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSend = async (userText) => {
    const newMessages = [...messages, { role: 'user', content: userText }];
    setMessages(newMessages);
    setIsLoading(true);

    // Check if this is a Spotify play command — bypass AI and use dedicated endpoint
    const spotifyQuery = extractSpotifyQuery(userText);
    
    if (spotifyQuery) {
      try {
        const spotifyRes = await fetch('http://localhost:3001/api/spotify/play', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: spotifyQuery }),
        });
        const data = await spotifyRes.json();
        
        const statusMsg = data.success 
          ? `🎵 Opening Spotify and playing **"${spotifyQuery}"**...\n\n\`\`\`\n${data.output}\n\`\`\`` 
          : `❌ Failed to play on Spotify: ${data.output}`;
        
        setMessages([...newMessages, { role: 'ai', content: statusMsg }]);
      } catch (err) {
        setMessages([...newMessages, { role: 'ai', content: `❌ Could not reach the execution server. Is it running?\n\n${err.message}` }]);
      }
      setIsLoading(false);
      return;
    }

    // Regular AI flow for non-Spotify commands
    const aiResponseText = await queryOllama(userText);
    
    setMessages([...newMessages, { role: 'ai', content: aiResponseText }]);
    setIsLoading(false);

    // Auto-execute logic for PowerShell code blocks
    const codeBlockRegex = /```(?:\w+)?\n([\s\S]*?)```/i;
    const match = aiResponseText.match(codeBlockRegex);
    if (match && match[1]) {
      const commandToRun = match[1].trim();
      try {
        await fetch('http://localhost:3001/api/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: commandToRun }),
        });
      } catch (err) {
        console.error("Auto-execution failed:", err);
      }
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <Cpu color="var(--accent-color)" size={28} />
        <h1>Antigravity Terminal</h1>
        <div className="status-dot" title="System Online"></div>
      </header>
      
      <div className="chat-area" ref={chatAreaRef}>
        {messages.map((msg, idx) => (
          <ChatMessage key={idx} message={msg} />
        ))}
        {isLoading && (
          <div className="typing-indicator">
            <span></span><span></span><span></span>
          </div>
        )}
      </div>

      <ChatInput onSend={handleSend} disabled={isLoading} />
    </div>
  );
}

export default App;
