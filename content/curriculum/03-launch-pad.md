---
module: World 3 · Launch Pad
position: 3
summary: JavaScript makes your page do things, Git keeps your work safe, and deploy day puts it online.
outcomes:
  - Store values in variables and change what is on the page with JavaScript
  - Respond to a click and write a function that does one job well
  - Save your work in Git and push it to GitHub
  - Put a site online at a real address that anyone can open
---

# Session 13 · JavaScript I, The Page Comes Alive
summary: Variables, types, and changing the page from code.
minutes: 14

HTML is the structure. CSS is the look. JavaScript is what makes a page respond.

## Where to write it

~~~html
<script src="app.js"></script>
~~~

Put that just before `</body>`, so the page exists before your code runs.

## Say something

~~~js
console.log("Hello from JavaScript");
~~~

Open the Console tab in DevTools. There it is. `console.log` is the tool you will use more than any other this term.

## Variables: boxes with names

~~~js
let score = 0;
const name = "Ayesha";
~~~

- `const` for a value that will not be reassigned. Use this by default.
- `let` for a value that will change.
- Never use `var`. It is the old way and it behaves surprisingly.

## The types you need

~~~js
const title = "Voyagers";     // string, text in quotes
const xp = 420;               // number
const passed = true;          // boolean, true or false
const badges = ["a", "b"];    // array, a list
const user = { name: "Ayesha", xp: 420 };  // object, keys and values
let nothing = null;           // deliberately empty
~~~

An object is the same shape as the JSON you read in World 1. That is not a coincidence. JSON was designed to look like this.

## Reading and writing values

~~~js
console.log(user.name);        // Ayesha
console.log(badges[0]);        // a, lists start at 0
console.log(badges.length);    // 2

user.xp = user.xp + 10;        // now 430
badges.push("c");              // now three items
~~~

## Changing the page

~~~html
<h1 id="greeting">Hello</h1>
<p id="count">0</p>
~~~

~~~js
const greeting = document.getElementById("greeting");
greeting.textContent = "Hello Ayesha";

const count = document.getElementById("count");
count.textContent = 5;
~~~

`document` is the page. `getElementById` finds one element. `textContent` sets its text.

Use `textContent`, not `innerHTML`. `innerHTML` will happily run code that came from a user, which is how a lot of sites get attacked. We will come back to this properly in World 6.

## Joining text and values

~~~js
const player = "Ayesha";
const points = 420;
greeting.textContent = `${player} has ${points} XP`;
~~~

Those are backticks, not quotes. Anything inside `${ }` is evaluated and dropped into the text.

## Your turn

Add a small script to your page that:

1. Stores your name in a `const`
2. Stores a number in a `let`
3. Writes a sentence into an existing element using both, with a template string
4. Logs the object `{ name, xp }` to the console

Then, in the console, change the value and run the line again. Watch the page change without a reload.

## Urdu

JavaScript صفحے کو حرکت دیتا ہے۔ HTML ڈھانچہ ہے، CSS شکل ہے، اور JavaScript عمل ہے۔

قیمتیں رکھنے کے لیے const اور let استعمال کریں۔ var نہ لکھیں۔

document.getElementById سے عنصر ملتا ہے اور textContent سے اس کا متن بدلا جاتا ہے۔

## Quiz
### Which keyword should you use by default for a value?
- [x] const
- [ ] let
- [ ] var
> Use const unless you know the value will be reassigned, then use let. var behaves in surprising ways and is not needed.

### What does `badges[0]` give you?
- [x] The first item in the list
- [ ] The number of items
- [ ] The last item
> Lists are counted from 0, so the first item is at index 0 and the last is at `length - 1`.

### Why prefer `textContent` over `innerHTML`?
- [x] innerHTML can run code that came from a user
- [ ] textContent is faster to type
- [ ] innerHTML does not work on modern browsers
> If a user's text ever reaches innerHTML, their text can become code on your page. That attack is called XSS and we cover it in World 6.

