import { useEffect, useRef, useState, type FormEvent } from "react";
import { makeClient } from "../lib/ai/tutor";
import { MODELS, type AiSettings } from "../lib/ai/settings";

interface Props {
  open: boolean;
  settings: AiSettings;
  onSave: (s: AiSettings) => void;
  onClose: () => void;
}

export function AiSettingsDialog({ open, settings, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setKey(settings.apiKey);
      setModel(settings.model);
      setStatus(null);
      d.showModal?.();
    } else if (!open && d.open) {
      d.close?.();
    }
  }, [open, settings]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const apiKey = key.trim();
    if (!apiKey) {
      onSave({ apiKey: "", model });
      setStatus({ ok: true, text: "Key removed. The AI tutor is off." });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      // A free call that checks the key works and can use this model.
      await makeClient(apiKey).models.retrieve(model, {}, { timeout: 20_000, maxRetries: 0 });
      onSave({ apiKey, model });
      setStatus({ ok: true, text: "Key works. The AI tutor is on." });
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === undefined) {
        // Couldn't check (offline or blocked); save anyway, a bad key shows up on the first question.
        onSave({ apiKey, model });
        setStatus({ ok: true, text: "Saved, but I couldn't check the key right now. If the tutor can't answer, come back here." });
        return;
      }
      setStatus({
        ok: false,
        text:
          status === 401 || status === 403
            ? "That key didn't work. Check that you copied the whole key."
            : status === 404
              ? "That key can't use this model. Try another model."
              : `Anthropic returned an error (${status}). Try again in a minute.`,
      });
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    setKey("");
    onSave({ apiKey: "", model });
    setStatus({ ok: true, text: "Key removed from this browser. The AI tutor is off." });
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="ai-title" onClose={onClose}>
      <form onSubmit={save} className="dialog-body">
        <h2 id="ai-title">AI tutor settings</h2>
        <p className="muted-sm" style={{ margin: 0 }}>
          For a grown-up. Paste an Anthropic API key to turn on the AI tutor. The key is saved only in this browser, and the
          app sends it only to Anthropic (api.anthropic.com), directly from this browser.
        </p>
        <div className="field">
          <label htmlFor="api-key" className="field-label">
            Anthropic API key
          </label>
          <input
            id="api-key"
            className="text-input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-…"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <span className="muted-sm">
            Get one at console.anthropic.com → API keys. Set a monthly spending limit there, because anyone using this
            browser could find the key.
          </span>
        </div>
        <div className="field">
          <label htmlFor="ai-model" className="field-label">
            Model
          </label>
          <select id="ai-model" className="text-input" value={model} onChange={(e) => setModel(e.target.value)}>
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <p className="muted-sm" style={{ margin: 0 }}>
          What gets sent: the current subject, unit and question, and the last few chat messages. The app never adds the
          student's name, and never sends the answer to a question they're still working on.
        </p>
        {status && (
          <p role="status" className={`status ${status.ok ? "ok" : "bad"}`}>
            {status.text}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Checking…" : "Save"}
          </button>
          {settings.apiKey && (
            <button type="button" className="btn btn-secondary" onClick={remove}>
              Remove key
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </form>
    </dialog>
  );
}
