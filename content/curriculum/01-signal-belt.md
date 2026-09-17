---
module: World 1 · Signal Belt
position: 1
summary: What really happens when you open a website, in plain words.
outcomes:
  - Explain what happens between typing a web address and seeing a page
  - Tell the difference between a client and a server, and say which is which
  - Open DevTools and find a real request, its status code and its response
  - Read a small piece of JSON and say what each part means
---

# Session 1 · Welcome and the Big Question
summary: What we are building in 16 weeks, and how to learn it without getting lost.
minutes: 8

Welcome. Over the next 16 weeks you are going to build a real AI agent. Not a toy. Something that runs, that other people can open, and that you can explain line by line.

Right now that might sound far away. That is fine. Everyone in this room starts from the same place.

## The big question

Here is the question the whole course answers:

**When you ask an AI to do something, what actually happens?**

Most people stop at "it is magic". By December you will be able to draw the whole path: your words, a request, a server, a model, a tool, an answer, and back to the screen.

## How the course is shaped

The course has 10 worlds. Each world is a small set of classes with one idea at its centre.

1. Signal Belt: how the internet moves information
2. Builder's Moon: HTML and CSS, your first pages
3. Launch Pad: JavaScript, Git, and your first deploy
4. Logic Caverns: logic, loops, functions, debugging
5. Data Ocean: servers, forms, APIs, logins
6. Shield Station: security and staying safe online
7. Neural Nebula: how language models actually work
8. Spec Forge: writing a spec before writing code
9. Agent Works: agents, tools, and your first real AI call
10. Home Star: your capstone project and demo day

## Three rules that will save you

**Rule 1. Type the code. Do not copy paste it.** Your hands learn things your eyes skip.

**Rule 2. Being stuck is the job.** Every working programmer is stuck most of the day. The skill is not avoiding it. The skill is getting unstuck in a calm order: read the error, read it again slowly, change one thing, try again.

**Rule 3. Ask early.** A question at minute 5 costs five minutes. The same question at minute 90 costs ninety.

## What you need

A laptop or a desktop computer. A phone is not enough, because you cannot write and run code comfortably on one. You also need a browser. Chrome or Edge is easiest for this course because the developer tools look the same as the ones in class.

You do not need a powerful machine. You do not need to pay for anything. You do not need to have coded before.

## Your turn

Before the next class, do these three things. They take about ten minutes.

1. Open your browser and press **F12**. A panel opens. That is DevTools. Close it again. You just opened the tool we use for the next four classes.
2. Write down, in your own words, one sentence answering: what do you want to have built by December?
3. Bring your laptop to the next class with the charger.

## Urdu

اس کورس میں ہم سولہ ہفتوں میں ایک اصلی AI ایجنٹ بنائیں گے۔ شروع میں کوڈنگ کا تجربہ ضروری نہیں ہے۔

تین اصول یاد رکھیں: کوڈ خود ٹائپ کریں، اٹکنا معمول کی بات ہے، اور سوال دیر سے نہیں جلدی پوچھیں۔

کلاس کے لیے لیپ ٹاپ اور براؤزر چاہیے۔ موبائل سے کام نہیں چلے گا۔

## Quiz
### What will you have built by the end of this course?
- [x] A working AI agent you can explain and show to people
- [ ] A finished mobile game
- [ ] A certificate only, with no project
> The course ends with a capstone project: an agent that runs, plus the understanding of every layer under it.

### You are stuck on an error for twenty minutes. What is the best next move?
- [x] Read the error message slowly, change one thing, and ask for help
- [ ] Delete everything and start again
- [ ] Wait until the next class and say nothing
> Being stuck is normal. Reading the error and asking early is how you get unstuck quickly. Deleting your work removes the clue you needed.

### Which of these do you need for this course?
- [x] A laptop or desktop computer
- [x] A web browser
- [ ] A paid subscription to an AI tool
- [ ] A powerful gaming PC
> You need a computer you can type code on and a browser. Nothing paid, and nothing powerful.