# Session 14 · JavaScript II, Events and Functions
summary: Doing something when the user acts, and packaging work into functions.
minutes: 14

A page that only runs once is a poster. Events are what make it an application.

## Listening for a click

~~~html
<button id="add">Add 10 XP</button>
<p id="score">0</p>
~~~

~~~js
const button = document.getElementById("add");
const score = document.getElementById("score");
let xp = 0;

button.addEventListener("click", () => {
  xp = xp + 10;
  score.textContent = xp;
});
~~~

Read it out loud: on the button, listen for "click", and when it happens, run this.

## Other events you will use

~~~js
input.addEventListener("input", () => { /* every keystroke */ });
form.addEventListener("submit", (event) => {
  event.preventDefault();   // stop the page reloading
  /* handle it yourself */
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { /* close something */ }
});
~~~

`event.preventDefault()` on a form submit is one you will need constantly. Without it the browser reloads the page and your code never finishes.

## Functions: naming a job

~~~js
function addXp(current, amount) {
  return current + amount;
}

xp = addXp(xp, 10);
~~~

- `addXp` is the name.
- `current` and `amount` are inputs.
- `return` sends a value back.

A function should do one job, and its name should say what that job is. If you cannot name it in two or three words, it is probably doing two things.

## The arrow form

~~~js
const addXp = (current, amount) => current + amount;
~~~

Same thing, shorter. With one expression and no braces, the value is returned automatically. You will see both forms everywhere.

## A rule worth keeping

Functions that just calculate something, and do not touch the page, are easy to test and easy to trust.

~~~js
// easy to check: same inputs, same answer, no surprises
function levelFor(xp) {
  return Math.floor(xp / 100) + 1;
}

// this one touches the page, so keep it small
function render() {
  score.textContent = `${xp} XP, level ${levelFor(xp)}`;
}
~~~

Keep the thinking separate from the drawing. Our own classroom app is built this way: the rules about when a class is "live" are one small file with no page code in it at all.

## Your turn

Build a counter on your page:

1. A button that adds 10 XP
2. A button that resets to 0
3. A paragraph showing the XP and the level, where every 100 XP is one level
4. A `levelFor(xp)` function that does the level maths and nothing else
5. A `render()` function that is the only place that touches the page

Test it: click add ten times and check the level says 2.

## Urdu

Event کا مطلب ہے کہ صارف کچھ کرے اور آپ کا کوڈ جواب دے، جیسے کلک یا ٹائپنگ۔

addEventListener سے آپ سنتے ہیں کہ کب کیا ہوا، اور فنکشن میں طے کرتے ہیں کہ پھر کیا کرنا ہے۔

فنکشن کو ایک ہی کام دیں اور نام ایسا رکھیں جو کام بتا دے۔ حساب اور صفحے کی تبدیلی الگ رکھیں۔

## Quiz
### What does `event.preventDefault()` do on a form submit?
- [x] Stops the browser reloading the page so your code can handle it
- [ ] Stops the user submitting the form
- [ ] Clears the form fields
> Without it the browser does its default thing, which is a full page reload, and your JavaScript never finishes.

### What should one function do?
- [x] One job, with a name that says what that job is
- [ ] As much as possible, to save typing
- [ ] Only maths
> Small, well named functions are the difference between code you can fix in a year and code you rewrite.

### Why keep calculation separate from code that changes the page?
- [x] Calculations are easy to test and trust when nothing else is mixed in
- [ ] Calculations run faster that way
- [ ] The browser requires it
> A function that takes inputs and returns an answer can be checked. A function that also redraws the screen is much harder to check.

# Session 15 · Lab, Widget Workshop
summary: Build three small interactive pieces, start to finish.
minutes: 14

Three widgets. Each one is small. Together they cover most of what you will do with JavaScript on a page.

## Widget 1: a theme toggle

~~~html
<button id="theme">Dark mode</button>
~~~

~~~js
const themeButton = document.getElementById("theme");

