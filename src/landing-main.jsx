import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/style.css";
import { Landing } from "./components/Landing.jsx";

// لينك ترابيزة (?table=N) لازم يوصل للمنيو نفسه، مش لصفحة البداية.
const tableLink = (() => {
  const q = new URLSearchParams(location.search);
  if (!q.get("table")) return false;
  location.replace("./menu.html?" + q.toString());
  return true;
})();

if (!tableLink) createRoot(document.getElementById("root")).render(<Landing />);
