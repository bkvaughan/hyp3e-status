// Every Owlbear SDK call lives here, so the rest of the code stays testable.
import OBR, { buildPath, Command, isImage } from "@owlbear-rodeo/sdk";
import type { Item, PathCommand } from "@owlbear-rodeo/sdk";
import {
  BADGE_DISC,
  ICON_BOX,
  METADATA_KEY,
  badgeLayout,
  getCondition,
  parseConditions,
  parsePath,
  scalePath,
  withCondition,
} from "./rules";
import type { PathOp } from "./rules";

const ID = "com.hyp3e-status";
/** Marks the local badge items this extension draws, so it can find them again. */
const BADGE_KEY = `${ID}/badge`;
const DIAG_REQUEST = `${ID}/diag-request`;
const DIAG_RESPONSE = `${ID}/diag-response`;

export type Role = "GM" | "PLAYER";

export interface TokenView {
  id: string;
  name: string;
  visible: boolean;
  conditions: string[];
}

function tokenName(item: Item): string {
  if (isImage(item) && item.text.plainText.trim()) return item.text.plainText.trim();
  return item.name || "Unnamed token";
}

function toView(item: Item): TokenView {
  return {
    id: item.id,
    name: tokenName(item),
    visible: item.visible,
    conditions: parseConditions(item.metadata[METADATA_KEY]),
  };
}

function isToken(item: Item): boolean {
  return item.layer === "CHARACTER" || item.layer === "MOUNT";
}

export function getRole(): Promise<Role> {
  return OBR.player.getRole();
}

/** Calls back with the tokens in the scene now and after every change. Returns an unsubscribe. */
export function watchTokens(callback: (tokens: TokenView[]) => void): () => void {
  const emit = (items: Item[]) => callback(items.filter(isToken).map(toView));
  let offItems = () => {};
  const start = async () => {
    offItems();
    offItems = OBR.scene.items.onChange(emit);
    emit(await OBR.scene.items.getItems());
  };
  const offReady = OBR.scene.onReadyChange((ready) => {
    if (ready) void start();
    else callback([]);
  });
  void OBR.scene.isReady().then((ready) => {
    if (ready) void start();
  });
  return () => {
    offReady();
    offItems();
  };
}

export function watchSelection(callback: (ids: string[]) => void): () => void {
  void OBR.player.getSelection().then((ids) => callback(ids ?? []));
  return OBR.player.onChange((player) => callback(player.selection ?? []));
}

export function watchTheme(callback: (mode: "DARK" | "LIGHT") => void): () => void {
  void OBR.theme.getTheme().then((theme) => callback(theme.mode));
  return OBR.theme.onChange((theme) => callback(theme.mode));
}

/** Turns one condition on or off for several tokens in a single write. */
export async function setCondition(tokenIds: string[], conditionId: string, on: boolean): Promise<void> {
  await OBR.scene.items.updateItems(tokenIds, (items) => {
    for (const item of items) {
      const next = withCondition(parseConditions(item.metadata[METADATA_KEY]), conditionId, on);
      writeConditions(item, next);
    }
  });
}

export async function clearConditions(tokenIds: string[]): Promise<void> {
  await OBR.scene.items.updateItems(tokenIds, (items) => {
    for (const item of items) writeConditions(item, []);
  });
}

function writeConditions(item: Item, conditions: string[]): void {
  // Remove the key when empty so untouched tokens carry no leftover metadata.
  if (conditions.length === 0) delete item.metadata[METADATA_KEY];
  else item.metadata[METADATA_KEY] = { conditions };
}

// ---- Context menu ----------------------------------------------------------

/** Adds the condition picker to the token context menu. GM only: players cannot edit most tokens. */
export async function registerContextMenu(): Promise<void> {
  const base = `${window.location.origin}${import.meta.env.BASE_URL}`;
  await OBR.contextMenu.create({
    id: `${ID}/menu`,
    icons: [
      {
        icon: `${base}icon.svg`,
        label: "Conditions",
        filter: {
          roles: ["GM"],
          every: [
            { key: "layer", value: "CHARACTER", coordinator: "||" },
            { key: "layer", value: "MOUNT" },
          ],
        },
      },
    ],
    embed: { url: `${base}index.html?embed=1`, height: 232 },
  });
}

// ---- Badges on the map -----------------------------------------------------

interface BadgeMark {
  tokenId: string;
  /** Everything the drawing depends on. A changed signature means redraw. */
  signature: string;
}

function readMark(item: Item): BadgeMark | undefined {
  const raw = item.metadata[BADGE_KEY] as Partial<BadgeMark> | undefined;
  if (!raw || typeof raw.tokenId !== "string" || typeof raw.signature !== "string") return undefined;
  return { tokenId: raw.tokenId, signature: raw.signature };
}

function signatureOf(token: Item, conditions: string[]): string {
  return JSON.stringify([conditions, token.scale, token.rotation, token.visible]);
}

function toCommands(ops: PathOp[]): PathCommand[] {
  return ops.map((op): PathCommand => {
    switch (op[0]) {
      case "M":
        return [Command.MOVE, op[1], op[2]];
      case "L":
        return [Command.LINE, op[1], op[2]];
      case "Q":
        return [Command.QUAD, op[1], op[2], op[3], op[4]];
      case "C":
        return [Command.CUBIC, op[1], op[2], op[3], op[4], op[5], op[6]];
      case "Z":
        return [Command.CLOSE];
    }
  });
}

