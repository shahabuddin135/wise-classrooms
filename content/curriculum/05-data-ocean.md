---
module: World 5 · Data Ocean
position: 5
summary: Servers, forms, real APIs and logins, and why the server decides everything that matters.
outcomes:
  - Explain what a server does that a browser cannot
  - Take input from a form and handle it safely
  - Call a real API from your code and show the result on a page
  - Describe how a login works, and why a password is never stored as it was typed
---

# Session 25 · What Servers Actually Do
summary: The four jobs of a server, and why the browser cannot be trusted with any of them.
minutes: 12

You have built pages that run entirely in the browser. Today we cross to the other side.

## The four jobs

A server does things a browser cannot:

1. **Keeps data that outlives the tab.** Close your browser and your JavaScript variables are gone. A database is not.
2. **Shares data between people.** Your classmate cannot see a variable in your browser. They can see a row in a shared database.
3. **Keeps secrets.** An API key in browser code is public to anyone who presses F12. On a server it stays private.
4. **Decides.** Who you are, what you may see, whether your work is approved.

## Why the browser cannot be trusted

Not because users are bad. Because the browser runs on their machine, so they can change anything in it.

Try it. On any page with a disabled button, open DevTools, remove the `disabled` attribute and click it. The button was never a rule. It was a suggestion.

So this is wrong:

~~~js
// in the browser
if (user.role === "teacher") {
  approveSubmission(id);   // anyone can set role in DevTools
}
~~~

And this is right:

~~~js
// on the server, for every request
const role = await roleOfSignedInUser(request);
if (role !== "teacher") return forbidden();
await approveSubmission(id);
~~~

The browser check is still useful, because it hides a button people should not press. It is just not the thing that keeps anyone out.

## The shape of a server

Whatever the language, it is the same loop:

~~~text
listen for requests
  read who is asking
  check they are allowed
  do the work
  send back a response
~~~

## Where the data lives

A database is a set of tables. A table has columns and rows.

~~~text
students
  id        name      xp
  1         Ayesha    420
  2         Bilal     180
~~~

You ask for what you want in a language called SQL:

~~~sql
select name, xp from students where xp > 200 order by xp desc;
~~~

Read it out loud and it says what it does. That is most of SQL.

## Row level security, in one paragraph

Our classroom app uses a database rule called row level security. Rather than the app remembering to filter every query by "only this student's own work", the database itself refuses to return rows the asker is not allowed to see. So a bug in the app cannot leak another student's submission, because the database would not hand it over in the first place. Rules are safer in one place than sprinkled over a hundred.

## Your turn

For each of these decisions, write "browser" or "server", and one line saying why:

1. Which tab is currently open
2. Whether a student has passed an assignment
3. Whether to show a dark theme
4. How much XP a quiz awards
5. Whether to show the delete button
6. Whether the delete actually happens

## Urdu

سرور وہ کام کرتا ہے جو براؤزر نہیں کر سکتا: ڈیٹا محفوظ رکھنا، سب کے درمیان بانٹنا، راز رکھنا، اور فیصلہ کرنا۔

براؤزر صارف کے کمپیوٹر پر چلتا ہے، اس لیے اس پر بھروسہ نہیں کیا جاتا۔ اصل چیک ہمیشہ سرور پر ہوتا ہے۔

ڈیٹا بیس میں ٹیبل ہوتے ہیں اور SQL سے ہم مانگتے ہیں کہ کون سی قطاریں چاہئیں۔

## Quiz
### Why can a browser check never be the real security check?
- [x] The user controls their own browser and can change or remove the check
- [ ] Browsers are too slow
- [ ] JavaScript cannot compare values reliably
> Browser checks are for convenience and clarity. The server has to assume every request could be crafted by hand.

### Which of these belong on the server?
- [x] Deciding whether a submission is approved
- [x] Storing an API key
- [ ] Which accordion section is open
- [ ] The current theme colour
> Anything about truth, permission or secrets is the server's job. Anything about appearance can live in the browser.

### What does row level security do?
- [x] Makes the database itself refuse rows the asker is not allowed to see
- [ ] Encrypts every row
- [ ] Backs up each row separately
> It moves the "who can see this" rule next to the data, so an app bug cannot leak what the database would not return.

# Session 26 · Forms and Data Flow
summary: Taking input from people, checking it twice, and never trusting what arrives.
minutes: 12

A form is where your program meets a human, and humans type surprising things.

## A form that behaves

~~~html
<form id="join">
  <label for="name">Your name</label>
  <input id="name" name="name" required maxlength="60" />

  <label for="email">Email</label>
  <input id="email" name="email" type="email" required />

  <button type="submit">Join</button>
