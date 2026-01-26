"use client";

import React, { useState, useEffect } from "react";
import { GameSession } from "../types";
import { getStorage } from "../storage";
import GeneratingButton from "./generatingButton";

interface SessionManagerProps {
  currentSession: GameSession | null;
  onSessionChange: (session: GameSession) => void;
  onNewSession: (session: GameSession) => void;
}

export default function SessionManager({
  currentSession,
  onSessionChange,
  onNewSession,
}: SessionManagerProps) {
  const [sessions, setSessions] = useState<
    { id: string; name: string; updatedAt: string }[]
  >([]);
  const [newSessionName, setNewSessionName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadSessions();
  }, []);

  async function loadSessions() {
    const storage = getStorage();
    const sessionList = await storage.listSessions();
    setSessions(sessionList);
  }

  async function handleCreateSession() {
    if (!newSessionName.trim()) return;

    setIsCreating(true);
    try {
      const storage = getStorage();
      const session = await storage.createSession(newSessionName.trim());
      await loadSessions();
      setNewSessionName("");
      onNewSession(session);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleLoadSession(sessionId: string) {
    const storage = getStorage();
    const session = await storage.loadSession(sessionId);
    if (session) {
      onSessionChange(session);
    }
  }

  async function handleDeleteSession(sessionId: string) {
    if (!confirm("Delete this session?")) return;

    const storage = getStorage();
    await storage.deleteSession(sessionId);
    await loadSessions();

    if (currentSession?.id === sessionId) {
      onSessionChange(null as unknown as GameSession);
    }
  }

  async function handleExportSession() {
    if (!currentSession) return;

    const storage = getStorage();
    const json = await storage.exportSessionToJson(currentSession.id);
    if (json) {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${currentSession.name}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  async function handleImportSession(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const json = event.target?.result as string;
      const storage = getStorage();
      const session = await storage.importSessionFromJson(json);
      if (session) {
        await loadSessions();
        onSessionChange(session);
      } else {
        alert("Invalid session file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      <h2 className="text-lg font-semibold mb-4">Sessions</h2>

      {/* Current session info */}
      {currentSession && (
        <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/30 rounded">
          <div className="font-medium">{currentSession.name}</div>
          <div className="text-sm text-gray-500">
            Last updated: {new Date(currentSession.updatedAt).toLocaleString()}
          </div>
          <button
            onClick={handleExportSession}
            className="mt-2 text-sm text-blue-600 hover:underline"
          >
            Export JSON
          </button>
        </div>
      )}

      {/* Create new session */}
      <div className="mb-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={newSessionName}
            onChange={(e) => setNewSessionName(e.target.value)}
            placeholder="New session name..."
            className="flex-1 p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
          />
          <GeneratingButton
            onClick={handleCreateSession}
            generating={isCreating}
          >
            Create
          </GeneratingButton>
        </div>
      </div>

      {/* Session list */}
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {sessions.map((session) => (
          <div
            key={session.id}
            className={`p-2 rounded flex items-center justify-between ${
              currentSession?.id === session.id
                ? "bg-blue-100 dark:bg-blue-800"
                : "bg-gray-100 dark:bg-gray-700"
            }`}
          >
            <button
              onClick={() => handleLoadSession(session.id)}
              className="text-left flex-1"
            >
              <div className="font-medium">{session.name}</div>
              <div className="text-xs text-gray-500">
                {new Date(session.updatedAt).toLocaleDateString()}
              </div>
            </button>
            <button
              onClick={() => handleDeleteSession(session.id)}
              className="text-red-500 hover:text-red-700 px-2"
            >
              Delete
            </button>
          </div>
        ))}
      </div>

      {/* Import */}
      <div className="mt-4">
        <label className="text-sm text-gray-600 dark:text-gray-400 cursor-pointer hover:underline">
          Import session from JSON
          <input
            type="file"
            accept=".json"
            onChange={handleImportSession}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}