async function buildBadges(token: Item, conditions: string[], signature: string): Promise<Item[]> {
  const bounds = await OBR.scene.items.getItemBounds([token.id]);
  const { size, slots } = badgeLayout({ x: bounds.min.x, y: bounds.min.y, width: bounds.width }, conditions.length);
  const factor = size / ICON_BOX;
  const mark: BadgeMark = { tokenId: token.id, signature };
  // Explicit, increasing z so each glyph sits on its own disc.
  let z = Date.now();

  const part = (position: { x: number; y: number }, d: string) =>
    buildPath()
      .commands(toCommands(scalePath(parsePath(d), factor)))
      .position(position)
      .attachedTo(token.id) // moves and is deleted with the token
      // Badges are redrawn from fresh bounds on scale or rotation, so do not let Owlbear transform them too.
      .disableAttachmentBehavior(["SCALE", "ROTATION", "COPY"])
      .layer("ATTACHMENT")
      .zIndex(z++)
      .disableAutoZIndex(true)
      .locked(true)
      .disableHit(true)
      .visible(token.visible)
      .metadata({ [BADGE_KEY]: mark });

  const items: Item[] = [];
  conditions.forEach((id, i) => {
    const def = getCondition(id);
    if (!def) return;
    items.push(
      part(slots[i], BADGE_DISC)
        .name(`${def.label} badge`)
        .fillColor(def.color)
        .fillOpacity(1)
        .strokeColor("#ffffff")
        .strokeOpacity(0.9)
        .strokeWidth(factor)
        .build(),
      part(slots[i], def.icon)
        .name(def.label)
        .fillColor("#ffffff")
        .fillOpacity(def.filled ? 1 : 0)
        .strokeColor("#ffffff")
        .strokeOpacity(1)
        .strokeWidth(2 * factor)
        .build(),
    );
  });
  return items;
}

/**
 * Makes this client's badges match the conditions stored on the tokens.
 * Badges are local items: each client draws its own from the shared metadata,
 * so nothing extra is saved in the scene and stale drawings cannot pile up.
 */
async function syncBadges(): Promise<void> {
  if (!(await OBR.scene.isReady())) return;
  const role = await OBR.player.getRole();
  const tokens = await OBR.scene.items.getItems((item) => item.metadata[METADATA_KEY] !== undefined);
  const badges = await OBR.scene.local.getItems((item) => item.metadata[BADGE_KEY] !== undefined);

  const wanted = new Map<string, { token: Item; conditions: string[]; signature: string }>();
  for (const token of tokens) {
    const conditions = parseConditions(token.metadata[METADATA_KEY]);
    // Players must not learn anything about tokens the GM has hidden.
    if (conditions.length === 0 || (!token.visible && role !== "GM")) continue;
    wanted.set(token.id, { token, conditions, signature: signatureOf(token, conditions) });
  }

  const upToDate = new Set<string>();
  const stale: string[] = [];
  for (const badge of badges) {
    const mark = readMark(badge);
    if (mark && wanted.get(mark.tokenId)?.signature === mark.signature) upToDate.add(mark.tokenId);
    else stale.push(badge.id);
  }

  if (stale.length > 0) await OBR.scene.local.deleteItems(stale);
  const fresh: Item[] = [];
  for (const [tokenId, { token, conditions, signature }] of wanted) {
    if (!upToDate.has(tokenId)) fresh.push(...(await buildBadges(token, conditions, signature)));
  }
  if (fresh.length > 0) await OBR.scene.local.addItems(fresh);
}

/** Keeps badges in sync for as long as the background page lives. */
export function startBadgeSync(): void {
  let lastError = "";
  let running = false;
  let again = false;

  // One sync at a time: overlapping runs would both add the same badges.
  const run = async () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        await syncBadges();
      } while (again);
      lastError = "";
    } catch (error) {
      lastError = error instanceof Error ? error.message : JSON.stringify(error);
      console.error("[hyp3e-status] badge sync failed", error);
    } finally {
      running = false;
    }
  };

  OBR.scene.items.onChange(() => void run());
  OBR.scene.onReadyChange((ready) => {
    if (ready) void run();
  });
  OBR.player.onChange(() => void run()); // role can change mid-session
  void run();

  // The background page has no window, so let the panel ask what went wrong.
  OBR.broadcast.onMessage(DIAG_REQUEST, () => {
    void OBR.broadcast.sendMessage(DIAG_RESPONSE, lastError, { destination: "LOCAL" });
  });
}

/** Asks this client's background page for its last drawing error ("" when healthy). */
export function watchDrawError(callback: (message: string) => void): () => void {
  const off = OBR.broadcast.onMessage(DIAG_RESPONSE, (event) => {
    callback(typeof event.data === "string" ? event.data : "");
  });
  const ask = () => void OBR.broadcast.sendMessage(DIAG_REQUEST, null, { destination: "LOCAL" });
  ask();
  const timer = window.setInterval(ask, 5000);
  return () => {
    off();
    window.clearInterval(timer);
  };
}
