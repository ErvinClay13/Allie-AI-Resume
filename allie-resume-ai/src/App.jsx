import React, { useState, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import SplashScreen from "./components/SplashScreen";
import ResumeForm from "./components/ResumeForm";
import ResumePreview from "./components/ResumePreview";
import { wakeServer } from "./resume";

function App() {
  // The last draft comes back automatically; "Clear Resume" on the preview starts over.
  const [resumeData, setResumeData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("resumeData")) || null;
    } catch {
      return null;
    }
  });

  // Render's free plan sleeps when idle; wake it now so Allie answers quickly later.
  useEffect(() => {
    wakeServer();
  }, []);

  useEffect(() => {
    if (resumeData) {
      localStorage.setItem("resumeData", JSON.stringify(resumeData));
    }
  }, [resumeData]);

  const handleClearResume = () => {
    localStorage.removeItem("resumeData");
    setResumeData(null);
  };

  return (
    <Routes>
      <Route path="/" element={<SplashScreen />} />
      <Route path="/form" element={<ResumeForm resumeData={resumeData} onGenerate={setResumeData} />} />
      <Route
        path="/resume-preview"
        element={
          <ResumePreview resumeData={resumeData} onClear={handleClearResume} onLoad={setResumeData} />
        }
      />
    </Routes>
  );
}

export default App;