</form>
~~~

Three things worth noticing:

- Every input has a `<label>` with a matching `for`. Without it, screen readers announce nothing and tapping the label does not focus the field.
- `required` and `maxlength` give you free browser checks.
- `type="email"` gives a better keyboard on phones.

## Handling the submit

~~~js
const form = document.getElementById("join");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get("name") ?? "").trim();
  const email = String(data.get("email") ?? "").trim();

  if (name.length < 2) {
    showError("Please enter your name.");
    return;
  }
  send({ name, email });
});
~~~

`FormData` reads every named field. `.trim()` removes spaces people paste in without noticing.

## Validate twice

Browser validation is for **helpfulness**. It tells someone their email is missing before they wait for a round trip.

Server validation is for **safety**. It is the only one that counts, because a request can be sent without your form ever being involved.

So: check in the browser to be kind, check on the server to be correct. Both. Always.

## Never trust what arrives

Three rules for handling input on the server:

1. **Check the shape.** Is name a string? Is it under 60 characters? Is xp a number between 0 and 100?
2. **Check the permission.** Is this person allowed to do this to this thing?
3. **Never build a query by gluing text together.**

~~~js
// dangerous: the user's text becomes part of the command
db.query("select * from students where name = '" + name + "'");

// safe: the value is sent separately and can never become code
db.query("select * from students where name = $1", [name]);
~~~

That second form is called a parameterised query. The database treats `$1` as data, no matter what is in it. This is how you stop SQL injection, which we will attack properly in World 6.

## Showing errors kindly

~~~js
function showError(message) {
  const box = document.getElementById("error");
  box.textContent = message;     // textContent, never innerHTML
  box.hidden = false;
}
~~~

Say what is wrong and what to do about it. "Invalid input" helps nobody. "Your name needs at least 2 characters" does.

## Your turn

Build a sign up form with name, email and a number field for age.

1. Labels tied to every input
2. Browser validation with `required` and sensible limits
3. On submit, prevent the default and read the values with FormData
4. Your own checks: name at least 2 characters, age between 5 and 100
5. Show one clear error message at a time, using textContent
6. On success, show a summary of what was entered

Then test it with: empty fields, a name of 200 characters, an age of -5, and an age of "abc".

## Urdu

فارم وہ جگہ ہے جہاں پروگرام انسان سے ملتا ہے، اور لوگ عجیب چیزیں ٹائپ کرتے ہیں۔

ہر input کے ساتھ label لگائیں، اور FormData سے ویلیو پڑھیں۔

دو بار چیک کریں: براؤزر میں مدد کے لیے اور سرور پر حفاظت کے لیے۔ اور query میں ویلیو جوڑ کر مت لکھیں، پیرامیٹر استعمال کریں۔

## Quiz
### Why validate on the server when the browser already validates?
- [x] A request can be sent without your form, so browser checks can be skipped entirely
- [ ] Browser validation is often buggy
- [ ] Server validation is faster
> Anyone can send a request with curl or fetch. The browser check is a courtesy to honest users.

### What is wrong with `"select * from students where name = '" + name + "'"`?
- [x] Text the user typed can become part of the command
- [ ] It is slower than a parameterised query
- [ ] It only works on some databases
> If the user's name contains a quote and some SQL, it runs. Parameters keep data as data.

### Why does every input need a `<label for="...">`?
- [x] Screen readers can announce the field, and tapping the label focuses it
- [ ] It makes the form submit faster
- [ ] It is required for validation
> Placeholder text is not a label. It disappears the moment someone starts typing.

# Session 27 · Lab, Guestbook Project
summary: Build something where what one person writes, another person can read.
minutes: 14

Everything you have built so far forgets you the moment the tab closes. Today, data survives.

## What you are building

A guestbook. People leave a name and a message. Everyone who opens the page sees all the messages.

## Step 1: make it work in memory

~~~js
const entries = [];

function render() {
  const list = document.getElementById("entries");
  list.textContent = "";
  for (const entry of entries) {
    const li = document.createElement("li");
    const who = document.createElement("strong");
    who.textContent = entry.name;
    const what = document.createElement("p");
    what.textContent = entry.message;
    li.append(who, what);
    list.appendChild(li);
  }
}
~~~

Notice the page is built with `createElement` and `textContent`, not by gluing HTML strings together. If you glue strings, someone will write `<script>` in the message box and it will run for everyone who opens the page. This is exactly how real sites get attacked.

