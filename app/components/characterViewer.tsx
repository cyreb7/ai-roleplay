"use client";

import React, { useState } from "react";
import {
  CharacterFullState,
  CharacterRelationship,
  createEmptyCharacterFullState,
} from "../types";

interface CharacterViewerProps {
  characters: Record<string, CharacterFullState>;
  presentCharacterIds: string[];
  onCharacterUpdate: (character: CharacterFullState) => void;
  onCharacterDelete: (characterId: string) => void;
  onCharacterAdd: (character: CharacterFullState) => void;
  onTogglePresence: (characterId: string, present: boolean) => void;
}

export default function CharacterViewer({
  characters,
  presentCharacterIds,
  onCharacterUpdate,
  onCharacterDelete,
  onCharacterAdd,
  onTogglePresence,
}: CharacterViewerProps) {
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(
    null,
  );
  const [isAddingCharacter, setIsAddingCharacter] = useState(false);
  const [newCharacterName, setNewCharacterName] = useState("");

  const characterList = Object.values(characters);
  const selectedCharacter = selectedCharacterId
    ? characters[selectedCharacterId]
    : null;

  function handleAddCharacter() {
    if (!newCharacterName.trim()) return;

    const id = crypto.randomUUID();
    const character = createEmptyCharacterFullState(
      id,
      newCharacterName.trim(),
    );
    onCharacterAdd(character);
    setNewCharacterName("");
    setIsAddingCharacter(false);
    setSelectedCharacterId(id);
  }

  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      <h2 className="text-lg font-semibold mb-4">Characters</h2>

      {/* Character list */}
      <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
        {characterList.length === 0 ? (
          <div className="text-gray-500 text-sm italic">
            No characters yet. They will be created as they appear in the story.
          </div>
        ) : (
          characterList.map((char) => (
            <div
              key={char.id}
              className={`p-2 rounded flex items-center gap-2 cursor-pointer ${
                selectedCharacterId === char.id
                  ? "bg-blue-100 dark:bg-blue-800"
                  : "bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600"
              }`}
              onClick={() => setSelectedCharacterId(char.id)}
            >
              <input
                type="checkbox"
                checked={presentCharacterIds.includes(char.id)}
                onChange={(e) => {
                  e.stopPropagation();
                  onTogglePresence(char.id, e.target.checked);
                }}
                title="Present in scene"
              />
              <span className="flex-1">{char.name}</span>
              {char.present && (
                <span className="text-xs text-green-600 dark:text-green-400">
                  In scene
                </span>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add character */}
      {isAddingCharacter ? (
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={newCharacterName}
            onChange={(e) => setNewCharacterName(e.target.value)}
            placeholder="Character name..."
            className="flex-1 p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            autoFocus
          />
          <button
            onClick={handleAddCharacter}
            className="px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Add
          </button>
          <button
            onClick={() => setIsAddingCharacter(false)}
            className="px-3 py-2 bg-gray-300 rounded hover:bg-gray-400"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setIsAddingCharacter(true)}
          className="w-full p-2 border-2 border-dashed rounded text-gray-500 hover:border-blue-500 hover:text-blue-500"
        >
          + Add Character
        </button>
      )}

      {/* Character editor */}
      {selectedCharacter && (
        <CharacterEditor
          character={selectedCharacter}
          onUpdate={onCharacterUpdate}
          onDelete={() => {
            onCharacterDelete(selectedCharacter.id);
            setSelectedCharacterId(null);
          }}
          onClose={() => setSelectedCharacterId(null)}
        />
      )}
    </div>
  );
}

interface CharacterEditorProps {
  character: CharacterFullState;
  onUpdate: (character: CharacterFullState) => void;
  onDelete: () => void;
  onClose: () => void;
}

function CharacterEditor({
  character,
  onUpdate,
  onDelete,
  onClose,
}: CharacterEditorProps) {
  const [editedCharacter, setEditedCharacter] = useState(character);

  function handleSave() {
    onUpdate(editedCharacter);
    onClose();
  }

  function updateField<K extends keyof CharacterFullState>(
    field: K,
    value: CharacterFullState[K],
  ) {
    setEditedCharacter({ ...editedCharacter, [field]: value });
  }

  function updateArrayField(field: keyof CharacterFullState, value: string) {
    const array = value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    updateField(field, array as never);
  }

  return (
    <div className="mt-4 p-4 border rounded dark:border-gray-600">
      <div className="flex justify-between items-center mb-4">
        <h3 className="font-semibold">{character.name}</h3>
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
          Close
        </button>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium mb-1">Name</label>
          <input
            type="text"
            value={editedCharacter.name}
            onChange={(e) => updateField("name", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
          />
        </div>

        {/* Location */}
        <div>
          <label className="block text-sm font-medium mb-1">Location</label>
          <input
            type="text"
            value={editedCharacter.location}
            onChange={(e) => updateField("location", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
          />
        </div>

        {/* Emotional State */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Emotional State
          </label>
          <input
            type="text"
            value={editedCharacter.emotionalState}
            onChange={(e) => updateField("emotionalState", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
          />
        </div>

        {/* Traits */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Traits (one per line)
          </label>
          <textarea
            value={editedCharacter.traits.join("\n")}
            onChange={(e) => updateArrayField("traits", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={3}
          />
        </div>

        {/* Public Goals */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Public Goals (one per line)
          </label>
          <textarea
            value={editedCharacter.publicGoals.join("\n")}
            onChange={(e) => updateArrayField("publicGoals", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={2}
          />
        </div>

        {/* Secret Goals */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Secret Goals (one per line)
          </label>
          <textarea
            value={editedCharacter.secretGoals.join("\n")}
            onChange={(e) => updateArrayField("secretGoals", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={2}
          />
        </div>

        {/* Backstory */}
        <div>
          <label className="block text-sm font-medium mb-1">Backstory</label>
          <textarea
            value={editedCharacter.backstory}
            onChange={(e) => updateField("backstory", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={3}
          />
        </div>

        {/* Knowledge */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Knowledge (one per line)
          </label>
          <textarea
            value={editedCharacter.knowledge.join("\n")}
            onChange={(e) => updateArrayField("knowledge", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={2}
          />
        </div>

        {/* Inventory */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Inventory (one per line)
          </label>
          <textarea
            value={editedCharacter.inventory.join("\n")}
            onChange={(e) => updateArrayField("inventory", e.target.value)}
            className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
            rows={2}
          />
        </div>

        {/* Relationships */}
        <div>
          <label className="block text-sm font-medium mb-1">
            Relationships
          </label>
          <RelationshipEditor
            relationships={editedCharacter.relationships}
            onChange={(relationships) =>
              setEditedCharacter({ ...editedCharacter, relationships })
            }
          />
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 flex gap-2">
        <button
          onClick={handleSave}
          className="flex-1 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Save
        </button>
        <button
          onClick={onDelete}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

interface RelationshipEditorProps {
  relationships: Record<string, CharacterRelationship>;
  onChange: (relationships: Record<string, CharacterRelationship>) => void;
}

function RelationshipEditor({
  relationships,
  onChange,
}: RelationshipEditorProps) {
  const [newTargetName, setNewTargetName] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const relationshipEntries = Object.entries(relationships);

  function handleAddRelationship() {
    if (!newTargetName.trim()) return;

    const newRelationships = {
      ...relationships,
      [newTargetName.trim()]: { stance: "neutral", notes: "" },
    };
    onChange(newRelationships);
    setNewTargetName("");
    setIsAdding(false);
  }

  function handleUpdateRelationship(
    targetName: string,
    updates: Partial<CharacterRelationship>,
  ) {
    const newRelationships = {
      ...relationships,
      [targetName]: { ...relationships[targetName], ...updates },
    };
    onChange(newRelationships);
  }

  function handleDeleteRelationship(targetName: string) {
    const newRelationships = { ...relationships };
    delete newRelationships[targetName];
    onChange(newRelationships);
  }

  return (
    <div className="space-y-2">
      {relationshipEntries.length === 0 && !isAdding && (
        <div className="text-gray-500 text-sm italic">No relationships</div>
      )}

      {relationshipEntries.map(([targetName, rel]) => (
        <div
          key={targetName}
          className="p-2 bg-gray-50 dark:bg-gray-700 rounded space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-medium text-sm">{targetName}</span>
            <button
              onClick={() => handleDeleteRelationship(targetName)}
              className="text-red-500 hover:text-red-700 text-xs"
            >
              Remove
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Stance</label>
              <input
                type="text"
                value={rel.stance}
                onChange={(e) =>
                  handleUpdateRelationship(targetName, {
                    stance: e.target.value,
                  })
                }
                placeholder="e.g., friendly, hostile..."
                className="w-full p-1 text-sm border rounded dark:bg-gray-600 dark:border-gray-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Notes</label>
              <input
                type="text"
                value={rel.notes}
                onChange={(e) =>
                  handleUpdateRelationship(targetName, {
                    notes: e.target.value,
                  })
                }
                placeholder="Additional notes..."
                className="w-full p-1 text-sm border rounded dark:bg-gray-600 dark:border-gray-500"
              />
            </div>
          </div>
        </div>
      ))}

      {isAdding ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={newTargetName}
            onChange={(e) => setNewTargetName(e.target.value)}
            placeholder="Character name..."
            className="flex-1 p-1 text-sm border rounded dark:bg-gray-700 dark:border-gray-600"
            autoFocus
          />
          <button
            onClick={handleAddRelationship}
            className="px-2 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Add
          </button>
          <button
            onClick={() => setIsAdding(false)}
            className="px-2 py-1 text-sm bg-gray-300 rounded hover:bg-gray-400"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setIsAdding(true)}
          className="w-full p-1 text-sm border border-dashed rounded text-gray-500 hover:border-blue-500 hover:text-blue-500"
        >
          + Add Relationship
        </button>
      )}
    </div>
  );
}
