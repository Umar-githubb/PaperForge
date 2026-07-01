import { FormEvent, useEffect, useRef, useState } from "react";

type Status = "queued" | "generating" | "verifying" | "ready" | "failed";
interface Job { jobId: string; status: Status; error: string | null; previewImageUrls: string[]; downloadUrl: string | null }
const statusCopy: Record<Status, string> = {
  queued: "Queued — warming up the forge",
  generating: "Claude is shaping your paper",
  verifying: "Checking every page",
  ready: "Your paper is ready",
  failed: "The forge hit a snag",
};

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [rawQuestions, setRawQuestions] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!job || ["ready", "failed"].includes(job.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/papers/${job.jobId}`);
        if (!response.ok) throw new Error("Could not refresh job status.");
        setJob(await response.json());
      } catch (error) { setFormError(error instanceof Error ? error.message : "Could not refresh status."); }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [job?.jobId, job?.status]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!file || !rawQuestions.trim()) { setFormError("Add a reference paper and paste your questions first."); return; }
    setSubmitting(true); setJob(null);
    try {
      const data = new FormData(); data.append("reference", file); data.append("rawQuestions", rawQuestions);
      const response = await fetch("/api/papers", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Generation could not be started.");
      setJob({ ...result, error: null, previewImageUrls: [], downloadUrl: null });
    } catch (error) { setFormError(error instanceof Error ? error.message : "Generation could not be started."); }
    finally { setSubmitting(false); }
  }

  return <main>
    <header className="masthead"><a className="brand" href="/">PaperForge <span>Direct</span></a><div className="trust"><i /> Claude-crafted · sandboxed · verified</div></header>
    <section className="hero">
      <p className="eyebrow">DOCUMENT INTELLIGENCE FOR TEACHERS</p>
      <h1>Messy questions in.<br/><em>Finished paper out.</em></h1>
      <p className="lede">Give us a paper whose structure works. Paste the questions you need. We’ll faithfully typeset, render, and check the result.</p>
    </section>
    <section className="workspace">
      <form onSubmit={submit}>
        <div className="step"><span>01</span><div><h2>Show us the reference</h2><p>PDF or DOCX · up to 25 MB</p></div></div>
        <button className={`dropzone ${file ? "has-file" : ""}`} type="button" onClick={() => inputRef.current?.click()}>
          <input ref={inputRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <b>{file ? file.name : "Choose a reference paper"}</b><small>{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · click to replace` : "or drop it here"}</small>
        </button>
        <div className="rule" />
        <div className="step"><span>02</span><div><h2>Paste the new questions</h2><p>Use any rough format. We won’t invent missing content.</p></div></div>
        <textarea value={rawQuestions} onChange={(e) => setRawQuestions(e.target.value)} placeholder={"1. Find the value of x if 3x + 7 = 22. [2 marks]\n\n2. Which of these is a rational number?\n(a) √2\n(b) 3/5\n(c) π\n(d) √7"} />
        {formError && <p className="error">{formError}</p>}
        <button className="generate" disabled={submitting || (!!job && !["ready", "failed"].includes(job.status))}>{submitting ? "Starting…" : "Forge my paper"}<span>→</span></button>
      </form>
      <aside>
        {!job ? <div className="empty"><div className="paper-icon"><span/><span/><span/></div><h3>Your preview appears here</h3><p>Every generated page is rendered and checked before download.</p></div> :
          <div className="job"><div className={`status ${job.status}`}><i/><div><small>STATUS</small><h3>{statusCopy[job.status]}</h3></div></div>
            {job.status === "failed" && <p className="error server">{job.error}</p>}
            {job.status === "ready" && <><div className="previews">{job.previewImageUrls.map((url, i) => <figure key={url}><img src={url} alt={`Question paper preview page ${i + 1}`}/><figcaption>Page {i + 1}</figcaption></figure>)}</div><a className="download" href={job.downloadUrl ?? "#"}>Download .docx <span>↓</span></a></>}
            {!['ready','failed'].includes(job.status) && <div className="progress"><span/><span/><span/></div>}
          </div>}
      </aside>
    </section>
    <footer><span>PaperForge Direct</span><p>Your reference and questions stay on this machine.</p></footer>
  </main>;
}

