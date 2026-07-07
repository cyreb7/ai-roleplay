"use client";

import React, { useEffect, useRef, useState } from "react";
import StoryEngine from "./ai/engine";
import {
  AgentActivity,
  AgentKind,
  AgentModels,
  WorldState,
  createIdleActivity,
} from "./ai/types";
import {
  createDefaultModels,
  createDefaultWorld,
  loadModels,
  loadWorld,
} from "./ai/world";
import Story from "./components/story";
import CharacterPanel from "./components/characterPanel";
import PlotPanel from "./components/plotPanel";
import WorldSettings from "./components/worldSettings";
import AgentSettings from "./components/agentSettings";
import StatePanel from "./components/statePanel";
import ActivityIndicator from "./components/activityIndicator";
import narratorInstructions from "./prompts/narrator-instructions.md";

export default function Home() {
  const engineRef = useRef<StoryEngine | null>(null);
  const [world, setWorld] = useState<WorldState | null>(null);
  const [models, setModels] = useState<AgentModels>(createDefaultModels());
  const [activity, setActivity] = useState<AgentActivity>(createIdleActivity());

  // The engine owns the authoritative state and lives outside React; it is
  // created on the client so persisted state can load from localStorage.
  useEffect(() => {
    const engine = new StoryEngine(
      loadWorld() ?? createDefaultWorld(narratorInstructions),
      loadModels(),
    );
    engine.onChange = (world, activity) => {
      setWorld(world);
      setActivity(activity);
      setModels({ ...engine.models });
    };
    engineRef.current = engine;
    engine.notify();
  }, []);

  const engine = engineRef.current;
  if (!world || !engine) {
    return (
      <div className="grid items-center justify-items-center min-h-screen p-8">
        Loading…
      </div>
    );
  }

  async function sendMessage(message: string) {
    try {
      await engine!.submitPlayerInput(message);
    } catch (error) {
      console.error("Turn failed", error);
    }
  }

  return (
    <div className="min-h-screen p-4 sm:p-8 font-[family-name:var(--font-geist-sans)]">
      <header className="flex flex-col items-center gap-2 mb-8">
        <h1 className="text-2xl font-semibold">AI Roleplay</h1>
        <ActivityIndicator activity={activity} />
      </header>

      <div className="flex flex-col lg:flex-row gap-8 items-start justify-center">
        <aside className="w-full lg:w-80 flex flex-col gap-6 order-2 lg:order-1">
          <CharacterPanel
            characters={world.characters}
            updatingNames={activity.characterUpdates}
            onNameChange={(id, name) => engine.setCharacterName(id, name)}
            onFieldChange={(id, field, value) =>
              engine.setCharacterField(id, field, value)
            }
            onPresenceChange={(id, present) =>
              engine.setCharacterPresence(id, present)
            }
            onAddCharacter={() => engine.addCharacter()}
            onRemoveCharacter={(id) => engine.removeCharacter(id)}
          />
          <PlotPanel plot={world.plot} chronicling={activity.chronicler} />
        </aside>

        <main className="w-full max-w-2xl order-1 lg:order-2">
          <Story
            story={world.story}
            generating={activity.mainThread || activity.director}
            sendMessage={sendMessage}
          />
        </main>

        <aside className="w-full lg:w-80 flex flex-col gap-6 order-3">
          <WorldSettings
            worldPrompt={world.worldPrompt}
            onWorldPromptChange={(worldPrompt) =>
              engine.setWorldPrompt(worldPrompt)
            }
          />
          <AgentSettings
            models={models}
            onModelChange={(agent: AgentKind, model: string) =>
              engine.setAgentModel(agent, model)
            }
          />
          <StatePanel
            world={world}
            onReplaceWorld={(world) => engine.replaceWorld(world)}
            onResetWorld={() =>
              engine.replaceWorld(createDefaultWorld(narratorInstructions))
            }
          />
        </aside>
      </div>
    </div>
  );
}