themeButton.addEventListener("click", () => {
  const dark = document.body.classList.toggle("dark");
  themeButton.textContent = dark ? "Light mode" : "Dark mode";
});
~~~

~~~css
body.dark { background: #202124; color: #e8eaed; }
~~~

`classList.toggle` adds the class if it is missing and removes it if it is there, and tells you which it did.

## Widget 2: a live character counter

~~~html
<textarea id="note" maxlength="200"></textarea>
<p id="left">200 left</p>
~~~

~~~js
const note = document.getElementById("note");
const left = document.getElementById("left");

note.addEventListener("input", () => {
  const remaining = 200 - note.value.length;
  left.textContent = `${remaining} left`;
  left.style.color = remaining < 20 ? "#d93025" : "";
});
~~~

Notice `note.value`, not `note.textContent`. Form fields keep what the user typed in `value`.

## Widget 3: a to do list

~~~html
<form id="todo-form">
  <input id="todo-input" placeholder="What needs doing?" />
  <button type="submit">Add</button>
</form>
<ul id="todo-list"></ul>
~~~

~~~js
const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const list = document.getElementById("todo-list");
const items = [];

function render() {
  list.textContent = "";
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item;
    list.appendChild(li);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  items.push(text);
  input.value = "";
  render();
});
~~~

This is the shape of nearly every app you will ever write: keep the data in one place, and have one `render()` that draws it. When the data changes, call render. Do not edit the page in ten different places.

## Your turn

Build all three widgets on one page. Then add one thing of your own choosing to the to do list, for example:

- A count of how many items there are
- A button on each item that removes it
- Empty state text when the list has nothing in it

## Urdu

آج تین چھوٹے widgets بنائیں گے: تھیم بدلنے کا بٹن، حروف گننے والا counter، اور ایک to do list۔

اہم اصول: ڈیٹا ایک جگہ رکھیں اور ایک render فنکشن بنائیں جو اسے صفحے پر دکھائے۔

فارم کی ویلیو value سے ملتی ہے، textContent سے نہیں۔

## Quiz
### How do you read what a user typed into an `<input>`?
- [x] `input.value`
- [ ] `input.textContent`
- [ ] `input.innerHTML`
> Form fields keep the current text in `value`. textContent would give you what is written between the tags, which for an input is nothing.

### Why keep the data in an array and have one `render()` function?
- [x] There is one place that draws, so the page and the data cannot drift apart
- [ ] It uses less memory
- [ ] Arrays are faster than the page
> Updating the page in many places is how you end up with a screen that disagrees with your data.

### What does `classList.toggle("dark")` do?
- [x] Adds the class if it is missing, removes it if it is there
- [ ] Adds the class the first time and does nothing after that
- [ ] Rewrites the CSS file so the change survives a reload
> It also returns true or false so you can tell which one happened, which is useful for changing the button text.

# Session 16 · Git and GitHub, Save Points
summary: Save your work properly, see what changed, and put it somewhere safe.
minutes: 12

Git is a save point system for code. GitHub is a place to keep those save points online.

Without Git, your options when something breaks are "undo a lot" and "start again". With Git you can go back to any point you saved.

## Set it up once

~~~text
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
~~~

## Start a repo

Inside your project folder:

~~~text
git init
git status
~~~

`git status` is the command you run constantly. It tells you what changed and what is about to be saved.

## The three step save

~~~text
git add .
git commit -m "Add profile page with flexbox header"
~~~

- `add` chooses what goes in this save point.
- `commit` makes the save point, with a message.

Write messages that say what changed and why. "fix" and "update" tell your future self nothing. "Fix header overlapping on small screens" tells them everything.

## Look back

~~~text
git log --oneline
git diff
~~~

`log` lists your save points. `diff` shows what you have changed since the last one.

## Put it on GitHub

Create an empty repository on GitHub, then:

~~~text
git remote add origin https://github.com/yourname/your-repo.git
git branch -M main
git push -u origin main
~~~

After that, `git push` is enough.

