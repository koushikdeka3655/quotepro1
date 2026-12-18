import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<App />} />
        <Route path="/create" element={<App />} />
        <Route path="/quotations" element={<App />} />
        <Route path="/preview" element={<App />} />
        <Route path="/customers" element={<App />} />
        <Route path="/settings" element={<App />} />
        <Route path="/firebase-rules" element={<App />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