# Session 2 · The Internet Is a Postal System
summary: Addresses, letters and delivery, and why that is a good picture of the web.
minutes: 10

You type `google.com` and a page appears. It feels instant. A lot happened in that moment, and all of it is simple when you slow it down.

## The postal picture

Think about sending a letter in Karachi.

- You write an **address** on the envelope.
- You put the letter in a box.
- The post office looks up where that address actually is.
- A van carries it there.
- Someone at that address reads it and writes back.

The internet does the same thing, and in the same order.

| Post | Internet |
|---|---|
| Address on the envelope | Web address (URL) |
| Post office address book | DNS |
| The van and the roads | Your connection |
| The house | A server |
| The reply letter | The response |

## What a web address is made of

Take this one:

~~~text
https://voyagers-academy.wewiselabs.com/course?week=3
~~~

- `https` is the **language** both sides agree to speak, and the `s` means it is encrypted.
- `voyagers-academy.wewiselabs.com` is the **name of the house**.
- `/course` is **which room** in that house.
- `?week=3` is a **note to whoever answers**, saying which week you want.

## DNS: the address book

Computers do not find each other by name. They use numbers called IP addresses, like `216.198.79.1`.

DNS is the phone book that turns a name into a number. Your computer asks, "where is wewiselabs.com?" and something answers with a number. Then your request goes to that number.

This is why a site can move to a new server and keep the same name. The name stays. The number behind it changes.

## Why this matters for the rest of the course

Every single thing we build, including the AI agent at the end, is this same loop:

**Something asks. Something answers.**

Your browser asks a server. Your code asks an API. Your agent asks a model. Same shape every time. Once you can see the shape, the rest is detail.

## Your turn

Open a terminal or command prompt and run this, then bring the result to class:

~~~text
ping wewiselabs.com
~~~

Write down the number you see in the reply. That number is the IP address DNS found for the name. If `ping` does not work on your machine, do not worry, just note that down instead.

## Urdu

انٹرنیٹ کو ڈاک کے نظام کی طرح سمجھیں۔ ایڈریس، خط، اور جواب۔

ویب ایڈریس میں گھر کا نام ہوتا ہے، کمرے کا نام ہوتا ہے، اور ساتھ ایک چھوٹا سا پیغام بھی ہو سکتا ہے۔

DNS ایک فون بک ہے جو نام کو نمبر یعنی IP ایڈریس میں بدلتی ہے۔

## Quiz
### In the postal picture, what does DNS do?
- [x] Turns a name like wewiselabs.com into a number a computer can reach
- [ ] Carries the data from one computer to another
- [ ] Stores your website files
> DNS is the address book. It answers "where is this name?" with an IP address.

### In `https://example.com/course?week=3`, which part says which room you want?
- [ ] https
- [ ] example.com
- [x] /course
- [ ] ?week=3
> The path after the domain picks the page. The part after `?` is extra information for the server.

### What does the `s` in `https` mean?
- [x] The conversation is encrypted, so others on the network cannot read it
- [ ] The site is faster
- [ ] The site is owned by a company
> HTTPS is HTTP with encryption. It does not promise the site is honest, only that nobody in between can read or change what you send.

# Session 3 · Lab, Internet Scavenger Hunt
summary: You go looking for the real thing: addresses, DNS and routes, with your own machine.
minutes: 12
quiz_title: Scavenger hunt check

This class is hands on. No new theory. You are going to go and find the things we talked about last time, on your own computer.

## Hunt 1: find an IP address

~~~text
ping wewiselabs.com
~~~

You get back a line with a number in brackets. That is the server's address. Write it down.

Now try a big site:

~~~text
ping google.com
~~~

Different number. Different house.

## Hunt 2: watch the route

~~~text
tracert google.com
~~~

On Mac or Linux the command is `traceroute google.com`.

You will see a list of steps. Each line is one machine your request passed through on its way. That is the van changing roads. Count how many steps it took.

## Hunt 3: look at the envelope

Open any website. Click the padlock next to the address. Choose "Connection is secure", then look at the certificate.