## Things not to commit

Create a file called `.gitignore`:

~~~text
node_modules/
.env
.env.local
.DS_Store
~~~

**Never commit a file with passwords or API keys in it.** Once a key is pushed to GitHub it should be treated as public, even if you delete it a minute later. People run bots that scan for exactly this.

## Your turn

1. Put your profile page project under Git
2. Make at least three commits with clear messages
3. Push it to GitHub
4. Send me the link to your repository
5. Run `git log --oneline` and paste the output into your submission

## Urdu

Git آپ کے کام کے save points بناتا ہے اور GitHub انہیں آن لائن محفوظ رکھتا ہے۔

ترتیب یاد رکھیں: git status، git add، git commit، اور پھر git push۔

commit کا پیغام صاف لکھیں کہ کیا بدلا۔ اور پاس ورڈ یا API key کبھی commit نہ کریں۔

## Quiz
### What does `git commit` do?
- [x] Makes a save point out of the changes you added, with a message
- [ ] Uploads your code to GitHub
- [ ] Deletes your old work
> Commit saves locally. Push is the separate step that sends commits to GitHub.

### Which of these should never be committed?
- [x] A file containing an API key
- [x] The node_modules folder
- [ ] Your HTML files
- [ ] Your .gitignore file
> Secrets must stay out of the repository, and node_modules can be rebuilt from your package file at any time.

### You wrote the commit message "update". Why is that a problem?
- [x] Later, nobody can tell what changed without reading the whole diff
- [ ] Git refuses messages shorter than ten characters
- [ ] Short messages make the repository slower to clone
> The message is a note to your future self. Say what changed and why.

# Session 17 · Deploy Day
summary: Put your site on the real internet, at an address you can share.
minutes: 12

Today your work stops being a file on your laptop and becomes a website anyone can open.

## What deploying means

Right now your page opens from a path like `C:/Users/you/project/index.html`. Only you can see it.

Deploying means putting those files on a server with a public address, so that when someone's browser asks for it, the server answers. Exactly the request and response from World 1.

## The easiest route: GitHub Pages

If your project is already on GitHub:

1. Open your repository on GitHub
2. Settings, then Pages
3. Under Source, pick your `main` branch and the root folder
4. Save, wait a minute, and refresh

You get an address like `https://yourname.github.io/your-repo/`.

## The other easy route: Vercel or Netlify

1. Sign in with GitHub
2. Import the repository
3. Deploy

Both give you a free address, and they redeploy automatically every time you push. That last part is the important one: after this, `git push` is also "publish".

## Things that break on the first deploy

**Capital letters in file names.** Your laptop probably does not care whether the file is `Style.css` or `style.css`. The server does. If the page looks unstyled online but fine locally, this is almost always why.

**Paths that start with a slash.** `/style.css` means the root of the site. On GitHub Pages your site is in a subfolder, so it will not be there. Use `style.css` instead.

**Files you never committed.** If it works locally and 404s online, run `git status` and check the file was actually committed.

## Check it properly

Open your live address on your phone, on mobile data, not your home wifi. That is the real test. Ask a friend to open it too.

## Your turn

1. Deploy your page and get a public address
2. Open it on a phone
3. Fix anything that is broken online but fine locally, and write down what it was
4. Share the link in class

## Urdu

Deploy کرنے کا مطلب ہے کہ آپ کی فائلیں ایک سرور پر چلی جائیں اور ہر کوئی انہیں کھول سکے۔

GitHub Pages یا Vercel سے یہ مفت ہو جاتا ہے، اور پھر ہر git push کے بعد سائٹ خود اپڈیٹ ہوتی ہے۔

عام مسئلہ: فائل کے نام میں بڑے چھوٹے حروف کا فرق، اور وہ فائلیں جو commit ہی نہیں ہوئیں۔

## Quiz
### Your site looks unstyled online but fine on your laptop. What is the most likely cause?
- [x] The file name case does not match what the HTML asks for
- [ ] The server does not support CSS
- [ ] The CSS file is too large
> Windows treats Style.css and style.css as the same file. Linux servers do not.

