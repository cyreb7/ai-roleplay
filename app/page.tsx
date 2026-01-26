"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  GameSession,
  CharacterFullState,
  ModelConfig,
  ContextSettings,
  DEFAULT_CONTEXT_SETTINGS,
} from "./types";
import { Orchestrator } from "./agents";
import { getStorage } from "./storage";

import StoryChat from "./components/storyChat";
import StoryInitializer from "./components/storyInitializer";
import SessionManager from "./components/sessionManager";
import WorldSettings from "./components/worldSettings";
import CharacterViewer from "./components/characterViewer";
import ModelSettings from "./components/modelSettings";
import PlotHistoryViewer from "./components/plotHistoryViewer";

export default function Home() {
  // Core state
  const [session, setSession] = useState<GameSession | null>(null);
  const [orchestrator] = useState(() => new Orchestrator());

  // UI state
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [currentResponse, setCurrentResponse] = useState("");
  const [showTransitions, setShowTransitions] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "world" | "characters" | "plot" | "models"
  >("world");

  // Auto-save session changes
  useEffect(() => {
    if (session) {
      const storage = getStorage();
      storage.saveSession(session);
    }
  }, [session]);

  // Handle sending a message
  const handleSendMessage = useCallback(
    async (message: string) => {
      if (!session || isGenerating) return;

      setIsGenerating(true);
      setCurrentResponse("");

      try {
        for await (const chunk of orchestrator.processTurn(session, message)) {
          if (chunk.type === "content") {
            setCurrentResponse((prev) => prev + chunk.content);
          } else if (chunk.type === "done" && chunk.session) {
            setSession({ ...chunk.session });
          }
        }
      } catch (error) {
        console.error("Error generating response:", error);
      } finally {
        setIsGenerating(false);
        setCurrentResponse("");
      }
    },
    [session, orchestrator, isGenerating],
  );

  // Handle initializing a new story
  const handleInitializeStory = useCallback(
    async (worldSetup: string) => {
      if (!session || isInitializing) return;

      setIsInitializing(true);
      setCurrentResponse("");

      try {
        for await (const chunk of orchestrator.initializeStory(
          session,
          worldSetup,
        )) {
          if (chunk.type === "content") {
            setCurrentResponse((prev) => prev + chunk.content);
          } else if (chunk.type === "done" && chunk.session) {
            setSession({ ...chunk.session });
          }
        }
      } catch (error) {
        console.error("Error initializing story:", error);
      } finally {
        setIsInitializing(false);
        setCurrentResponse("");
      }
    },
    [session, orchestrator, isInitializing],
  );

  // Handle session changes
  const handleSessionChange = useCallback((newSession: GameSession | null) => {
    setSession(newSession);
  }, []);

  const handleNewSession = useCallback((newSession: GameSession) => {
    setSession(newSession);
  }, []);

  // Handle character updates
  const handleCharacterUpdate = useCallback(
    (character: CharacterFullState) => {
      if (!session) return;
      const updatedSession = { ...session };
      updatedSession.characters[character.id] = character;
      setSession(updatedSession);
    },
    [session],
  );

  const handleCharacterDelete = useCallback(
    (characterId: string) => {
      if (!session) return;
      const updatedSession = { ...session };
      delete updatedSession.characters[characterId];
      delete updatedSession.characterSummaries[characterId];
      updatedSession.worldState.presentCharacterIds =
        updatedSession.worldState.presentCharacterIds.filter(
          (id) => id !== characterId,
        );
      setSession(updatedSession);
    },
    [session],
  );

  const handleCharacterAdd = useCallback(
    (character: CharacterFullState) => {
      if (!session) return;
      orchestrator.addCharacter(session, character);
      setSession({ ...session });
    },
    [session, orchestrator],
  );

  const handleTogglePresence = useCallback(
    (characterId: string, present: boolean) => {
      if (!session) return;
      orchestrator.setCharacterPresent(session, characterId, present);
      setSession({ ...session });
    },
    [session, orchestrator],
  );

  // Handle model config changes
  const handleModelConfigChange = useCallback(
    (config: ModelConfig) => {
      if (!session) return;
      orchestrator.updateModels(config);
      const updatedSession = { ...session, modelConfig: config };
      setSession(updatedSession);
    },
    [session, orchestrator],
  );

  // Handle context settings changes
  const handleContextSettingsChange = useCallback(
    (settings: ContextSettings) => {
      if (!session) return;
      orchestrator.updateContextSettings(session, settings);
      setSession({ ...session, contextSettings: settings });
    },
    [session, orchestrator],
  );

  // Get available models
  const getAvailableModels = useCallback(async () => {
    return orchestrator.getAvailableModels();
  }, [orchestrator]);

  // Determine if story has started
  const storyStarted = session && session.mainHistory.exchanges.length > 0;

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">AI Roleplay</h1>
          {session && (
            <div className="text-sm text-gray-500">{session.name}</div>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Sidebar */}
        <aside className="lg:col-span-1 space-y-4">
          <SessionManager
            currentSession={session}
            onSessionChange={handleSessionChange}
            onNewSession={handleNewSession}
          />

          {session && (
            <>
              {/* Settings tabs */}
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
                <div className="flex border-b dark:border-gray-700">
                  {(
                    [
                      { key: "world", label: "World" },
                      { key: "characters", label: "Chars" },
                      { key: "plot", label: "Plot" },
                      { key: "models", label: "Models" },
                    ] as const
                  ).map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => setActiveTab(key)}
                      className={`flex-1 px-3 py-2 text-sm ${
                        activeTab === key
                          ? "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border-b-2 border-blue-500"
                          : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="p-0">
                  {activeTab === "world" && (
                    <WorldSettings
                      systemPrompt={session.systemPrompt}
                      worldState={session.worldState}
                      onSystemPromptChange={(prompt) =>
                        setSession({ ...session, systemPrompt: prompt })
                      }
                      onWorldStateChange={(state) =>
                        setSession({ ...session, worldState: state })
                      }
                    />
                  )}

                  {activeTab === "characters" && (
                    <CharacterViewer
                      characters={session.characters}
                      presentCharacterIds={
                        session.worldState.presentCharacterIds
                      }
                      onCharacterUpdate={handleCharacterUpdate}
                      onCharacterDelete={handleCharacterDelete}
                      onCharacterAdd={handleCharacterAdd}
                      onTogglePresence={handleTogglePresence}
                    />
                  )}

                  {activeTab === "plot" && (
                    <PlotHistoryViewer
                      plotHistory={session.plotHistory}
                      showTransitions={showTransitions}
                      onToggleTransitions={setShowTransitions}
                    />
                  )}

                  {activeTab === "models" && (
                    <ModelSettings
                      modelConfig={session.modelConfig}
                      contextSettings={
                        session.contextSettings ?? DEFAULT_CONTEXT_SETTINGS
                      }
                      onModelConfigChange={handleModelConfigChange}
                      onContextSettingsChange={handleContextSettingsChange}
                      getAvailableModels={getAvailableModels}
                    />
                  )}
                </div>
              </div>
            </>
          )}
        </aside>

        {/* Main content */}
        <main className="lg:col-span-3">
          {!session ? (
            <div className="flex items-center justify-center h-96 bg-white dark:bg-gray-800 rounded-lg shadow-md">
              <div className="text-center text-gray-500">
                <p className="text-lg mb-2">Welcome to AI Roleplay</p>
                <p>Create or select a session to begin</p>
              </div>
            </div>
          ) : !storyStarted ? (
            <div className="flex items-center justify-center">
              <StoryInitializer
                isInitializing={isInitializing}
                onInitializeStory={handleInitializeStory}
              />
            </div>
          ) : (
            <StoryChat
              history={session.mainHistory.exchanges}
              isGenerating={isGenerating}
              currentResponse={currentResponse}
              showTransitions={showTransitions}
              onSendMessage={handleSendMessage}
              onToggleTransitions={setShowTransitions}
            />
          )}
        </main>
      </div>
    </div>
  );
}
