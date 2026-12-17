import OBR from "@owlbear-rodeo/sdk";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./style.css";

const root = createRoot(document.getElementById("root")!);

if (!OBR.isAvailable) {
  root.render(<p className="notice">This page only works inside Owlbear Rodeo, as an extension.</p>);
} else {
  OBR.onReady(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
}