You are looking at proof of who owns that name. Note two things: who it was issued to, and when it expires.

## Hunt 4: break it on purpose

In your browser, type an address that does not exist, like `https://this-name-does-not-exist-12345.com`.

Read the error carefully. Your browser is telling you that DNS could not find a number for that name. That is the address book saying "no such house".

## Your turn

Bring these four answers to the next class:

1. The IP address of `wewiselabs.com`
2. How many steps `tracert` took to reach `google.com`
3. Who issued the certificate for any site you checked
4. The exact error text when a name does not exist

## Urdu

آج کی کلاس میں ہم خود اپنے کمپیوٹر پر وہ چیزیں تلاش کریں گے جو پچھلی کلاس میں پڑھی تھیں۔

ping سے IP ایڈریس ملتا ہے، tracert سے راستہ نظر آتا ہے، اور padlock سے سرٹیفکیٹ دیکھا جا سکتا ہے۔

غلط نام ڈال کر ایرر پڑھنا بھی سیکھنے کا حصہ ہے۔

## Quiz
### `ping` gives you a number in brackets. What is that number?
- [x] The IP address DNS found for that name
- [ ] The speed of your internet connection
- [ ] The number of people using the site
> Ping first asks DNS for the address, then sends a small packet to it and times the reply.

### What does `tracert` (or `traceroute`) show you?
- [x] The machines your request passes through on the way to the server
- [ ] The files stored on the server
- [ ] Which browser the server prefers
> Each line is one hop. It is the route your data takes, road by road.

### You type a web address and see "server not found". What most likely went wrong?
- [x] DNS had no number for that name
- [ ] The page exists but is empty
- [ ] Your browser is out of date
> "Server not found" is the address book failing. Nothing was ever sent, because there was nowhere to send it.

# Session 4 · Client and Server, the Restaurant
summary: Who asks, who answers, and why keeping them apart makes everything clearer.
minutes: 10

Here is the most useful picture in this whole course. Learn it once and you will use it every week.

## The restaurant

You sit at a table. You read the menu. You tell the waiter what you want. The waiter goes to the kitchen. The kitchen cooks. The waiter brings the food.

- You are the **client**.
- The kitchen is the **server**.
- The order is the **request**.
- The food is the **response**.

You never walk into the kitchen. You do not need to know which pan they used. You only need the menu and the food.

## What this means in a browser

Your browser is a client. It sends requests. It gets responses back and draws them on the screen.

A server is a computer whose job is to sit there, wait, and answer. It has the data. It has the rules. It decides what you are allowed to see.

~~~text
Browser  ->  "GET /course"        ->  Server
Browser  <-  HTML, CSS, JS        <-  Server
~~~

## Why the split matters

Because of trust.

The client runs on **someone else's machine**, so you cannot trust it. A student can open DevTools and change any number on the page. They can send a request pretending to be someone else.

The server runs on **your machine**, so it decides. Every important rule lives there: who you are, what you are allowed to see, how much XP you get.

This is not a small detail. It is the reason our own classroom app checks your role on the server every single time you save something, and never trusts what the browser says.

## A quick way to tell them apart

Ask: if the user edited this in DevTools, would it matter?

- Colour of a button: no. Client.
- Whether an assignment is approved: yes. Server.

## Your turn

Open the classroom app. Open DevTools with **F12**, go to the **Elements** tab, find any heading on the page, double click the text and change it. Take a screenshot.

Now refresh the page. Your change disappears.

Write one sentence explaining why the change did not stick.

## Urdu

کلائنٹ اور سرور کو ریسٹورنٹ کی طرح سمجھیں۔ آپ گاہک ہیں، براؤزر آرڈر بھیجتا ہے، اور سرور کچن ہے جو کھانا بنا کر بھیجتا ہے۔

اہم بات یہ ہے کہ کلائنٹ پر بھروسہ نہیں کیا جاتا۔ ہر ضروری اصول سرور پر چیک ہوتا ہے۔

DevTools میں صفحہ بدلنے سے صرف آپ کی اسکرین بدلتی ہے، ڈیٹا نہیں بدلتا۔

