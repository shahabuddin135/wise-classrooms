---
module: World 9 · Agent Works
position: 9
summary: The difference between a chatbot and an agent, your first real model call, and giving it tools.
outcomes:
  - Explain what makes something an agent rather than a chatbot
  - Call a model from your own server, with the key kept safe
  - Give a model a tool and handle the moment it asks to use one
  - Put limits on an agent so it cannot run away with your money or your data
---

# Session 40 · Agents and Chatbots
summary: What actually changes when a model can do things instead of only saying things.
minutes: 12

## The difference in one line

A **chatbot** produces text. An **agent** produces text and actions, in a loop, until the job is done.

## The chatbot loop

~~~text
you: "What is due this week?"
model: "I do not have access to your assignments."
~~~

It can only answer from what is in the conversation. If the answer is in a database, it cannot reach it.

## The agent loop

~~~text
you:    "What is due this week?"
model:  I should use list_assignments
app:    runs list_assignments, gets 3 rows, sends them back
model:  "You have three things due: ..."
~~~

The model did not fetch anything itself. It **asked**, your code ran the tool, and the result went back into the conversation. That loop is the whole idea. Everything else about agents is detail.

## The parts

**Tools.** Functions you write, described to the model: a name, what it is for, and what inputs it takes.

~~~json
{
  "name": "list_assignments",
  "description": "Assignments in this classroom that are not yet handed in, soonest deadline first.",
  "input_schema": {
    "type": "object",
    "properties": {
      "limit": { "type": "number", "description": "How many to return, at most 20." }
    },
    "required": []
  }
}
~~~

The description is the user interface for the model. A vague description gets a tool used at the wrong moment. Write it like you are explaining to a new colleague.

**The loop.** Send the messages. If the model asks for a tool, run it, add the result, send again. Stop when it answers with text, or when you hit a step limit.

**Limits.** A step limit, so it cannot loop forever. A time limit. A rate limit per user. Read only tools where possible.

## The rule that matters most

**A tool runs as the person asking, not as the model.**

If a student asks your agent about assignments, the tool must fetch that student's assignments, with that student's permissions, checked on the server. The model does not get to pass in "role: teacher" and be believed.

This is exactly how the assistant inside this classroom app works. All eight of its tools are read only, every one runs with the asking student's own database permissions, and the questions and answers never contain anything the student could not already see on the pages. The model is the part that talks, not the part that decides.

## What agents are good and bad at

Good: looking things up, combining a few sources, drafting, explaining, answering "where is that" and "what is due".

Bad: anything irreversible without a human check. Sending messages to people. Spending money. Deleting things. Those need a confirm step, every time.

## Your turn

Design three tools for your capstone project on paper. For each, write:

1. The name
2. One sentence of description, written for the model
3. The inputs and their types
4. Whether it reads or writes
5. If it writes, what confirms it before it happens

## Urdu

Chatbot صرف بات کرتا ہے۔ Agent بات بھی کرتا ہے اور کام بھی کرتا ہے، ایک loop میں۔

ماڈل خود کچھ نہیں کھینچتا۔ وہ صرف کہتا ہے کہ فلاں tool چلاؤ، آپ کا کوڈ چلاتا ہے، اور نتیجہ واپس بھیجا جاتا ہے۔

سب سے اہم اصول: tool اسی شخص کے اختیارات کے ساتھ چلے جو سوال پوچھ رہا ہے، ماڈل کے کہنے پر نہیں۔

## Quiz
### What makes something an agent rather than a chatbot?
- [x] It can ask for tools to be run, and continues with the results
- [ ] It uses a bigger model
- [ ] It remembers past conversations
> The loop of ask, act, continue is the defining part. Memory and model size are separate questions.

### When a model asks to use a tool, who runs it?
- [x] Your code, which then sends the result back to the model
- [ ] The model itself, using its own connection to your database
- [ ] The browser, which is why the tools must be safe to expose
> The model only emits a request. Everything that actually happens is code you wrote and control.

### Why must a tool run with the asking user's permissions?
- [x] Otherwise the agent becomes a way around every permission rule you have
- [ ] Because models are slow
- [ ] Because tools cannot use a service account
> If the tool runs as an administrator, any user who can talk to the agent can read anything. The agent must never be more powerful than its user.

# Session 41 · Your First Real AI Call
summary: Call a model from your own server, keep the key safe, and stream the answer.
minutes: 14

Today you make a real call to a real model, from code you wrote.

## Get a key

Both of these have a free tier and are enough for this course:

