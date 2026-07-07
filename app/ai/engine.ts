import { v4 as uuidv4 } from "uuid";
import {
  AgentActivity,
  AgentKind,
  AgentModels,
  CharacterState,
  EditableCharacterField,
  StoryEntry,
  WorldState,
  createIdleActivity,
} from "./types";
import { runMainThread } from "./agents/mainThread";
import {
  DirectorReport,
  NewCharacterFlag,
  runDirector,
} from "./agents/director";
import {
  runCharacterSummary,
  runCharacterUpdate,
} from "./agents/characterUpdate";
import { runCharacterGenerator } from "./agents/characterGenerator";
import { runChronicler } from "./agents/chronicler";
import { createBlankCharacter, saveModels, saveWorld } from "./world";

/**
 * Orchestrates the whole system: the player-facing turn loop (main thread,
 * then director) and the background entity passes the director triggers
 * (character updates, new character generation, plot chronicle).
 *
 * The engine owns the authoritative WorldState and mutates it in place;
 * subscribers get an immutable snapshot after every change.
 */
export default class StoryEngine {
  world: WorldState;
  models: AgentModels;
  activity: AgentActivity = createIdleActivity();
  onChange: ((world: WorldState, activity: AgentActivity) => void) | null =
    null;

  private updatingCharacterIds = new Set<string>();
  private generatingCharacterKeys = new Set<string>();

  constructor(world: WorldState, models: AgentModels) {
    this.world = world;
    this.models = models;
  }

  /** Persist and publish a snapshot of the current state. */
  notify(): void {
    saveWorld(this.world);
    this.onChange?.(structuredClone(this.world), {
      ...this.activity,
      characterUpdates: [...this.activity.characterUpdates],
      characterGenerations: [...this.activity.characterGenerations],
    });
  }

  /**
   * Input is blocked while the main thread is writing or the director is
   * deciding what the last beat changed. Entity passes run in the background
   * and don't block play.
   */
  canAcceptInput(): boolean {
    return !this.activity.mainThread && !this.activity.director;
  }

  getPlayerCharacter(): CharacterState | undefined {
    return this.world.characters.find((character) => character.isPlayer);
  }

  /** The full player turn: record input, generate the beat, run the director. */
  async submitPlayerInput(text: string): Promise<void> {
    if (!this.canAcceptInput()) {
      return;
    }

    this.world.turn += 1;
    this.world.story.push({
      id: uuidv4(),
      kind: "player",
      speaker: this.getPlayerCharacter()?.name ?? "Player",
      text,
      turn: this.world.turn,
      generating: false,
    });

    const beat: StoryEntry = {
      id: uuidv4(),
      kind: "story",
      speaker: null,
      text: "",
      turn: this.world.turn,
      generating: true,
    };
    this.world.story.push(beat);
    this.activity.mainThread = true;
    this.notify();

    try {
      beat.text = await runMainThread(
        this.models.mainThread,
        this.world,
        (text) => {
          beat.text = text;
          this.notify();
        },
      );
    } finally {
      beat.generating = false;
      if (!beat.text) {
        this.world.story = this.world.story.filter((entry) => entry !== beat);
      }
      this.activity.mainThread = false;
      this.notify();
    }

    if (beat.text) {
      await this.runDirectorPass();
    }
  }

  /** Run the director between turns and act on its report. */
  private async runDirectorPass(): Promise<void> {
    this.activity.director = true;
    this.notify();

    let report: DirectorReport;
    try {
      report = await runDirector(this.models.director, this.world);
      console.debug("Director report", report);
    } catch (error) {
      console.error("Director pass failed", error);
      return;
    } finally {
      this.activity.director = false;
      this.notify();
    }

    this.applyDirectorReport(report);
  }

  private applyDirectorReport(report: DirectorReport): void {
    const presentIds = this.resolveCharacterNames(report.presentCharacters);
    const mentionedIds = this.resolveCharacterNames(report.mentionedCharacters);

    // Presence management: on a scene change this implicitly clears everyone
    // and re-adds only the new scene's cast, per the director's report.
    for (const character of this.world.characters) {
      character.present = presentIds.has(character.id);
    }

    if (report.sceneChanged) {
      this.world.story.push({
        id: uuidv4(),
        kind: "transition",
        speaker: null,
        text: report.transitionNote || "The scene changes.",
        turn: this.world.turn,
        generating: false,
      });
    }
    this.notify();

    // Entity passes run in the background; play continues without them.
    const updateIds = new Set([...presentIds, ...mentionedIds]);
    if (report.sceneChanged) {
      void this.runChroniclePass();
      for (const character of this.world.characters) {
        if (!updateIds.has(character.id)) {
          void this.runSummaryPass(character.id);
        }
      }
    }

    for (const id of updateIds) {
      void this.runCharacterUpdatePass(id);
    }

    for (const flag of report.newCharacters) {
      void this.runNewCharacterPass(flag);
    }
  }

  /** Match director-reported names to known characters, case-insensitively. */
  private resolveCharacterNames(names: string[]): Set<string> {
    const byName = new Map(
      this.world.characters.map((character) => [
        character.name.trim().toLowerCase(),
        character.id,
      ]),
    );

    const ids = new Set<string>();
    for (const name of names) {
      const id = byName.get(name.trim().toLowerCase());
      if (id) {
        ids.add(id);
      }
    }
    return ids;
  }