## Quiz
### In the restaurant picture, what is the client?
- [x] Your browser, which asks for things
- [ ] The database
- [ ] The kitchen where the food is made
> The client orders. The server cooks. Your browser is the one doing the asking.

### Why should important rules live on the server and not in the browser?
- [x] Anyone can change what runs in their own browser
- [ ] Servers are faster at maths
- [ ] Browsers cannot run code
> The client runs on a machine you do not control, so its checks are suggestions. Server checks are the real ones.

### Which of these are safe to decide in the browser?
- [x] Which colour a button is
- [x] Whether a menu is open or closed
- [ ] Whether a student passed an assignment
- [ ] How much XP to award
> Anything about looks or convenience is fine in the browser. Anything about truth, money, marks or permission belongs on the server.

# Session 5 · HTTP, APIs and JSON
summary: The words servers use, the codes they answer with, and the shape data arrives in.
minutes: 12

Last class we said the client asks and the server answers. Now we look at what they actually say.

## HTTP verbs: what you want done

Every request carries a verb. There are only a few you need now.

- **GET**: give me something. Asking does not change anything.
- **POST**: here is something new, save it.
- **PATCH** or **PUT**: change something that already exists.
- **DELETE**: remove it.

If you open a page, that is a GET. If you submit an assignment, that is a POST.

## Status codes: how it went

The server answers with a three digit number. The first digit is the mood.

- **2xx** worked. `200 OK`, `201 Created`
- **3xx** it moved. `301`, `302`
- **4xx** you made a mistake. `400` bad request, `401` not signed in, `403` not allowed, `404` not found
- **5xx** the server made a mistake. `500`

Learn the difference between `401`, `403` and `404`, because you will meet all three:

- `401`: I do not know who you are. Sign in.
- `403`: I know who you are, and no.
- `404`: There is nothing here.

## APIs: a door for programs

A website is a door for people. An API is a door for programs.

Same server, same request and response, but the answer is not a page to look at. It is data for your code to use.

## JSON: the shape data arrives in

JSON is how that data is written. It is just text with rules.

~~~json
{
  "name": "Ayesha",
  "level": 3,
  "xp": 420,
  "badges": ["First steps", "Early bird"],
  "isActive": true
}
~~~

The rules:

- Curly braces hold a set of `"key": value` pairs.
- Square brackets hold a list.
- Text goes in double quotes. Numbers and `true`/`false` do not.
- Commas between items, and no comma after the last one.

That is the whole format. You now know JSON.

## Reading it out loud

The example above says: this is a person, their name is Ayesha, they are level 3, they have 420 XP, they have two badges, and their account is active.

If you can do that, you can read almost any API response you meet.

## Your turn

Open this in your browser. It is a free practice API:

~~~text
https://api.github.com/users/octocat
~~~

Find these four things in the JSON and write them down:

1. The value of `login`
2. The value of `public_repos`
3. One key whose value is `null`
4. One key whose value is a web address

## Urdu

HTTP میں چند فعل ہوتے ہیں: GET مانگنے کے لیے، POST نیا بھیجنے کے لیے، PATCH بدلنے کے لیے، اور DELETE ہٹانے کے لیے۔

جواب میں ایک نمبر آتا ہے۔ 200 کا مطلب ٹھیک، 404 کا مطلب چیز موجود نہیں، 401 کا مطلب لاگ ان کریں، اور 500 کا مطلب سرور میں مسئلہ ہے۔

JSON صرف ایک سادہ شکل ہے جس میں key اور value جوڑوں کی صورت میں لکھے جاتے ہیں۔

## Quiz
### You open a page and it loads normally. Which verb did your browser use?
- [x] GET
- [ ] POST
- [ ] DELETE
> Opening or reading something is a GET. GET should never change anything on the server.

### A request comes back `403`. What does that mean?
- [x] The server knows who you are and is refusing
- [ ] The server does not know who you are
- [ ] The page does not exist
> 401 means sign in first. 403 means you are signed in and still not allowed. 404 means there is nothing there.

