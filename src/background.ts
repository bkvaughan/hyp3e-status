// Runs invisibly on every connected client for as long as the room is open.
import OBR from "@owlbear-rodeo/sdk";
import { registerContextMenu, startBadgeSync } from "./obr";

OBR.onReady(() => {
  void registerContextMenu();
  startBadgeSync();
});
