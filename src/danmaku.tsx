import React from "react";
import ReactDOM from "react-dom/client";
import { DanmakuWindow } from "./components/DanmakuWindow";
import "./styles/workspace.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <DanmakuWindow />
  </React.StrictMode>,
);
