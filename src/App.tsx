// The condition picker shown inside the token context menu (GM only).
import { useEffect, useState } from "react";
import { clearConditions, setCondition, watchDrawError, watchSelection, watchTheme, watchTokens } from "./obr";
import type { TokenView } from "./obr";
import { BADGE_DISC, CONDITIONS, sharedState } from "./rules";
import type { ConditionDef } from "./rules";

function Badge({ def, size }: { def: ConditionDef; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={BADGE_DISC} fill={def.color} />
      <path
        d={def.icon}
        fill={def.filled ? "#fff" : "none"}
        stroke="#fff"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Picker({ targets }: { targets: TokenView[] }) {
  const lists = targets.map((t) => t.conditions);
  const ids = targets.map((t) => t.id);
  return (
    <div className="picker">
      {CONDITIONS.map((def) => {
        const state = sharedState(lists, def.id);
        return (
          <button
            key={def.id}
            type="button"
            className={`pick ${state}`}
            title={`${def.label}: ${def.effect} (p.${def.page})`}
            aria-pressed={state === "all" ? true : state === "some" ? "mixed" : false}
            // A condition on only some of the selection is turned on for all of it.
            onClick={() => void setCondition(ids, def.id, state !== "all")}
          >
            <Badge def={def} size={26} />
            <span>{def.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function App() {
  const [tokens, setTokens] = useState<TokenView[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [drawError, setDrawError] = useState("");

  useEffect(() => {
    const offTokens = watchTokens(setTokens);
    const offSelection = watchSelection(setSelection);
    const offTheme = watchTheme((mode) => {
      document.documentElement.dataset.theme = mode.toLowerCase();
    });
    const offError = watchDrawError(setDrawError);
    return () => {
      offTokens();
      offSelection();
      offTheme();
      offError();
    };
  }, []);

  const selected = tokens.filter((t) => selection.includes(t.id));
  if (selected.length === 0) return <p className="notice">Select a token.</p>;
  const anySet = selected.some((t) => t.conditions.length > 0);

  return (
    <main>
      {/* The only place a background-page failure can surface, now that there is no toolbar panel. */}
      {drawError && <p className="error">Badges could not be drawn: {drawError}</p>}
      <Picker targets={selected} />
      <div className="actions">
        <button
          type="button"
          className="link"
          disabled={!anySet}
          onClick={() => void clearConditions(selected.map((t) => t.id))}
        >
          Clear all
        </button>
      </div>
    </main>
  );
}
