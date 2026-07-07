"use client";

import React from "react";
import { CharacterState, EditableCharacterField } from "../ai/types";

const FIELDS: { key: EditableCharacterField; label: string }[] = [
  { key: "summary", label: "Summary" },
  { key: "traits", label: "Traits" },
  { key: "emotionalState", label: "Emotional State" },
  { key: "goals", label: "Goals" },
  { key: "relationships", label: "Relationships" },
  { key: "knowledge", label: "Knowledge" },
  { key: "location", label: "Location" },
];

interface CharacterPanelProps {
  characters: CharacterState[];
  /** Names of characters with a background update in flight. */
  updatingNames: string[];
  onNameChange: (characterId: string, name: string) => void;
  onFieldChange: (
    characterId: string,
    field: EditableCharacterField,
    value: string,
  ) => void;
  onPresenceChange: (characterId: string, present: boolean) => void;
  onAddCharacter: () => void;
  onRemoveCharacter: (characterId: string) => void;
}

export default function CharacterPanel({
  characters,
  updatingNames,
  onNameChange,
  onFieldChange,
  onPresenceChange,
  onAddCharacter,
  onRemoveCharacter,
}: CharacterPanelProps) {
  return (
    <div className="p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold mb-4">Characters</h2>
      <p className="text-xs opacity-70 mb-4">
        Character state is maintained automatically as the story unfolds. Every
        field is yours to edit if the system gets something wrong.
      </p>

      {characters.map((character) => (
        <details key={character.id} className="mb-3 border rounded-md p-2">
          <summary className="cursor-pointer text-sm font-medium">
            {character.name}
            {character.isPlayer && (
              <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-blue-500 text-white">
                player
              </span>
            )}
            {character.present && (
              <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-green-600 text-white">
                present
              </span>
            )}
            {updatingNames.includes(character.name) && (
              <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-gray-500 text-white animate-pulse">
                updating…
              </span>
            )}
          </summary>

          <div className="mt-2">
            <label className="block text-sm font-medium">
              Name:
              <input
                type="text"
                value={character.name}
                onChange={(e) => onNameChange(character.id, e.target.value)}
                className="mt-1 block w-full p-2 border rounded-md shadow-sm text-sm font-normal"
              />
            </label>
            <label className="flex items-center gap-2 my-2 text-sm">
              <input
                type="checkbox"
                checked={character.present}
                onChange={(e) =>
                  onPresenceChange(character.id, e.target.checked)
                }
              />
              Present in the current scene
            </label>

            {FIELDS.map((field) => (
              <label key={field.key} className="block text-sm font-medium mb-2">
                {field.label}:
                <textarea
                  value={character[field.key]}
                  onChange={(e) =>
                    onFieldChange(character.id, field.key, e.target.value)
                  }
                  className="mt-1 block w-full p-2 border rounded-md shadow-sm text-sm font-normal"
                  rows={2}
                />
              </label>
            ))}

            {!character.isPlayer && (
              <button
                onClick={() => onRemoveCharacter(character.id)}
                className="text-xs text-red-600 hover:underline"
              >
                Remove character
              </button>
            )}
          </div>
        </details>
      ))}

      <button
        onClick={onAddCharacter}
        className="mt-1 px-4 p-2 rounded text-white bg-blue-500 hover:bg-blue-700"
      >
        Add character
      </button>
    </div>
  );
}
