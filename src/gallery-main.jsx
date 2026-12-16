import React from "react";
import { createRoot } from "react-dom/client";
import "./styles/style.css";
import { Gallery } from "./components/Gallery.jsx";

createRoot(document.getElementById("root")).render(<Gallery />);
