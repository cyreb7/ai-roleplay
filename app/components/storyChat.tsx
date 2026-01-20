"use client";

import React, { useState, useRef, useEffect } from "react";
import { HistoryExchange } from "../types";
import GeneratingButton from "./generatingButton";

interface StoryChatProps {
  history: HistoryExchange[];
  isGenerating: boolean;
  currentResponse: string;
  showTransitions: boolean;
  onSendMessage: (message: string) => void;
  onToggleTransitions: (show: boolean) => void;
}

export default function StoryChat({
  history,
  isGenerating,
  currentResponse,
  showTransitions,
  onSendMessage,
  onToggleTransitions,
}: StoryChatProps) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new content arrives
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, currentResponse]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };

  const handleSendMessage = () => {
    const trimmedInput = input.trim();
    if (trimmedInput && !isGenerating) {
      onSendMessage(trimmedInput);
      setInput("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Filter transitions if hidden
  const visibleHistory = showTransitions
    ? history
    : history.filter((e) => e.role !== "transition");

  return (
    <div className="w-full max-w-3xl flex flex-col h-full">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50 dark:bg-gray-900 rounded-t-lg">
        {visibleHistory.map((exchange, index) => (
          <ExchangeMessage key={index} exchange={exchange} />
        ))}

        {/* Current generating response */}
        {isGenerating && currentResponse && (
          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/30">
            <div className="text-sm text-blue-600 dark:text-blue-400 mb-1">
              Story
            </div>
            <div className="whitespace-pre-wrap">{currentResponse}</div>
            <span className="animate-pulse">...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Controls */}
      <div className="border-t dark:border-gray-700 p-4 bg-white dark:bg-gray-800 rounded-b-lg">
        {/* Transition toggle */}
        <div className="mb-3 flex items-center gap-2">
          <input
            type="checkbox"
            id="showTransitions"
            checked={showTransitions}
            onChange={(e) => onToggleTransitions(e.target.checked)}
            className="rounded"
          />
          <label
            htmlFor="showTransitions"
            className="text-sm text-gray-600 dark:text-gray-400"
          >
            Show scene transitions
          </label>
        </div>

        {/* Input area */}
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyPress}
            className="flex-1 p-3 border rounded-lg resize-none dark:bg-gray-700 dark:border-gray-600"
            placeholder="What do you do?"
            disabled={isGenerating}
            rows={3}
          />
          <GeneratingButton
            onClick={handleSendMessage}
            generating={isGenerating}
          >
            Send
          </GeneratingButton>
        </div>
      </div>
    </div>
  );
}

interface ExchangeMessageProps {
  exchange: HistoryExchange;
}

function ExchangeMessage({ exchange }: ExchangeMessageProps) {
  if (exchange.role === "transition") {
    return (
      <div className="text-center py-2">
        <div className="inline-block px-4 py-2 bg-gray-200 dark:bg-gray-700 rounded-full text-sm text-gray-600 dark:text-gray-400 italic">
          {exchange.content}
        </div>
      </div>
    );
  }

  const isUser = exchange.role === "user";

  return (
    <div
      className={`p-3 rounded-lg ${isUser ? "bg-green-50 dark:bg-green-900/30 ml-8" : "bg-blue-50 dark:bg-blue-900/30 mr-8"}`}
    >
      <div
        className={`text-sm mb-1 ${isUser ? "text-green-600 dark:text-green-400" : "text-blue-600 dark:text-blue-400"}`}
      >
        {isUser ? "You" : "Story"}
      </div>
      <div className="whitespace-pre-wrap">{exchange.content}</div>
    </div>
  );
}
