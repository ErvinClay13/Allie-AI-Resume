import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  buildDocx,
  buildPdf,
  bulletLines,
  contactLine,
  entryDates,
  normalize,
  printableSections,
} from "../resume";
import "./ResumePreview.css";

const MAX_SAVES = 3;
const readSaves = () => {
  try {
    return JSON.parse(localStorage.getItem("savedResumes")) || [];
  } catch {
    return [];
  }
};

const ResumePreview = ({ resumeData, onClear, onLoad }) => {
  const navigate = useNavigate();
  const [toastMessage, setToastMessage] = useState("");
  const [savedResumes, setSavedResumes] = useState(readSaves);
  const [saveName, setSaveName] = useState(null); // null = save box closed
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [working, setWorking] = useState("");

  useEffect(() => {
    if (!toastMessage) return undefined;
    const t = setTimeout(() => setToastMessage(""), 3000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const data = normalize(resumeData);
  if (!data)
    return (
      <div className="resume-preview-empty">
        <p>No resume yet.</p>
        <button onClick={() => navigate("/form")}>Start building</button>
      </div>
    );

  const sections = printableSections(data);

  const runExport = async (kind) => {
    setWorking(kind);
    try {
      if (kind === "pdf") await buildPdf(data);
      else await buildDocx(data);
    } catch (err) {
      console.error(err);
      setToastMessage("That download didn't work. Try Print, then Save as PDF.");
    } finally {
      setWorking("");
    }
  };

  const persistSaves = (all) => {
    localStorage.setItem("savedResumes", JSON.stringify(all));
    setSavedResumes(all);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const title = (saveName || "").trim();
    if (!title) return;
    const all = readSaves();
    const existing = all.findIndex((r) => r.title === title);
    const entry = { title, data };
    if (existing !== -1) {
      all[existing] = entry;
      setToastMessage(`Updated "${title}"`);
    } else {
      if (all.length >= MAX_SAVES) all.shift();
      all.push(entry);
      setToastMessage(`Saved "${title}"`);
    }
    persistSaves(all);
    setSaveName(null);
  };

  const handleLoad = (version) => {
    onLoad(version.data);
    setToastMessage(`Opened "${version.title}"`);
    window.scrollTo({ top: 0 });
  };

  const handleDelete = (title) => {
    persistSaves(savedResumes.filter((r) => r.title !== title));
    setToastMessage(`Deleted "${title}"`);
  };

  const handleClear = () => {
    onClear?.();
    navigate("/form", { state: { reset: true } });
  };

  const contact = contactLine(data);

  return (
    <div className="resume-preview-wrapper">
      {toastMessage && <div className="toast" role="status">{toastMessage}</div>}

      <div className="resume-controls">
        <button onClick={() => navigate("/form")}>Edit</button>
        <button onClick={() => runExport("pdf")} disabled={!!working}>
          {working === "pdf" ? "Making PDF…" : "Download PDF"}
        </button>
        <button onClick={() => runExport("docx")} disabled={!!working}>
          {working === "docx" ? "Making Word file…" : "Download Word"}
        </button>
        <button onClick={() => window.print()}>Print</button>
        <button onClick={() => setSaveName(saveName === null ? data.jobTitle || "" : null)}>Save version</button>
        <button className="danger" onClick={() => setConfirmClear(true)}>Start over</button>
      </div>

      {saveName !== null && (
        <form className="inline-box" onSubmit={handleSave}>
          <label htmlFor="saveName">Name this version</label>
          <input
            id="saveName"
            autoFocus
            value={saveName}
            maxLength={60}
            placeholder="e.g. Store supervisor at Target"
            onChange={(e) => setSaveName(e.target.value)}
          />
          <button type="submit" disabled={!saveName.trim()}>Save</button>
          <button type="button" className="secondary" onClick={() => setSaveName(null)}>Cancel</button>
          <p className="hint">
            You can keep {MAX_SAVES} versions on this device.
            {savedResumes.length >= MAX_SAVES && !savedResumes.some((r) => r.title === saveName.trim())
              ? ` Saving a new one replaces "${savedResumes[0].title}".`
              : ""}
          </p>
        </form>
      )}

      {confirmClear && (
        <div className="inline-box warn" role="alert">
          <span>Clear this resume and start over? Saved versions are kept.</span>
          <button onClick={handleClear}>Yes, start over</button>
          <button className="secondary" onClick={() => setConfirmClear(false)}>Cancel</button>
        </div>
      )}

      <p className="privacy-note">Your resume stays on this device. Nothing is saved on a server.</p>

      <article className="paper" aria-label="Resume preview">
        <header className="paper-head">
          <h1>{data.name}</h1>
          {data.jobTitle && <p className="paper-role">{data.jobTitle}</p>}
          {contact && <p className="paper-contact">{contact}</p>}
        </header>

        {sections.length === 0 && (
          <p className="paper-empty">Nothing here yet. Press Edit to add sections.</p>
        )}

        {sections.map((section) => (
          <section key={section.id} className="paper-section">
            <h2>{section.title || "Untitled"}</h2>
            {section.type === "entries" ? (
              section.entries.map((e) => (
                <div key={e.id} className="paper-entry">
                  <div className="paper-entry-head">
                    <strong>{[e.title, e.org].filter(Boolean).join(", ")}</strong>
                    {entryDates(e) && <span>{entryDates(e)}</span>}
                  </div>
                  {e.location && <p className="paper-loc">{e.location}</p>}
                  {bulletLines(e.bullets).length > 0 && (
                    <ul>
                      {bulletLines(e.bullets).map((b, i) => (
                        <li key={`${e.id}-${i}`}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            ) : (
              <p className="paper-text">{section.content}</p>
            )}
          </section>
        ))}
      </article>

      {savedResumes.length > 0 && (
        <div className="saved-resumes">
          <h4>Saved versions</h4>
          <div className="dashboard-grid">
            {savedResumes.map((r) => (
              <div key={r.title} className="dashboard-card">
                <h5>{r.title}</h5>
                <p>
                  <strong>{r.data.name}</strong>
                  {r.data.jobTitle ? ` – ${r.data.jobTitle}` : ""}
                </p>
                <button onClick={() => handleLoad(r)}>Open</button>
                <button className="secondary" onClick={() => handleDelete(r.title)}>Delete</button>
              </div>
            ))}
          </div>
          {confirmDeleteAll ? (
            <div className="inline-box warn">
              <span>Delete all saved versions?</span>
              <button onClick={() => { persistSaves([]); setConfirmDeleteAll(false); setToastMessage("All saved versions deleted"); }}>Yes, delete all</button>
              <button className="secondary" onClick={() => setConfirmDeleteAll(false)}>Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmDeleteAll(true)} className="delete-all">Delete all</button>
          )}
        </div>
      )}
    </div>
  );
};

export default ResumePreview;