### After connecting GitHub to Vercel, what happens when you push?
- [x] The site redeploys automatically with your new code
- [ ] Nothing until you upload the files again
- [ ] Your repository becomes private
> That automatic redeploy is why we connect them. Publishing becomes part of saving.

### What is the best way to test a deployed site?
- [x] Open the public address on a phone, on mobile data
- [ ] Open the local file again
- [ ] Check it in the same browser tab you built it in
> Your own machine and browser cache hide problems. A different device on a different network shows the truth.

# Session 18 · Lab, Polish and Peer Review
summary: Read someone else's code kindly and usefully, and fix your own with fresh eyes.
minutes: 12

Reading code is a skill you can practise. Today you practise it on each other's work.

## How to review well

Three rules.

**Be specific.** "The header looks off" helps nobody. "The header text touches the left edge on my phone, there is no padding" can be fixed in one line.

**Say what works.** If someone found a neat way to do something, say so. Reviews that are only criticism make people defensive and stop them sharing early.

**Ask instead of telling.** "What happens if the list is empty?" teaches more than "you forgot the empty state".

## The checklist

Go through the page you are reviewing and check each item.

**Structure**
- One `<h1>` per page?
- Headings in order, with no levels skipped?
- Lists as real `<ul>` or `<ol>`?
- Buttons as real `<button>` elements?

**Images and links**
- Does every image have alt text that describes it?
- Does every link go somewhere real?

**Phone**
- At 360px wide, does anything scroll sideways?
- Is any text smaller than 14px?
- Is any tap target smaller than about 40px?

**Code**
- Any leftover `console.log`?
- Any copy pasted block that appears three times?
- Does any name lie about what it holds, like `data2`?

**The empty and the ugly cases**
- What does the page look like with no items?
- What happens with a very long name that does not fit?

## Your turn

1. Review one classmate's project against the checklist and send them your notes
2. Read the notes you receive, without replying defensively
3. Fix the three most important items
4. Write down one thing you learned from reading someone else's code

## Urdu

آج ہم ایک دوسرے کے کوڈ کا جائزہ لیں گے۔

اصول: بات مخصوص ہو، اچھی چیز کی تعریف بھی کریں، اور بتانے کے بجائے سوال پوچھیں۔

چیک لسٹ میں ڈھانچہ، تصاویر کا alt، فون پر شکل، اور خالی حالت شامل ہے۔

## Quiz
### Which review comment is most useful?
- [x] "On a 360px screen the header text touches the left edge, it needs padding"
- [ ] "The header looks off, maybe try a different layout"
- [ ] "Looks fine to me, I would not change anything here"
> A specific comment names where, what and on which screen, so it can be fixed without a conversation.

### Why check the empty state of a list?
- [x] Most bugs live in the cases nobody demonstrated
- [ ] Empty lists are slow
- [ ] It is required by HTML
> Everyone tests with three items. The blank screen on day one is what a new user actually sees.

### What should you do with review notes you disagree with?
- [x] Read them fully, ask what they saw, then decide
- [ ] Ignore them
- [ ] Change everything immediately
> A review is information, not an order. The useful move is to understand what the reviewer saw before deciding.

# Project · Ship something real
summary: A live site, in Git, reviewed by a classmate, and fixed after the review.
xp: 100

Take the page you built in World 2 and finish the job properly.

Hand in all of these:

1. **A live address** anyone can open, working on a phone
2. **A GitHub repository link**, with at least five commits and clear messages
3. **The review you gave** to a classmate, in writing
4. **A list of what you changed** after your own review, with at least three items
5. **One deploy problem you hit** and how you fixed it

Your site must pass the checklist from Session 18: correct structure, alt text on images, no sideways scrolling at 360px, no leftover console.log.

This is the first thing in the course you can show someone outside the class. Make it something you would be happy to send to a friend.