### Which of these are valid JSON?
- [x] `{"xp": 420}`
- [x] `{"tags": ["a", "b"], "done": false}`
- [ ] `{xp: 420}`
- [ ] `{"xp": 420,}`
> Keys must be in double quotes, and there is no comma after the last item.

# Session 6 · Lab, DevTools Detective
summary: Watch real requests happen, read their status codes, and find the data behind a page.
minutes: 12

Everything from the last five classes is happening in your browser right now. Today you watch it live.

## Open the panel

Press **F12**. Click the **Network** tab. Now reload the page.

The list that fills up is every single request the page made. Each row is one ask and one answer.

## Read one row

Click any row. You get:

- **Headers**: the address, the verb, and the status code
- **Payload**: what was sent, if anything
- **Response**: what came back
- **Timing**: how long it took

Look for the first row, usually the page itself. Status `200`. Type `document`. That is the HTML.

## Filter to the interesting ones

At the top of the Network tab there are filter buttons. Click **Fetch/XHR**.

Now you are seeing only the requests the page made with code, in the background, after it loaded. This is where the data lives. Click one and open **Response**. That is JSON, the same shape you learned last class.

## Find a failure on purpose

In the Console tab, run this:

~~~js
fetch("/api/does-not-exist").then(r => console.log(r.status))
~~~

You get `404` printed. You just made a request by hand and read its status code.

Now try one that needs a login, while signed out:

~~~js
fetch("/api/search?q=test").then(r => console.log(r.status))
~~~

## What detectives look for

When something is broken, this order finds it fast:

1. Is there a red row in Network? Read its status code.
2. `4xx`? Your request was wrong. Look at what you sent.
3. `5xx`? The server broke. Look at the server logs.
4. No row at all? Your code never sent it. The bug is before the request.

That order will save you hours this term.

## Your turn

On any page of the classroom app:

1. Reload with the Network tab open and count the requests.
2. Find one request whose response is JSON, and write down one key from it.
3. Make a request to a made up address in the Console and write down the status code.
4. Find the slowest request on the page and write down how many milliseconds it took.

## Urdu

DevTools میں Network ٹیب کھول کر آپ ہر request اور response دیکھ سکتے ہیں۔

ہر قطار ایک سوال اور ایک جواب ہے۔ اس میں status code، بھیجا گیا ڈیٹا، اور آنے والا ڈیٹا سب نظر آتا ہے۔

مسئلہ ڈھونڈنے کا ترتیب یاد رکھیں: پہلے status code دیکھیں، پھر فیصلہ کریں کہ غلطی آپ کی طرف ہے یا سرور کی طرف۔

## Quiz
### Where do you look to see every request a page made?
- [x] The Network tab in DevTools
- [ ] The Elements tab in DevTools
- [ ] The page source only
> Elements shows the finished page. Network shows every ask and answer that built it.

### A request in the Network tab shows `500`. Whose problem is it, most likely?
- [x] The server's
- [ ] The browser's
- [ ] DNS
> 4xx codes mean the request was wrong. 5xx means the server failed while handling a request it understood.

### You expect a request to happen but there is no row for it in Network. What does that tell you?
- [x] The code never sent the request, so the bug is before that point
- [ ] The server is down
- [ ] The response was too fast to record
> No row means nothing left the browser. Look at the code that was supposed to call it.

# Project · Explain the journey
summary: Show that you can trace a real request from address bar to answer.
xp: 60

Pick any website you use. Then write a short explanation, in your own words, of what happens between pressing Enter and seeing the page.

Your explanation must include all of these, and each one in a sentence or two:

1. What DNS did, and the IP address you found for that site
2. Which verb the first request used and what status code came back
3. One request from the Fetch/XHR filter, what it asked for, and one key from its JSON response
4. One thing on that page that is decided by the server and not the browser, and why

Keep it under 400 words. Attach one screenshot of your Network tab with the requests visible.

You are not being marked on long words. You are being marked on whether the path is correct and in the right order.
