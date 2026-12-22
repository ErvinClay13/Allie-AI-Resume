import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import AllieImg from "../assets/Allie_Hello.png";
import "./ResumeForm.css";

const API_URL =
  import.meta.env.VITE_API_URL || "https://allie-resume-backend.onrender.com";

const EMPTY_FORM = { name: "", phone: "", email: "", jobTitle: "", background: "" };
const SUGGESTED = ["Summary", "Experience", "Education", "Skills"];

const ResumeForm = ({ resumeData, onGenerate }) => {
  const navigate = useNavigate();
  const location = useLocation();

  // Start from the saved draft, so "Edit" on the preview brings everything back.
  const [formData, setFormData] = useState(() => ({
    ...EMPTY_FORM,
    ...(resumeData || {}),
    sections: undefined,
  }));
  const [sections, setSections] = useState(() =>
    (resumeData?.sections || []).map((s, i) => ({ ...s, id: s.id || `s${Date.now()}-${i}` }))
  );
  const [typing, setTyping] = useState({}); // id -> text shown so far while Allie "types"
  const [busy, setBusy] = useState({}); // id -> true while waiting for Allie
  const [errors, setErrors] = useState({}); // id -> message
  const [toast, setToast] = useState("");
  const timers = useRef({});

  useEffect(() => {
    const all = timers.current;
    return () => Object.values(all).forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (location.state?.reset === true) {
      setFormData(EMPTY_FORM);
      setSections([]);
      setTyping({});
      setErrors({});
      showToast("Form cleared");
      // Prevent another reset on back navigation
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, location.pathname, navigate]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 3000);
  };

  const handleFormChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const updateSection = (id, key, value) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, [key]: value } : s)));
  };

  const addSection = (title = "") => {
    setSections((prev) => [...prev, { id: `s${Date.now()}`, title, content: "" }]);
  };

  const removeSection = (id) => {
    clearTimeout(timers.current[id]);
    setSections((prev) => prev.filter((s) => s.id !== id));
    setTyping((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const moveSection = (index, step) => {
    setSections((prev) => {
      const next = [...prev];
      const target = index + step;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const typeOut = (id, text, i = 0) => {
    if (i <= text.length) {
      setTyping((prev) => ({ ...prev, [id]: text.slice(0, i) }));
      timers.current[id] = setTimeout(() => typeOut(id, text, i + 3), 12);
    } else {
      setTyping((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
  };

  const askAllie = async (section) => {
    setErrors((prev) => ({ ...prev, [section.id]: "" }));
    if (!section.title.trim()) {
      setErrors((prev) => ({ ...prev, [section.id]: "Give this section a title first." }));
      return;
    }
    if (!formData.jobTitle.trim()) {
      setErrors((prev) => ({
        ...prev,
        [section.id]: "Enter the job you're applying for first.",
      }));
      return;
    }

    setBusy((prev) => ({ ...prev, [section.id]: true }));
    try {
      const response = await fetch(`${API_URL}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: section.title,
          jobTitle: formData.jobTitle,
          background: formData.background,
          current: section.content,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.result) {
        throw new Error(data.error || "Allie couldn't write that right now. Please try again.");
      }
      updateSection(section.id, "content", data.result);
      typeOut(section.id, data.result);
    } catch (err) {
      const message =
        err instanceof TypeError
          ? "Allie is waking up. Please try again in a few seconds."
          : err.message;
      setErrors((prev) => ({ ...prev, [section.id]: message }));
    } finally {
      setBusy((prev) => ({ ...prev, [section.id]: false }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onGenerate({ ...formData, sections });
    navigate("/resume-preview");
  };

  const unused = SUGGESTED.filter(
    (t) => !sections.some((s) => s.title.trim().toLowerCase() === t.toLowerCase())
  );

  return (
    <div className="form_editBoxContainer">
      {toast && <div className="toast">{toast}</div>}

      <div className="resume-form-container">
        <h1>Allie Resume Form</h1>
        <form onSubmit={handleSubmit}>
          <input name="name" placeholder="Full name" aria-label="Full name" value={formData.name} onChange={handleFormChange} required />
          <input name="phone" placeholder="Phone" aria-label="Phone" type="tel" value={formData.phone} onChange={handleFormChange} required />
          <input name="email" placeholder="Email" aria-label="Email" type="email" value={formData.email} onChange={handleFormChange} required />
          <input name="jobTitle" placeholder="Job you're applying for" aria-label="Job you're applying for" value={formData.jobTitle} onChange={handleFormChange} required />

          <label className="field-label" htmlFor="background">
            About you
            <span>Past jobs, schools, skills and wins. Rough notes are fine: Allie uses them to write each section.</span>
          </label>
          <textarea
            id="background"
            name="background"
            rows={5}
            placeholder="e.g. 3 years as a cashier at Target, led weekend shifts, Associate's degree in Business, good with Excel"
            value={formData.background}
            onChange={handleFormChange}
          />

          <div className="section-adders">
            {unused.map((title) => (
              <button type="button" key={title} className="chip" onClick={() => addSection(title)}>
                + {title}
              </button>
            ))}
            <button type="button" className="chip" onClick={() => addSection()}>
              + Custom section
            </button>
          </div>

          {sections.map((section, index) => {
            const isBusy = !!busy[section.id];
            const shown = typing[section.id] ?? section.content;
            return (
              <div className="customSection" key={section.id}>
                <div className="section-top">
                  <input
                    type="text"
                    placeholder="Section title"
                    aria-label="Section title"
                    value={section.title}
                    onChange={(e) => updateSection(section.id, "title", e.target.value)}
                  />
                  <button type="button" className="icon-btn" aria-label="Move up" disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button>
                  <button type="button" className="icon-btn" aria-label="Move down" disabled={index === sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button>
                </div>
                <textarea
                  rows={6}
                  placeholder={`Write your ${section.title || "section"} here, or let Allie write it`}
                  aria-label={`${section.title || "Section"} content`}
                  value={shown}
                  readOnly={typing[section.id] !== undefined}
                  onChange={(e) => updateSection(section.id, "content", e.target.value)}
                />
                {errors[section.id] && (
                  <p className="section-error" role="alert">{errors[section.id]}</p>
                )}
                <div className="section-actions">
                  <button type="button" disabled={isBusy} onClick={() => askAllie(section)}>
                    {isBusy ? "Allie is writing…" : section.content ? "Rewrite with Allie" : "Write with Allie"}
                  </button>
                  <button type="button" className="secondary" onClick={() => removeSection(section.id)}>
                    Remove
                  </button>
                </div>
              </div>
            );
          })}

          <button type="submit" className="primary">Preview resume</button>
        </form>
      </div>

      <div className="editBox">
        <img className="imgAllie" src={AllieImg} alt="Allie" />
        {sections.length === 0 && (
          <p className="editBox-empty">Add a section, then ask Allie to write it from your notes.</p>
        )}
        {sections.map((section) => (
          <div key={section.id} className="editBoxSection">
            <h3>{section.title}</h3>
            <p>{typing[section.id] ?? section.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ResumeForm;