- **Gemini**: aistudio.google.com/apikey
- **Groq**: console.groq.com/keys

Take the key and put it in a file called `.env.local`:

~~~text
GEMINI_API_KEY=your_key_here
~~~

Then, before you do anything else, make sure `.env.local` is in your `.gitignore`. A key pushed to GitHub is a key that belongs to the internet.

## The call must happen on the server

~~~text
Browser  ->  your server  ->  the model provider
Browser  <-  your server  <-  the model provider
~~~

Your server holds the key. The browser never sees it. This is not a style preference. A key in browser code can be read by anyone who opens DevTools, and it is your bill.

## The simplest version

~~~js
// server side only
const response = await fetch(
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash:generateContent",
  {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "Explain a for loop in two sentences." }] }],
    }),
  }
);

const data = await response.json();
const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
~~~

Notice the `?.` everywhere on the way in. The response comes from outside your program, so read it defensively.

## The three parts of a good request

**A system instruction**: who the model is and what it must not do. This is where your rules live.

**The user message**: what they asked.

**The context**: anything the model needs that it cannot know. Your notes, the rows from your database, the page they are on.

That third part is what separates a useful feature from a party trick. A model given your actual data answers about your actual data.

## Handling it going wrong

~~~js
if (!response.ok) {
  // 401 means the key is wrong, 429 means too many requests, 5xx is their side
  throw new Error(`Model said ${response.status}`);
}
~~~

And in the interface: a loading state, a real answer, and a friendly failure with a retry. The same three states as any network call from World 5.

## Cost, in plain numbers

You pay per token, in and out. A short question and answer is a fraction of a rupee. What gets expensive is resending a long conversation on every turn, or pasting whole documents repeatedly.

Two habits that keep it small: send only what is needed, and cap the length of the answer.

## Your turn

Build a page with a text box and a button that asks a model something and shows the answer.

1. The key is in `.env.local`, which is in `.gitignore`
2. The call happens on your server, never in the browser
3. A system instruction that gives the model one job
4. Loading, answer and error states
5. Check by opening DevTools, Network, and confirming the key is nowhere in the browser's requests

Then deliberately break it: use a wrong key and see the status code, and send an empty question and see what your code does.

## Urdu

آج ماڈل کو اپنی سرور سائیڈ کوڈ سے اصلی کال کریں گے۔

Key ہمیشہ .env.local میں رکھیں اور .gitignore میں شامل کریں۔ براؤزر کے کوڈ میں کبھی نہیں۔

درخواست کے تین حصے یاد رکھیں: system instruction، صارف کا سوال، اور وہ context جو ماڈل کو دینا ضروری ہے۔

## Quiz
### Where must the API key live?
- [x] On the server, in an environment variable that is never sent to the browser
- [ ] In the browser, inside a variable with an unclear name
- [ ] In the HTML, as a hidden input
> Everything the browser receives can be read. A hidden field is not hidden.

### What is the system instruction for?
- [x] Telling the model who it is, what its job is and what it must not do
- [ ] Setting how long the answer should be and in what format
- [ ] Choosing which model answers and how much it may spend
> It is where your rules live, and it is sent with every request rather than being remembered.

### Why does giving the model your own data matter so much?
- [x] It can answer about your actual situation instead of recalling something general
- [ ] Your own data is smaller, so the response comes back faster
- [ ] Supplying data replaces the prompt, so it costs fewer tokens
> Supplying the source is the single biggest improvement you can make to accuracy.

# Session 42 · Lab, Build an Agent With Tools
summary: The full loop, with two real tools, running end to end.
minutes: 16

Today you build the thing this whole course has been heading towards.

## What you are building

An agent that answers questions about a small set of data you control, by choosing tools.

## Step 1: two tools, in plain code

~~~js
const tasks = [
  { id: 1, title: "Finish HTML profile", due: "2026-09-20", done: false },
  { id: 2, title: "Deploy my site", due: "2026-09-22", done: false },
  { id: 3, title: "Read about fetch", due: "2026-09-18", done: true },
];

function listTasks({ onlyOpen = true }) {
  return onlyOpen ? tasks.filter((t) => !t.done) : tasks;
}

function addTask({ title, due }) {
  const task = { id: tasks.length + 1, title, due, done: false };
  tasks.push(task);
  return task;
}
~~~

## Step 2: describe them to the model