## Step 2: keep it after a refresh

~~~js
function save() {
  localStorage.setItem("guestbook", JSON.stringify(entries));
}

function load() {
  const raw = localStorage.getItem("guestbook");
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];     // someone edited it by hand and broke the JSON
  }
}
~~~

`localStorage` holds text only, which is why we turn the array into JSON to save it, and back again to load it.

That `try` matters. `localStorage` is editable by the user, so what comes back is not guaranteed to be what you wrote.

## Step 3: understand the limit

Open your guestbook on another device. The messages are gone.

`localStorage` is per browser, per device. Your classmate cannot see your entries and you cannot see theirs. For that you need a server and a database, which is exactly what World 9 and your capstone will use.

Knowing where that line is matters more than crossing it today.

## Step 4: handle the awkward cases

- Empty message: refuse politely
- Very long message: cap it at 500 characters
- No entries yet: show "No messages yet, be the first"
- Someone writes HTML: it should appear as text, not run

## Your turn

Build the guestbook with all four awkward cases handled. Then:

1. Add the time each message was left, shown as a readable date
2. Add a delete button on each entry
3. Try to break your own guestbook, and write down what you tried

Test by typing this into the message box: `<img src=x onerror="alert('hacked')">`. If an alert appears, your page is building HTML from user text. Fix it with textContent.

## Urdu

آج ایک guestbook بنائیں گے جہاں لکھا ہوا پیغام refresh کے بعد بھی باقی رہے۔

صفحہ بناتے وقت textContent استعمال کریں، HTML جوڑ کر نہیں، ورنہ صارف کا لکھا ہوا کوڈ چل سکتا ہے۔

localStorage صرف اسی براؤزر میں رہتا ہے۔ دوسروں کو دکھانے کے لیے سرور اور ڈیٹا بیس چاہیے۔

## Quiz
### Why build the list with `createElement` and `textContent` instead of HTML strings?
- [x] So text a user typed can never become code that runs
- [ ] It is faster
- [ ] Strings do not work with lists
> Gluing user text into HTML is the classic XSS bug. textContent puts text in as text, always.

### Why wrap `JSON.parse(localStorage.getItem(...))` in a try?
- [x] The stored text can be edited or corrupted, and parsing would throw
- [ ] JSON.parse is slow
- [ ] localStorage is sometimes empty
> Anything from outside your program can be malformed. localStorage is editable by the user in DevTools.

### Your classmate opens your guestbook and sees no messages. Why?
- [x] localStorage is per browser and per device, so it never leaves your machine
- [ ] The messages expired, because localStorage clears itself daily
- [ ] They need to refresh, because the page caches the empty list
> Sharing between people needs a server. That is the line between this project and the ones in World 9.

# Session 28 · Calling APIs From Code
summary: fetch, async and await, and handling the times it does not work.
minutes: 14

In World 1 you read a JSON response in the browser. Now your code does the asking.

## fetch with await

~~~js
async function getUser(username) {
  const response = await fetch(`https://api.github.com/users/${username}`);
  const data = await response.json();
  return data;
}
~~~

- `async` marks a function that will wait for things.
- `await` means "pause here until this finishes, then carry on".
- `fetch` gives you the response. `.json()` reads its body and turns the text into an object.

Two awaits because two things take time: getting the reply, and reading its body.

## Check the status, always

`fetch` does not throw on 404 or 500. It happily gives you a response saying "not found". So check:

~~~js
async function getUser(username) {
  const response = await fetch(`https://api.github.com/users/${username}`);
  if (!response.ok) {
    throw new Error(`GitHub said ${response.status}`);
  }
  return response.json();
}
~~~

`response.ok` is true for any 2xx status.

## Handle the failure where the user can see it

~~~js
const status = document.getElementById("status");

async function show(username) {
  status.textContent = "Loading…";
  try {
    const user = await getUser(username);
    status.textContent = "";
    render(user);
  } catch (error) {
    status.textContent = "Could not load that user. Check the name and try again.";
    console.error(error);   // detail for you
  }
}
~~~

Three states, every time you call anything over a network: **loading**, **worked**, **failed**. A page that only handles the third case badly is the one people complain about.

## Sending data

~~~js
await fetch("/api/notes", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ title, body }),
});
~~~

## Keys do not go in browser code

~~~js
// never do this
const response = await fetch("https://api.example.com/data?key=sk_live_123");
~~~

Anyone can open DevTools and read that key, then spend your money with it. Requests that need a secret key go through your own server, which holds the key and never sends it to the browser. Your agent in World 9 works exactly this way.

