import { useEffect, useRef, useState } from "react";
import { apiFetch } from "./api";

const EXAMPLES = [
  "How much did we earn in October?",
  "Who are the 5 most regular members?",
  "How many members are overdue in the last 30 days?",
  "Which month this year had the highest profit?",
];

// What the AI did, in plain words: "Wrote an SQL query", "Used get_month_income (month: 2026-10)"
function Step({ step }) {
  if (step.tool === "run_sql") {
    return (
      <details className="step">
        <summary>🗄️ Wrote its own SQL query</summary>
        <pre>{step.arguments.query}</pre>
      </details>
    );
  }
  const args = Object.entries(step.arguments)
    .map(([key, value]) => `${key}: ${value}`)
    .join(", ");
  return (
    <div className="step">
      🔧 Used <code>{step.tool}</code>
      {args && <span className="muted"> ({args})</span>}
    </div>
  );
}

export default function AskAI() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]); // { from: "you" | "ai", text, steps }
  const [question, setQuestion] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottom = useRef(null);

  // Scroll to the newest message
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  async function ask(text) {
    const q = text.trim();
    if (q.length < 3 || thinking) return;
    // The AI remembers nothing between questions, so we send the recent chat
    // with every question (last 10 messages, error messages left out).
    const history = messages
      .filter((m) => m.text && !m.text.startsWith("⚠️"))
      .slice(-10)
      .map((m) => ({
        role: m.from === "you" ? "user" : "assistant",
        content: m.text.slice(0, 2000),
      }));
    setMessages((old) => [...old, { from: "you", text: q }]);
    setQuestion("");
    setThinking(true);
    try {
      const data = await apiFetch("/ai/ask", {
        method: "POST",
        json: { question: q, history },
      });
      setMessages((old) => [
        ...old,
        { from: "ai", text: data.answer, steps: data.steps },
      ]);
    } catch (err) {
      setMessages((old) => [
        ...old,
        { from: "ai", text: "⚠️ " + err.message, steps: [] },
      ]);
    }
    setThinking(false);
  }

  function handleSubmit(event) {
    event.preventDefault();
    ask(question);
  }

  return (
    <>
      {open && (
        <div className="chat">
          <div className="chat-head">
            <div className="brand">
              <div className="bot">🤖</div>
              <div>
                <strong>Ask your data</strong>
                <p className="small">AI assistant · reads the gym database</p>
              </div>
            </div>
            <button
              className="close"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div className="chat-body">
            {messages.length === 0 && (
              <div className="welcome">
                <p>
                  Ask anything about members, payments, income or expenses. Try
                  one of these:
                </p>
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    className="chip"
                    onClick={() => ask(example)}
                  >
                    {example}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`bubble ${m.from}`}>
                <div className="bubble-text">{m.text.replaceAll("**", "")}</div>
                {m.steps?.length > 0 && (
                  <div className="steps">
                    {m.steps.map((step, j) => (
                      <Step key={j} step={step} />
                    ))}
                  </div>
                )}
              </div>
            ))}

            {thinking && (
              <div className="bubble ai typing">
                <span />
                <span />
                <span />
              </div>
            )}
            <div ref={bottom} />
          </div>

          <form className="chat-input" onSubmit={handleSubmit}>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question..."
              autoFocus
            />
            <button
              type="submit"
              disabled={thinking || question.trim().length < 3}
            >
              Send
            </button>
          </form>
        </div>
      )}

      <button
        className={`chat-launcher ${open ? "is-open" : ""}`}
        onClick={() => setOpen(!open)}
        aria-label="Ask the AI"
        title="Ask the AI"
      >
        {open ? "✕" : "🤖"}
      </button>
    </>
  );
}