import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import AllieImg from "../assets/Allie_Hello.png";
import {
  callAllie,
  entryDates,
  bulletLines,
  newEntry,
  newSection,
  normalize,
} from "../resume";
import "./ResumeForm.css";

const EMPTY_FORM = {
  name: "",
  phone: "",
  email: "",
  location: "",
  jobTitle: "",
  background: "",
  jobPosting: "",
};
const SUGGESTED = ["Summary", "Experience", "Education", "Skills"];

const ALLIE = {
  hello: "Hi, I'm Allie! Tell me about yourself in the About you box, then I can write your whole resume or one section at a time.",
  posting: "Pasting the job posting helps a lot. I'll use its wording, which is what hiring software looks for.",
  drafting: "Give me a few seconds, I'm writing your first draft…",
  drafted: "Here's your first draft! Check every detail, fill in anything in [brackets], and change whatever doesn't sound like you.",
  writing: "Working on it…",
  wrote: "Done! Edit it as much as you like, or ask me to rewrite it.",
  cleared: "Fresh start! Tell me about yourself and we'll build it together.",
};

// Lets a field's height grow with its text.
const autoGrow = (e) => {
  e.target.style.height = "auto";
  e.target.style.height = `${e.target.scrollHeight + 2}px`;
};

const ResumeForm = ({ resumeData, onGenerate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const start = normalize(resumeData);

  const [formData, setFormData] = useState(() => {
    const { sections: _ignored, ...rest } = start || {};
    return { ...EMPTY_FORM, ...rest };
  });
  const [sections, setSections] = useState(() => start?.sections || []);
  const [typing, setTyping] = useState({}); // section id -> text shown so far while Allie "types"
  const [busy, setBusy] = useState({}); // id -> true while waiting for Allie
  const [errors, setErrors] = useState({}); // id -> message
  const [allieSays, setAllieSays] = useState(start?.sections?.length ? ALLIE.wrote : ALLIE.hello);
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [toast, setToast] = useState("");
  const timers = useRef({});

  // Save as you type, so a refresh or a closed tab doesn't lose anything.
  useEffect(() => {
    const t = setTimeout(() => onGenerate({ ...formData, sections }), 400);
    return () => clearTimeout(t);
  }, [formData, sections, onGenerate]);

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
      setAllieSays(ALLIE.cleared);
      setToast("Resume cleared");
      setTimeout(() => setToast(""), 3000);
      // Prevent another reset on back navigation
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, location.pathname, navigate]);

  const setError = (id, message) => setErrors((prev) => ({ ...prev, [id]: message }));
  const setBusyFor = (id, value) => setBusy((prev) => ({ ...prev, [id]: value }));
  const anyBusy = Object.values(busy).some(Boolean);

  const handleFormChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  // ---- Sections ----

  const updateSection = (id, changes) =>
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...changes } : s)));

  const addSection = (title = "") => setSections((prev) => [...prev, newSection(title)]);

  const removeSection = (id) => {
    clearTimeout(timers.current[id]);
    setSections((prev) => prev.filter((s) => s.id !== id));
  };

  const moveSection = (index, step) =>
    setSections((prev) => {
      const target = index + step;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  // ---- Entries (jobs and schools) ----

  const updateEntry = (sectionId, entryId, changes) =>
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId
          ? { ...s, entries: s.entries.map((e) => (e.id === entryId ? { ...e, ...changes } : e)) }
          : s
      )
    );

  const addEntry = (sectionId) =>
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, entries: [...s.entries, newEntry()] } : s))
    );

  const removeEntry = (sectionId, entryId) =>
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId ? { ...s, entries: s.entries.filter((e) => e.id !== entryId) } : s
      )
    );

  // ---- Allie ----

  const needsJob = (id) => {
    if (formData.jobTitle.trim()) return false;
    setError(id, "Enter the job you're applying for first.");
    return true;
  };

  const details = () => ({
    jobTitle: formData.jobTitle,
    background: formData.background,
    jobPosting: formData.jobPosting,
  });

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

  const writeSection = async (section) => {
    setError(section.id, "");
    if (!section.title.trim()) return setError(section.id, "Give this section a title first.");
    if (needsJob(section.id)) return;
    setBusyFor(section.id, true);
    setAllieSays(ALLIE.writing);
    try {
      const { result } = await callAllie("/generate", {
        ...details(),
        section: section.title,
        current: section.content,
      });
      updateSection(section.id, { content: result });
      typeOut(section.id, result);
      setAllieSays(ALLIE.wrote);
    } catch (err) {
      setError(section.id, err.message);
      setAllieSays(ALLIE.hello);
    } finally {
      setBusyFor(section.id, false);
    }
  };

  const writeBullets = async (sectionId, entry) => {
    setError(entry.id, "");
    if (!entry.title.trim() && !entry.org.trim())
      return setError(entry.id, "Fill in the title or the place first.");
    if (needsJob(entry.id)) return;
    setBusyFor(entry.id, true);
    setAllieSays(ALLIE.writing);
    try {
      const { result } = await callAllie("/generate", {
        ...details(),
        mode: "bullets",
        entry: { title: entry.title, org: entry.org, dates: entryDates(entry) },
        current: entry.bullets,
      });
      updateEntry(sectionId, entry.id, { bullets: bulletLines(result).map((b) => `- ${b}`).join("\n") });
      setAllieSays(ALLIE.wrote);
    } catch (err) {
      setError(entry.id, err.message);
      setAllieSays(ALLIE.hello);
    } finally {
      setBusyFor(entry.id, false);
    }
  };

  const hasContent = sections.some(
    (s) => s.content.trim() || s.entries.some((e) => e.title || e.org || e.bullets)
  );

  const draftAll = async () => {
    setConfirmDraft(false);
    setError("draft", "");
    if (needsJob("draft")) return;
    if (formData.background.trim().length < 15)
      return setError("draft", "Tell Allie a little about yourself in the About you box first.");
    setBusyFor("draft", true);
    setAllieSays(ALLIE.drafting);
    try {
      const { resume } = await callAllie("/draft", details());
      const toEntries = (items) =>
        (items || []).map((e) =>
          newEntry({ ...e, bullets: (e.bullets || []).map((b) => `- ${b}`).join("\n") })
        );
      const next = [];
      if (resume.summary) next.push({ ...newSection("Summary"), content: resume.summary });
      if (resume.experience?.length)
        next.push({ ...newSection("Experience"), entries: toEntries(resume.experience) });
      if (resume.education?.length)
        next.push({ ...newSection("Education"), entries: toEntries(resume.education) });
      if (resume.skills) next.push({ ...newSection("Skills"), content: resume.skills });
      setSections(next);
      setAllieSays(ALLIE.drafted);
    } catch (err) {
      setError("draft", err.message);
      setAllieSays(ALLIE.hello);
    } finally {
      setBusyFor("draft", false);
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
      {toast && <div className="toast" role="status">{toast}</div>}

      <div className="resume-form-container">
        <h1>Allie Resume Form</h1>
        <form onSubmit={handleSubmit}>
          <fieldset>
            <legend>Your contact info</legend>
            <input name="name" placeholder="Full name" aria-label="Full name" autoComplete="name" value={formData.name} onChange={handleFormChange} required />
            <div className="two-up">
              <input name="phone" placeholder="Phone" aria-label="Phone" type="tel" autoComplete="tel" value={formData.phone} onChange={handleFormChange} required />
              <input name="email" placeholder="Email" aria-label="Email" type="email" autoComplete="email" value={formData.email} onChange={handleFormChange} required />
            </div>
            <input name="location" placeholder="City, State (optional)" aria-label="City and state" autoComplete="address-level2" value={formData.location} onChange={handleFormChange} />
          </fieldset>

          <fieldset>
            <legend>The job</legend>
            <input name="jobTitle" placeholder="Job you're applying for" aria-label="Job you're applying for" value={formData.jobTitle} onChange={handleFormChange} required />
            <label className="field-label" htmlFor="jobPosting">
              Job posting (optional)
              <span>Paste the job ad and Allie will match its wording, which is what hiring software looks for.</span>
            </label>
            <textarea
              id="jobPosting"
              name="jobPosting"
              rows={3}
              placeholder="Paste the job description here"
              value={formData.jobPosting}
              onChange={handleFormChange}
              onInput={autoGrow}
              onFocus={() => setAllieSays(ALLIE.posting)}
            />
          </fieldset>

          <fieldset>
            <legend>About you</legend>
            <label className="field-label" htmlFor="background">
              <span>Past jobs with rough dates, schools, skills and wins. Rough notes are fine.</span>
            </label>
            <textarea
              id="background"
              name="background"
              rows={5}
              placeholder="e.g. Cashier at Target 2021 to now, lead on weekend shifts, trained 5 new hires. Associate's degree in Business 2020. Good with Excel."
              value={formData.background}
              onChange={handleFormChange}
              onInput={autoGrow}
            />
            {confirmDraft ? (
              <div className="confirm-row" role="alert">
                <span>This replaces the sections you have now. Go ahead?</span>
                <button type="button" onClick={draftAll}>Yes, replace</button>
                <button type="button" className="secondary" onClick={() => setConfirmDraft(false)}>Cancel</button>
              </div>
            ) : (
              <button
                type="button"
                className="draft-btn"
                disabled={anyBusy}
                onClick={() => (hasContent ? setConfirmDraft(true) : draftAll())}
              >
                {busy.draft ? "Allie is writing your resume…" : "✨ Write my whole resume"}
              </button>
            )}
            {errors.draft && <p className="section-error" role="alert">{errors.draft}</p>}
          </fieldset>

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

          {sections.map((section, index) => (
            <div className="customSection" key={section.id}>
              <div className="section-top">
                <input
                  type="text"
                  placeholder="Section title"
                  aria-label="Section title"
                  value={section.title}
                  onChange={(e) => updateSection(section.id, { title: e.target.value })}
                />
                <button type="button" className="icon-btn" aria-label="Move section up" disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button>
                <button type="button" className="icon-btn" aria-label="Move section down" disabled={index === sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button>
                <button type="button" className="icon-btn" aria-label="Remove section" onClick={() => removeSection(section.id)}>✕</button>
              </div>

              {section.type === "entries" ? (
                <>
                  {section.entries.map((entry) => {
                    const school = section.title.trim().toLowerCase() === "education";
                    return (
                      <div className="entry" key={entry.id}>
                        <div className="two-up">
                          <input placeholder={school ? "Degree or program" : "Job title"} aria-label={school ? "Degree or program" : "Job title"} value={entry.title} onChange={(e) => updateEntry(section.id, entry.id, { title: e.target.value })} />
                          <input placeholder={school ? "School" : "Company"} aria-label={school ? "School" : "Company"} value={entry.org} onChange={(e) => updateEntry(section.id, entry.id, { org: e.target.value })} />
                        </div>
                        <div className="three-up">
                          <input placeholder="Start (e.g. 2021)" aria-label="Start date" value={entry.start} onChange={(e) => updateEntry(section.id, entry.id, { start: e.target.value })} />
                          <input placeholder="End (or Present)" aria-label="End date" value={entry.end} onChange={(e) => updateEntry(section.id, entry.id, { end: e.target.value })} />
                          <input placeholder="City, State" aria-label="Location" value={entry.location} onChange={(e) => updateEntry(section.id, entry.id, { location: e.target.value })} />
                        </div>
                        <textarea
                          rows={4}
                          placeholder={school ? "Honors, activities or coursework (optional), one per line" : "What you did, one point per line"}
                          aria-label="Bullet points"
                          value={entry.bullets}
                          onChange={(e) => updateEntry(section.id, entry.id, { bullets: e.target.value })}
                          onInput={autoGrow}
                        />
                        {errors[entry.id] && <p className="section-error" role="alert">{errors[entry.id]}</p>}
                        <div className="section-actions">
                          <button type="button" disabled={!!busy[entry.id]} onClick={() => writeBullets(section.id, entry)}>
                            {busy[entry.id] ? "Allie is writing…" : entry.bullets.trim() ? "Rewrite points with Allie" : "Write points with Allie"}
                          </button>
                          <button type="button" className="secondary" onClick={() => removeEntry(section.id, entry.id)}>
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <button type="button" className="chip add-entry" onClick={() => addEntry(section.id)}>
                    + Add {section.title.trim().toLowerCase() === "education" ? "a school" : "a job"}
                  </button>
                </>
              ) : (
                <>
                  <textarea
                    rows={5}
                    placeholder={`Write your ${section.title || "section"} here, or let Allie write it`}
                    aria-label={`${section.title || "Section"} content`}
                    value={typing[section.id] ?? section.content}
                    readOnly={typing[section.id] !== undefined}
                    onChange={(e) => updateSection(section.id, { content: e.target.value })}
                    onInput={autoGrow}
                  />
                  {errors[section.id] && <p className="section-error" role="alert">{errors[section.id]}</p>}
                  <div className="section-actions">
                    <button type="button" disabled={!!busy[section.id]} onClick={() => writeSection(section)}>
                      {busy[section.id] ? "Allie is writing…" : section.content ? "Rewrite with Allie" : "Write with Allie"}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}

          <button type="submit" className="primary">Preview resume</button>
          <p className="privacy-note">Your info stays on this device. Allie only sends your notes to the AI when you ask her to write.</p>
        </form>
      </div>

      <aside className="editBox" aria-live="polite">
        <div className="allie-talk">
          <img className="imgAllie" src={AllieImg} alt="Allie" />
          <p className="bubble">{allieSays}</p>
        </div>
        {sections.map((section) => (
          <div key={section.id} className="editBoxSection">
            <h3>{section.title}</h3>
            {section.type === "entries" ? (
              section.entries.map((e) => (
                <div key={e.id} className="editBox-entry">
                  <strong>{[e.title, e.org].filter(Boolean).join(", ")}</strong>
                  {entryDates(e) && <span> · {entryDates(e)}</span>}
                  <ul>
                    {bulletLines(e.bullets).map((b, i) => (
                      <li key={`${e.id}-${i}`}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p>{typing[section.id] ?? section.content}</p>
            )}
          </div>
        ))}
      </aside>
    </div>
  );
};

export default ResumeForm;
