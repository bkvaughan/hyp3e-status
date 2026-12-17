import { useEffect, useState } from "react";
import {
  clearConditions,
  getRole,
  setCondition,
  watchDrawError,
  watchSelection,
  watchTheme,
  watchTokens,
} from "./obr";
import type { Role, TokenView } from "./obr";
import { BADGE_DISC, CONDITIONS, getCondition, sharedState } from "./rules";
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

function TokenRow({ token, canEdit }: { token: TokenView; canEdit: boolean }) {
  return (
    <li className="token">
      <div className="token-head">
        <strong>{token.name}</strong>
        {!token.visible && <span className="tag">hidden</span>}
        {canEdit && (
          <button type="button" className="link" onClick={() => void clearConditions([token.id])}>
            Clear
          </button>
        )}
      </div>
      <ul className="effects">
        {token.conditions.map((id) => {
          const def = getCondition(id);
          if (!def) return null;
          return (
            <li key={id}>
              <Badge def={def} size={18} />
              <span>
                <b>{def.label}.</b> {def.effect}
              </span>
              {canEdit && (
                <button
                  type="button"
                  className="link"
                  aria-label={`Remove ${def.label} from ${token.name}`}
                  onClick={() => void setCondition([token.id], id, false)}
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export function App({ embed }: { embed: boolean }) {
  const [role, setRole] = useState<Role>("PLAYER");
  const [tokens, setTokens] = useState<TokenView[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [drawError, setDrawError] = useState("");

  useEffect(() => {
    void getRole().then(setRole);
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

  const isGm = role === "GM";
  const selected = tokens.filter((t) => selection.includes(t.id));
  // Hiding hidden tokens here is display only; the GM's metadata still reaches every client.
  const affected = tokens.filter((t) => t.conditions.length > 0 && (isGm || t.visible));

  if (embed) {
    return selected.length > 0 ? <Picker targets={selected} /> : <p className="notice">Select a token.</p>;
  }

  return (
    <main>
      {drawError && <p className="error">Badges could not be drawn: {drawError}</p>}

      {isGm && (
        <section>
          <h2>
            {selected.length === 0
              ? "Select tokens to set conditions"
              : selected.length === 1
                ? selected[0].name
                : `${selected.length} tokens selected`}
          </h2>
          {selected.length > 0 && <Picker targets={selected} />}
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>Active conditions</h2>
          {isGm && affected.length > 0 && (
            <button type="button" className="link" onClick={() => void clearConditions(affected.map((t) => t.id))}>
              Clear all
            </button>
          )}
        </div>
        {affected.length === 0 ? (
          <p className="notice">No token has a condition.</p>
        ) : (
          <ul className="tokens">
            {affected.map((t) => (
              <TokenRow key={t.id} token={t} canEdit={isGm} />
            ))}
          </ul>
        )}
        {!isGm && <p className="notice">Only the GM can change conditions.</p>}
      </section>
    </main>
  );
}