## Your turn

Build a page with a search box that looks up a GitHub user.

1. An input and a button
2. On submit, call the GitHub API for that username
3. Show: avatar image, name, bio, public repos count, followers count
4. Show a loading message while it waits
5. Show a friendly error for a name that does not exist, and check what status GitHub returns for it
6. Show an empty state before the first search

Test with `octocat`, then with a name that cannot exist, then with the input left empty.

## Urdu

fetch سے آپ کا کوڈ API سے ڈیٹا مانگتا ہے، اور await کا مطلب ہے کہ جواب آنے تک انتظار کرو۔

fetch غلطی پر خود نہیں رکتا، اس لیے response.ok ضرور چیک کریں۔

ہر نیٹ ورک کال میں تین حالتیں سنبھالیں: loading، کامیاب، اور ناکام۔ اور API key کبھی براؤزر کے کوڈ میں نہ رکھیں۔

## Quiz
### `fetch` returns a 404. What happens by default?
- [x] Nothing special, you get a response object with ok set to false
- [ ] It throws an error you must catch
- [ ] It retries automatically
> fetch only rejects when the request could not be made at all. You have to check response.ok yourself.

### What does `await` do?
- [x] Pauses the function until the promise settles, then continues with its value
- [ ] Makes the request faster
- [ ] Runs the request in a separate thread
> The function pauses. The rest of the page keeps running, which is why async code does not freeze the browser.

### Why must an API key never appear in browser code?
- [x] Anyone can read it in DevTools and use it as if they were you
- [ ] It makes the page slower to load
- [ ] Browsers strip it out
> Everything the browser downloads is readable. Secrets belong on a server that makes the call for you.

# Session 29 · Logins, Passwords and Cookies
summary: How a site knows who you are, and why nobody should store your password.
minutes: 12

## Two different questions

- **Authentication**: who are you?
- **Authorisation**: what are you allowed to do?

Signing in answers the first. Every request after that asks the second.

## Passwords are never stored

A real site does not keep your password. It keeps a **hash**: a scrambled version that cannot be turned back.

~~~text
"correct horse battery"  ->  hash  ->  "$2b$12$Nf9...k2j"
~~~

When you sign in, the site hashes what you typed and compares the two hashes. If the database is stolen, the thief gets hashes, not passwords.

Two details that matter: the hash must be **slow on purpose**, so guessing billions is expensive, and each password gets a random **salt**, so two people with the same password do not get the same hash. This is why you use a library like bcrypt or argon2 and never write your own.

## Staying signed in

HTTP does not remember you between requests. So after a successful sign in, the server gives your browser a token, usually in a cookie, and your browser sends it back with every request.

~~~text
Browser  ->  POST /login  { email, password }
Server   ->  200 OK, Set-Cookie: session=abc123; HttpOnly; Secure; SameSite=Lax
Browser  ->  GET /course   Cookie: session=abc123
~~~

Those cookie flags each block a real attack:

- `HttpOnly`: JavaScript cannot read the cookie, so a script injected into the page cannot steal the session
- `Secure`: only sent over HTTPS, so it cannot be read on a shared network
- `SameSite`: not sent from another site's page, which blocks a whole family of attacks

## What a session is, really

A session token is a long random string that means "the server knows who this is". It is not your password and it does not contain it. Signing out deletes it.

If someone copies your session token, they are you until it expires. That is why you do not paste them into chats, and why sites log you out after a while.

## Better than passwords

- **A password manager**, so every site gets a different long password you never have to remember
- **Two factor authentication**, so a stolen password alone is not enough
- **Magic links and one time codes**, which our classroom app uses, so there is no password to steal in the first place

## Your turn

1. Open DevTools, Application tab, Cookies, on a site you are signed into. Find the session cookie and note its flags. Do not paste its value anywhere.
2. Look up one real data breach and write down how many accounts were affected and whether passwords were hashed.
3. Write in your own words, in three sentences, what happens between typing your password and seeing your dashboard.

## Urdu

سائن ان کا مطلب ہے پہچان، اور اس کے بعد ہر request میں اجازت چیک ہوتی ہے۔

اچھی سائٹ پاس ورڈ محفوظ نہیں کرتی، صرف hash رکھتی ہے جو واپس نہیں بدلا جا سکتا۔

Session cookie پر HttpOnly، Secure اور SameSite لگے ہوں تو کئی حملے خود بخود رک جاتے ہیں۔

