// A stand-in for the model, for the agent's live checks.
//
// It speaks the part of Groq's OpenAI-style API the app uses (streamed
// POST /v1/chat/completions with tool calls), so the real route, real tools,
// real database and real server actions all run, and only the model is
// scripted. That makes every check deterministic and costs no tokens: the
// owner's daily allowance belongs to their classroom, not to the test suite.
//
// Script a turn by writing directives into the user's message:
//   @@call  <tool> <json>    a tool call on the first step (repeat for several)
//   @@call2 <tool> <json>    a tool call on the second step, after the results
//   @@say   <text>           the final answer text (default "Done.")
//
// Every request is recorded, so a check can assert on what really went over
// the wire: which tools a student's model was offered, the exact system
// prompt, what each tool returned.

import http from "node:http";

function directives(text) {
  const calls = new Map();
  let say = "Done.";
  for (const line of String(text ?? "").split("\n")) {
    const call = /^@@call(\d?)\s+(\S+)\s+(\{.*\})\s*$/.exec(line.trim());
    if (call) {
      const step = Number(call[1] || 1);
      calls.set(step, [...(calls.get(step) ?? []), { name: call[2], args: call[3] }]);
      continue;
    }
    const s = /^@@say\s+(.*)$/.exec(line.trim());
    if (s) say = s[1];
  }
  return { calls, say };
}

const contentText = (content) =>
  typeof content === "string" ? content : Array.isArray(content) ? content.map((p) => p?.text ?? "").join("") : "";

export function startStandin(port = 4010) {
  const log = [];
  let n = 0;

  const server = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/log") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(log));
      return;
    }
    if (req.method === "POST" && req.url === "/reset") {
      log.length = 0;
      res.writeHead(204).end();
      return;
    }
    if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) {
      res.writeHead(404).end();
      return;
    }

    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    const messages = body.messages ?? [];
    const lastUser = messages.map((m) => m.role).lastIndexOf("user");
    const step = messages.slice(lastUser + 1).filter((m) => m.role === "assistant").length + 1;
    const { calls, say } = directives(contentText(messages[lastUser]?.content));
    const toolResults = messages.slice(lastUser + 1).filter((m) => m.role === "tool").map((m) => ({ id: m.tool_call_id, content: contentText(m.content) }));

    log.push({
      step,
      tools: (body.tools ?? []).map((t) => t.function?.name),
      toolSchemas: body.tools ?? [],
      toolChoice: body.tool_choice ?? null,
      system: messages[0]?.role === "system" ? contentText(messages[0].content) : null,
      user: contentText(messages[lastUser]?.content),
      users: messages.filter((m) => m.role === "user").map((m) => contentText(m.content)),
      historyLength: lastUser,
      toolResults,
    });

    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
    const id = `chatcmpl-standin-${++n}`;
    const send = (delta, finish = null, extra = {}) =>
      res.write(`data: ${JSON.stringify({ id, created: Math.floor(Date.now() / 1000), model: "standin", choices: [{ index: 0, delta, finish_reason: finish }], ...extra })}\n\n`);
    const usage = { x_groq: { usage: { prompt_tokens: Math.ceil(raw.length / 4), completion_tokens: 12, total_tokens: Math.ceil(raw.length / 4) + 12 } } };

    // The last step runs without tools (the route forces it), so never call one then.
    const planned = body.tool_choice === "none" ? [] : (calls.get(step) ?? []);
    if (planned.length > 0) {
      send({ role: "assistant", content: null });
      planned.forEach((c, index) =>
        send({ tool_calls: [{ index, id: `call_${n}_${index}`, type: "function", function: { name: c.name, arguments: c.args } }] })
      );
      send({}, "tool_calls", usage);
    } else {
      send({ role: "assistant", content: "" });
      send({ content: say });
      send({}, "stop", usage);
    }
    res.write("data: [DONE]\n\n");
    res.end();
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () =>
      resolve({
        url: `http://127.0.0.1:${port}/v1`,
        log: () => log,
        reset: () => (log.length = 0),
        close: () => new Promise((r) => server.close(() => r())),
      })
    );
  });
}