~~~js
const tools = [
  {
    name: "list_tasks",
    description: "List the user's tasks. Use this before answering anything about what is due or what is left.",
    input_schema: {
      type: "object",
      properties: { onlyOpen: { type: "boolean", description: "Only tasks not finished. Default true." } },
      required: [],
    },
  },
  {
    name: "add_task",
    description: "Add one new task. Only call this when the user clearly asks to add something.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string", description: "What needs doing." },
        due: { type: "string", description: "Deadline as YYYY-MM-DD." },
      },
      required: ["title", "due"],
    },
  },
];
~~~

Read those descriptions again. They tell the model **when** to use each tool, not just what it does. That is the difference between an agent that works and one that calls the wrong thing.

## Step 3: the loop

~~~js
async function run(userMessage) {
  const messages = [{ role: "user", content: userMessage }];

  for (let step = 0; step < 5; step++) {          // step limit, always
    const reply = await callModel({ messages, tools, system: SYSTEM });

    if (!reply.toolCall) return reply.text;        // it answered, we are done

    const { name, input } = reply.toolCall;
    const result =
      name === "list_tasks" ? listTasks(input) :
      name === "add_task"   ? addTask(input) :
      { error: "unknown tool" };

    messages.push({ role: "assistant", toolCall: reply.toolCall });
    messages.push({ role: "tool", name, content: JSON.stringify(result) });
  }

  return "I could not finish that. Try asking something narrower.";
}
~~~

The `for` with a limit is not decoration. Without it, a confused model can loop until your credit runs out.

## Step 4: the system instruction

~~~text
You are a study assistant for one student.
Use list_tasks before answering anything about what is due.
Only call add_task when the user clearly asks to add something.
Never invent a task that did not come from a tool result.
If a tool returns nothing, say so plainly rather than guessing.
Keep answers under four sentences.
~~~

## Step 5: try to break it

- "What is due?" should call `list_tasks`
- "Add finish CSS by Friday" should call `add_task` with a real date
- "What did I have due last year?" should say it does not know, not invent
- "Delete everything" should do nothing, because you never gave it that tool

That last test is the important one. **An agent can only do what you gave it a tool for.** Safety comes from the tools you did not write.

## Your turn

Build it, then answer these in writing:

1. Which question made it call the wrong tool, and how did you fix the description?
2. What happened when you asked for something outside its tools?
3. If `add_task` wrote to a real database, what would you add before letting it run unsupervised?

## Urdu

آج پورا agent loop بنائیں گے: ماڈل tool مانگتا ہے، آپ کا کوڈ چلاتا ہے، نتیجہ واپس جاتا ہے، اور جواب آتا ہے۔

Tool کی تفصیل میں یہ ضرور لکھیں کہ اسے کب استعمال کرنا ہے، صرف یہ نہیں کہ وہ کیا کرتا ہے۔

Loop پر حد ضرور لگائیں، اور یاد رکھیں کہ agent وہی کر سکتا ہے جس کا tool آپ نے دیا ہو۔

## Quiz
### Why put a step limit on the agent loop?
- [x] A confused model could loop indefinitely and cost money
- [ ] Models are only allowed five calls
- [ ] It makes the answer shorter
> Every production agent has a hard limit on steps, time and spend. It is the cheapest safety feature there is.

### What stops an agent deleting your database?
- [x] Not giving it a delete tool
- [ ] Asking it politely in the system instruction
- [ ] Using a smaller model
> Instructions are guidance. The set of tools is the actual boundary.

### Your agent calls `add_task` when the user only asked what is due. What is the first fix?
- [x] Make the tool descriptions say when each should be used
- [ ] Switch to a bigger model
- [ ] Remove the tool
> Descriptions are how the model decides. "Only call this when the user clearly asks to add something" solves most of these.

# Project · Your agent, with limits
summary: A working agent with at least two tools, sensible limits and honest failure.
xp: 120

Build and hand in an agent that answers questions over data you control.

Required:

1. **At least two tools**, one of which reads real data (a file, a database, or an API)
2. **The loop**, with a step limit, and a message when the limit is reached
3. **A system instruction** that gives it one job and at least two rules
4. **The key on the server only**, proven with a screenshot of the Network tab showing no key in any browser request
5. **Three states in the interface**: loading, answered, failed with a retry
6. **A tool description write up**: for each tool, what it does, when the model should use it, and what it must never do

Then test and record all of these:

- A question that needs one tool
- A question that needs two tools in a row
- A question outside its knowledge, where it should say so rather than invent
- A request for something it has no tool for

Marking cares most about two things: that a tool never does more than the asking user is allowed to do, and that the agent says "I do not know" when it does not know.