## Quiz
### Why do good sites store a hash instead of your password?
- [x] If the database is stolen, the thief does not get usable passwords
- [ ] A hash takes less space, so the database stays small
- [ ] Hashing makes signing in faster than comparing text
> A hash cannot be reversed. With a slow hash and a salt, guessing is expensive and no two users share a hash.

### What does the `HttpOnly` flag on a cookie do?
- [x] Stops JavaScript from reading it
- [ ] Encrypts the cookie
- [ ] Makes the cookie last longer
> If a script gets injected into your page, it cannot read an HttpOnly cookie, so it cannot steal the session.

### What is a session token?
- [x] A random string that tells the server who you already proved you are
- [ ] Your password, encrypted
- [ ] Your email address in a cookie
> It carries no secret about you, but anyone holding it is treated as you until it expires.

# Session 30 · Lab, Karachi Right Now
summary: Combine two real APIs into one page that tells you something useful.
minutes: 14

Everything in World 5 comes together today. You build a live dashboard about your own city.

## The idea

One page that shows what is happening in Karachi right now, using free APIs that need no key.

## The weather API

~~~js
async function getWeather() {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    "?latitude=24.86&longitude=67.01" +
    "&current=temperature_2m,relative_humidity_2m,wind_speed_10m";
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Weather API said ${response.status}`);
  return response.json();
}
~~~

The response looks like this:

~~~json
{
  "current": {
    "time": "2026-09-16T10:00",
    "temperature_2m": 32.4,
    "relative_humidity_2m": 68,
    "wind_speed_10m": 12.6
  }
}
~~~

## The time API

~~~js
async function getTime() {
  const response = await fetch("https://worldtimeapi.org/api/timezone/Asia/Karachi");
  if (!response.ok) throw new Error(`Time API said ${response.status}`);
  return response.json();
}
~~~

## Asking for both at once

~~~js
const [weather, time] = await Promise.all([getWeather(), getTime()]);
~~~

`Promise.all` starts both requests together instead of waiting for the first to finish. Two requests that take 300ms each take 300ms in total, not 600ms.

## Requirements

Your page must have:

1. Current temperature, humidity and wind speed
2. The local time, updating every second
3. A loading state before the data arrives
4. A friendly error state if a request fails, with a retry button
5. A "last updated" time
6. A layout that works on a phone

## Try it offline

In DevTools, Network tab, set throttling to **Offline** and reload. Does your page explain itself, or does it just sit there? Fix whatever it does.

Then set it to **Slow 3G** and watch your loading state do its job.

## Your turn

Build it, deploy it, and send the link. Then answer two questions in writing:

1. What happened when you went offline, before you fixed it?
2. If you added a third API that needed a secret key, where would that call have to happen, and why?

## Urdu

آج دو اصلی API ملا کر ایک صفحہ بنائیں گے جو کراچی کا موسم اور وقت دکھائے۔

Promise.all سے دونوں requests ایک ساتھ چلتی ہیں، اس لیے انتظار کم ہوتا ہے۔

Loading، کامیابی اور ناکامی تینوں حالتیں سنبھالیں، اور offline کر کے بھی ٹیسٹ کریں۔

## Quiz
### What does `Promise.all` do?
- [x] Starts several requests together and waits for all of them
- [ ] Runs requests one after another
- [ ] Retries a failed request
> Running independent requests together turns a sum of waits into the longest single wait.

### Why test with the Network tab set to Offline?
- [x] To see what your page does when a request fails, which is the case beginners forget
- [ ] To measure how fast your page loads without the network
- [ ] To clear the cache so you see the newest version of the page
> The happy path is easy. The offline and slow paths are where real users live.

### Where must a call that needs a secret key happen?
- [x] On your own server, which holds the key and calls the other API for you
- [ ] In the browser, with the key hidden in a variable
- [ ] In the browser, but only over HTTPS
> Anything downloaded by the browser can be read. Hiding a key in a variable hides nothing.

# Project · Live data, honest states
summary: A deployed page built on real APIs that behaves well when things go wrong.
xp: 100

Build and deploy a page that uses at least two real APIs and shows something genuinely useful.

It must handle all four states properly:

1. **Before**: an empty state that tells the user what this page will show them
2. **During**: a loading state, visible on Slow 3G
3. **After**: the data, laid out clearly, working at 360px wide
4. **When it fails**: a message in plain words and a way to try again

Also required:

- All values shown come from the API, none hard coded
- No API keys anywhere in your code, and say in your write up where a key would have to live
- Deployed, with a link
- In Git, with clear commit messages

In your write up, answer this in a few sentences: which parts of this page could a user change in DevTools, and would any of it matter? That question is the whole of World 5 in one line.
