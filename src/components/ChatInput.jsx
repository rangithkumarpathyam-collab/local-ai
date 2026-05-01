import React, { useState, useRef, useEffect } from 'react';
import { Send, Terminal, Mic, MicOff } from 'lucide-react';

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export function ChatInput({ onSend, disabled }) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        setInput(finalTranscript);
        // Auto-send after final recognition
        setTimeout(() => {
          onSend(finalTranscript.trim());
          setInput('');
          setIsListening(false);
        }, 300);
      } else {
        setInput(interimTranscript);
      }
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [onSend]);

  const toggleListening = () => {
    if (!SpeechRecognition) {
      alert('Speech Recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setInput('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (input.trim() && !disabled) {
      onSend(input.trim());
      setInput('');
    }
  };

  return (
    <div className="input-area">
      <form className="input-container" onSubmit={handleSubmit}>
        <Terminal size={24} color="var(--accent-color)" style={{ margin: 'auto 0 auto 10px' }} />
        <input
          type="text"
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isListening ? "Listening..." : "Enter command or ask a question..."}
          disabled={disabled || isListening}
        />
        <button
          type="button"
          className={`mic-button ${isListening ? 'listening' : ''}`}
          onClick={toggleListening}
          disabled={disabled}
          title={isListening ? "Stop listening" : "Voice command"}
        >
          {isListening ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
        <button type="submit" className="send-button" disabled={!input.trim() || disabled}>
          <Send size={20} />
        </button>
      </form>
      {isListening && (
        <div className="listening-status">
          <div className="pulse-ring"></div>
          <span>Listening for voice command...</span>
        </div>
      )}
    </div>
  );
}