  /** Update one character's full state from the recent exchanges. */
  private async runCharacterUpdatePass(characterId: string): Promise<void> {
    const character = this.world.characters.find(
      (candidate) => candidate.id === characterId,
    );
    if (!character || this.updatingCharacterIds.has(characterId)) {
      return;
    }

    this.updatingCharacterIds.add(characterId);
    this.activity.characterUpdates.push(character.name);
    this.notify();

    try {
      const patch = await runCharacterUpdate(
        this.models.characterUpdate,
        this.world,
        character,
      );
      Object.assign(character, patch);
    } catch (error) {
      console.error(`Character update failed for ${character.name}`, error);
    } finally {
      this.updatingCharacterIds.delete(characterId);
      this.activity.characterUpdates = this.activity.characterUpdates.filter(
        (name) => name !== character.name,
      );
      this.notify();
    }
  }

  /** Refresh just the compact summary; used for absent characters on scene changes. */
  private async runSummaryPass(characterId: string): Promise<void> {
    const character = this.world.characters.find(
      (candidate) => candidate.id === characterId,
    );
    if (!character || this.updatingCharacterIds.has(characterId)) {
      return;
    }

    this.updatingCharacterIds.add(characterId);
    this.activity.characterUpdates.push(character.name);
    this.notify();

    try {
      character.summary = await runCharacterSummary(
        this.models.characterUpdate,
        character,
      );
    } catch (error) {
      console.error(`Summary update failed for ${character.name}`, error);
    } finally {
      this.updatingCharacterIds.delete(characterId);
      this.activity.characterUpdates = this.activity.characterUpdates.filter(
        (name) => name !== character.name,
      );
      this.notify();
    }
  }

  /** Generate a full character the narrative introduced. */
  private async runNewCharacterPass(flag: NewCharacterFlag): Promise<void> {
    const key = flag.introducedAs.trim().toLowerCase();
    if (
      !key ||
      this.generatingCharacterKeys.has(key) ||
      this.hasCharacterNamed(key)
    ) {
      return;
    }

    this.generatingCharacterKeys.add(key);
    this.activity.characterGenerations.push(flag.introducedAs);
    this.notify();

    try {
      const generated = await runCharacterGenerator(
        this.models.characterGenerator,
        this.world,
        flag,
      );
      if (!this.hasCharacterNamed(generated.name.toLowerCase())) {
        this.world.characters.push({
          id: uuidv4(),
          isPlayer: false,
          present: true,
          ...generated,
        });
      }
    } catch (error) {
      console.error(
        `Character generation failed for "${flag.introducedAs}"`,
        error,
      );
    } finally {
      this.generatingCharacterKeys.delete(key);
      this.activity.characterGenerations =
        this.activity.characterGenerations.filter(
          (name) => name !== flag.introducedAs,
        );
      this.notify();
    }
  }

  private hasCharacterNamed(lowerCaseName: string): boolean {
    return this.world.characters.some(
      (character) => character.name.trim().toLowerCase() === lowerCaseName,
    );
  }

  /** Append a plot history entry covering the story since the last one. */
  private async runChroniclePass(): Promise<void> {
    if (this.activity.chronicler) {
      return;
    }

    const end = this.world.story.length;
    const entries = this.world.story
      .slice(this.world.lastChronicledIndex, end)
      .filter((entry) => !entry.generating && entry.text);
    if (entries.length === 0) {
      return;
    }

    this.activity.chronicler = true;
    this.notify();

    try {
      const text = await runChronicler(
        this.models.chronicler,
        this.world,
        entries,
      );
      if (text) {
        this.world.plot.push({ id: uuidv4(), turn: this.world.turn, text });
        this.world.lastChronicledIndex = end;
      }
    } catch (error) {
      console.error("Chronicle pass failed", error);
    } finally {
      this.activity.chronicler = false;
      this.notify();
    }
  }

  // --- User edits (transparency: all state is directly editable) ---

  setWorldPrompt(worldPrompt: string): void {
    this.world.worldPrompt = worldPrompt;
    this.notify();
  }

  setCharacterName(characterId: string, name: string): void {
    const character = this.findCharacter(characterId);
    if (character) {
      character.name = name;
      this.notify();
    }
  }

  setCharacterField(
    characterId: string,
    field: EditableCharacterField,
    value: string,
  ): void {
    const character = this.findCharacter(characterId);
    if (character) {
      character[field] = value;
      this.notify();
    }
  }

  setCharacterPresence(characterId: string, present: boolean): void {
    const character = this.findCharacter(characterId);
    if (character) {
      character.present = present;
      this.notify();
    }
  }

  addCharacter(): void {
    this.world.characters.push(createBlankCharacter("New character"));
    this.notify();
  }

  removeCharacter(characterId: string): void {
    const character = this.findCharacter(characterId);
    if (character && !character.isPlayer) {
      this.world.characters = this.world.characters.filter(
        (candidate) => candidate.id !== characterId,
      );
      this.notify();
    }
  }

  /** Replace the whole world, e.g. from the JSON inspector or an import. */
  replaceWorld(world: WorldState): void {
    this.world = world;
    this.notify();
  }

  setAgentModel(agent: AgentKind, model: string): void {
    this.models[agent] = model;
    saveModels(this.models);
    this.notify();
  }

  private findCharacter(characterId: string): CharacterState | undefined {
    return this.world.characters.find(
      (character) => character.id === characterId,
    );
  }
}
