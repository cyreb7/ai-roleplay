# Commands

- `npm run lint` - Run TypeScript compiler, ESLint, and Prettier formatting

# Architecture

This is a Next.js 15 local-first AI roleplaying system built on Ollama. It addresses the core limitations of LLMs in narrative contexts — loss of long-term continuity, character drift, and flat narrative structure — with an entity-centric architecture: the main conversational thread stays stateless while background agents maintain persistent world state.

## Design Principles

- **Main thread ignorance**: The LLM generating story content knows nothing about the underlying machinery. It receives assembled context and produces output.
- **Entity-centric updates**: State changes are scoped to individual entities. Updates only run for entities that are active or relevant.
- **Continuous play**: No episodes or sessions. The world persists indefinitely.
- **Full automation with transparency**: The system manages all state automatically, but exposes the world as JSON for user inspection and editing.
- **Local-first**: All inference runs through local Ollama models. Each agent can run on its own (smaller) model since there is no per-inference cost.

## Core Components

**AI Layer (`app/ai/`)**

- `types.ts` - `WorldState`, `CharacterState`, `StoryEntry`, `PlotEntry`, agent model/activity types. The entire world is plain JSON.
- `ollama.ts` - Thin Ollama client wrapper: model listing, streaming chat, and JSON-schema-constrained structured outputs.
- `prompts.ts` - Shared formatting of character state, plot history, and recent exchanges for agent prompts.
- `world.ts` - Default world creation, normalization/validation of imported JSON, and localStorage persistence.
- `engine.ts` - `StoryEngine`, the orchestrator. Owns the authoritative `WorldState`, runs the turn loop, triggers background passes, tracks agent activity, and publishes immutable snapshots to the UI.

**Agents (`app/ai/agents/`)** — each is a function that assembles context and calls one Ollama model:

- `mainThread.ts` - Stateless story generator. Per turn it receives the world prompt (rules/tone/genre), full state of all _present_ characters, the complete plot chronicle, and recent exchanges; it streams the next story beat. It is unaware of scene transitions or background processes.
- `director.ts` - Orchestration agent, runs after every turn, returns a structured report: scene change detection (location change, cast change, time skip, dramatic beat), presence management (which known characters are in the scene), new character detection ("the bartender"), and a transition note written into the story on scene changes.
- `characterUpdate.ts` - Per-character update pass for characters that are present or mentioned. Sees only that character's own state plus the recent exchanges and plot chronicle; rewrites emotional state, knowledge, relationships, goal progress, location, and the compact summary. Also provides a summary-only refresh used for all other characters on scene changes.
- `characterGenerator.ts` - Creates a full character state when the director flags a new character introduced by the narrative.
- `chronicler.ts` - Appends a natural-language entry to the plot history covering the exchanges since the last entry. Triggered by scene changes, not every turn.

**Turn flow** (`StoryEngine.submitPlayerInput`):

1. Player input is appended to the story; the main thread streams the next beat.
2. The director runs and its report is applied: presence flags, transition entry on scene change.
3. Background passes are fired without blocking further play: chronicle + summary refreshes on scene change, full update passes for present/mentioned characters (parallel, entity-scoped), and generation of any flagged new characters.

**UI Components (`app/components/`)**

- `story.tsx` / `storyEntry.tsx` - Story feed and input. Transition entries are flagged and can be shown or hidden.
- `characterPanel.tsx` - All characters with presence badges; every state field is user-editable.
- `plotPanel.tsx` - Read-only view of the plot chronicle.
- `worldSettings.tsx` - Edits the main thread system prompt (world rules, tone, genre).
- `agentSettings.tsx` - Per-agent Ollama model selection.
- `statePanel.tsx` - Raw world JSON inspector with edit, export, import, and reset.
- `activityIndicator.tsx` - Live view of which background agents are running.
- `generatingButton.tsx` - Shared button with a generating state.

## State Management

The `StoryEngine` (plain class, outside React) owns the mutable `WorldState` and agent activity. `app/page.tsx` creates it on mount, subscribes via `engine.onChange`, and renders immutable snapshots. The world auto-saves to localStorage on every change and can be exported/imported as a JSON file.

## Dependencies

- **Ollama**: Browser client for local LLM interaction (structured outputs via JSON schema for the director and character passes)
- **Next.js 15**: React framework with App Router
- **Tailwind CSS**: Styling framework
- **UUID**: Entity and entry ID generation
- **TypeScript**: Full type safety throughout the codebase
