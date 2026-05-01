import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Play } from 'lucide-react';

export function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  
  const handleRunCommand = async (commandText) => {
    try {
      const response = await fetch('http://localhost:3001/api/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ command: commandText }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(`Execution Error:\n${data.output}`);
      } else {
        alert(`Execution Success:\n${data.output || 'No output'}`);
      }
    } catch (err) {
      alert(`Failed to execute. Is the backend server running?\n${err.message}`);
    }
  };
  
  return (
    <div className={`message-wrapper ${isUser ? 'user' : 'ai'}`}>
      <div className="message">
        {isUser ? (
          <p>{message.content}</p>
        ) : (
          <ReactMarkdown
            components={{
              // Fix hydration: use <div> instead of <p> for paragraphs containing code blocks
              p({ children }) {
                return <div className="md-paragraph">{children}</div>;
              },
              pre({ children }) {
                return <>{children}</>;
              },
              code({ node, inline, className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || '');
                const commandText = String(children).replace(/\n$/, '');
                return !inline ? (
                  <div className="code-block-wrapper">
                    <div className="code-block-header">
                      <span>{match?.[1] || 'command'}</span>
                      <button 
                        className="run-command-btn" 
                        onClick={() => handleRunCommand(commandText)}
                        title="Execute this command on your laptop"
                      >
                        <Play size={14} /> Run
                      </button>
                    </div>
                    <pre className="code-block-pre">
                      <code className="code-block-content" {...props}>
                        {children}
                      </code>
                    </pre>
                  </div>
                ) : (
                  <code className={className} {...props}>
                    {children}
                  </code>
                );
              }
            }}
          >
            {message.content}
          </ReactMarkdown>
        )}
      </div>
    </div>
  );
}
