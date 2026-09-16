---
module: World 4 · Logic Caverns
position: 4
summary: Decisions, repetition, and the habit of reading errors instead of fearing them.
outcomes:
  - Make code choose between paths with if, else and comparison
  - Repeat work over a list with loops and array methods
  - Group related data into objects and write functions that use them
  - Read an error message and find the line that caused it
---

# Session 19 · Logic and Conditionals
summary: Making code decide, and the comparison traps that catch everyone.
minutes: 12

Code so far has run straight down the page. Now it starts choosing.

## if and else

~~~js
const xp = 420;

if (xp >= 500) {
  console.log("Level 6");
} else if (xp >= 400) {
  console.log("Level 5");
} else {
  console.log("Keep going");
}
~~~

The first condition that is true wins, and the rest are skipped. Order matters: if you put `xp >= 400` first, nobody ever reaches Level 6.

## Comparing

~~~js
5 === 5      // true, same value and same type
5 === "5"    // false, number is not string
5 !== 3      // true
5 > 3        // true
5 >= 5       // true
~~~

**Always use `===` and `!==`.** The two character versions `==` and `!=` convert types behind your back, and produce results like `0 == ""` being true. Nobody wants that.

## Combining conditions

~~~js
const signedIn = true;
const isTeacher = false;

if (signedIn && isTeacher) { }   // both must be true
if (signedIn || isTeacher) { }   // at least one
if (!signedIn) { }               // not
~~~

## Truthy and falsy

Every value in JavaScript is either "truthy" or "falsy" when used in an if.

Falsy: `false`, `0`, `""`, `null`, `undefined`, `NaN`. Everything else is truthy.

~~~js
const name = "";
if (name) { }        // does not run, empty string is falsy
if (name.length === 0) { }  // clearer about what you mean
~~~

Use the short form for "is there something here", and be explicit when you mean zero or empty.

## A trap worth knowing now

~~~js
const count = 0;
const shown = count || 10;     // 10, because 0 is falsy. Probably a bug.
const better = count ?? 10;    // 0, because ?? only steps in for null and undefined
~~~

`??` is the one you usually want when zero is a real value.

## Guard clauses keep code flat

Instead of nesting:

~~~js
function join(user, portal) {
  if (!user) return "Sign in first";
  if (!portal.isOpen) return "This classroom is closed";
  if (portal.isFull) return "This classroom is full";
  return "Welcome";
}
~~~

Handle the exits first, then the normal path. Code that drifts to the right is code that is hard to read.

## Your turn

Write a function `statusFor(xp, submitted, approved)` that returns:

- "Not started" if nothing was submitted
- "Waiting for review" if submitted but not approved
- "Approved" if approved
- And add the level number to the approved message, where every 100 XP is a level

Use guard clauses. Test it with at least four different sets of inputs and log the results.

## Urdu

if اور else سے کوڈ فیصلہ کرتا ہے۔ جو شرط پہلے سچ ہو، وہی چلتی ہے، اس لیے ترتیب اہم ہے۔

ہمیشہ === استعمال کریں، == نہیں، ورنہ قسمیں خود بخود بدل جاتی ہیں۔

Guard clause کا مطلب ہے کہ پہلے غلط حالتیں نمٹا دیں، پھر اصل کام لکھیں۔

## Quiz
### Why use `===` instead of `==`?
- [x] `==` converts types before comparing, which gives surprising results
- [ ] `===` is faster
- [ ] `==` does not work in modern browsers
> With `==`, values like `0` and `""` compare as equal. `===` compares value and type, which is what you almost always mean.

### `const shown = count || 10;` where count is 0. What is shown?
- [x] 10, because 0 is falsy
- [ ] 0, because 0 is a real value
- [ ] undefined
> This is a common bug when zero is meaningful. Use `??` instead, which only falls back for null and undefined.

### What is a guard clause?
- [x] Handling the failure cases first and returning early
- [ ] A try and catch block
- [ ] A comment that warns other developers
> Early returns keep the main path at the left margin and make each rule easy to read on its own.

# Session 20 · Loops and Arrays
summary: Doing the same thing to every item, without writing it out ten times.
minutes: 14

An array is a list. A loop is how you visit every item in it.

## Making and reading a list

~~~js
const students = ["Ayesha", "Bilal", "Hira"];

console.log(students.length);   // 3
console.log(students[0]);       // Ayesha
console.log(students[students.length - 1]);  // Hira
~~~

## Visiting every item

~~~js
for (const student of students) {
  console.log(student);
}
~~~

`for...of` is the one to reach for. It reads like English: for each student of students.

When you need the position too:

~~~js
students.forEach((student, index) => {
  console.log(`${index + 1}. ${student}`);
});
~~~

## The three array methods you will use forever

~~~js
const xp = [120, 340, 80, 500];

// map: change every item, get a list of the same length
const levels = xp.map((x) => Math.floor(x / 100) + 1);   // [2, 4, 1, 6]

// filter: keep some items, get a shorter list
const strong = xp.filter((x) => x >= 200);               // [340, 500]

// reduce: squash the list into one value
const total = xp.reduce((sum, x) => sum + x, 0);         // 1040
~~~

Say them out loud as: map changes, filter chooses, reduce combines.

## Useful friends

~~~js
students.includes("Hira");                  // true
students.find((s) => s.startsWith("B"));    // "Bilal"
students.some((s) => s.length > 5);         // true if any match
students.every((s) => s.length > 3);        // true if all match
students.sort();                            // careful: changes the original
~~~

## Building a page from a list

This pattern will appear in everything you build:

~~~js
const list = document.getElementById("list");

function render(items) {
  list.textContent = "";
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item;
    list.appendChild(li);
  }
}

render(students);
~~~

## Loops that never end

~~~js
let i = 0;
while (i < 5) {
  console.log(i);
  i = i + 1;     // forget this line and the browser freezes
}
~~~

If your page locks up, an infinite loop is the first suspect. Close the tab and read your loop.

## Your turn

Given a list of student objects:

~~~js
const students = [
  { name: "Ayesha", xp: 420 },
  { name: "Bilal", xp: 180 },
  { name: "Hira", xp: 640 },
];
~~~

1. Use `map` to make a list of names only
2. Use `filter` to find students with 200 XP or more
3. Use `reduce` to get the total XP of the class
4. Find the student with the most XP
5. Render the list into the page, sorted by XP, highest first

## Urdu

Array ایک فہرست ہے اور loop اس کے ہر آئٹم تک پہنچنے کا طریقہ ہے۔

تین اہم طریقے یاد رکھیں: map ہر آئٹم بدلتا ہے، filter کچھ آئٹم چنتا ہے، اور reduce سب کو ایک قیمت میں جوڑ دیتا ہے۔

اگر صفحہ جم جائے تو غالباً loop کبھی ختم ہی نہیں ہو رہا۔

## Quiz
### Which method gives you a shorter list?
- [x] filter
- [ ] map
- [ ] reduce
> map returns a list of the same length, filter returns the items that matched, and reduce returns one value.

### `[1, 2, 3].map((n) => n * 2)` gives you what?
- [x] `[2, 4, 6]`
- [ ] `6`
- [ ] `[1, 2, 3]`
> map runs your function on each item and collects the results.

### Your browser tab freezes when you run your code. What is the most likely cause?
- [x] A loop whose condition never becomes false
- [ ] Too many console.log lines
- [ ] A missing semicolon
> A while loop that never changes its counter will run forever and block the page.

# Session 21 · Lab, Mini Project Sprint
summary: Build one small thing from start to finish, using everything so far.
minutes: 14

Today is a sprint. You pick one project, and you finish it in class.

## The rules

1. Pick one. Do not start two.
2. Finish the smallest version first, then improve it.
3. Ask for help at minute 10 if you are stuck, not minute 60.

## Option A: XP tracker

A page where you can add students, give them XP, and see them ranked.

- An input and a button to add a student
- A button on each student that adds 10 XP
- The list sorted by XP, highest first
- A level shown next to each student, one level per 100 XP
- A total XP for the whole class

## Option B: quiz app

A page that asks questions one at a time.

- An array of question objects: prompt, options, correct index
- Show one question with its options as buttons
- Clicking an option says right or wrong, then moves to the next
- A score at the end, with a "try again" button

## Option C: study timer

A timer for focused work.

- Start, pause and reset buttons
- Counts down from 25 minutes
- Shows minutes and seconds, padded to two digits
- Changes colour in the last minute
- Says "Break time" when it reaches zero

## Starter for the timer, since time handling is fiddly

~~~js
let secondsLeft = 25 * 60;
let timerId = null;

function format(total) {
  const minutes = String(Math.floor(total / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function tick() {
  secondsLeft = secondsLeft - 1;
  render();
  if (secondsLeft <= 0) stop();
}

function start() {
  if (timerId) return;          // do not start twice
  timerId = setInterval(tick, 1000);
}

function stop() {
  clearInterval(timerId);
  timerId = null;
}
~~~

That `if (timerId) return;` line is the bug everyone hits: clicking start twice runs two timers and the clock jumps two seconds at a time.

## Your turn

Finish one option. Then write three sentences: what you built, what took longest, and one thing you would do differently next time.

## Urdu

آج ایک چھوٹا پروجیکٹ شروع سے آخر تک مکمل کرنا ہے۔

ایک ہی آپشن چنیں، پہلے سب سے سادہ شکل مکمل کریں، پھر بہتر بنائیں۔

Timer والے کام میں خیال رکھیں کہ start دو بار دبانے سے دو timer نہ چل پڑیں۔

## Quiz
### Why finish the smallest version first?
- [x] You end the session with something that works, and improvements are optional
- [ ] Smaller programs have fewer bugs, so they need less testing
- [ ] Starting small means you can add features without planning
> Half of a big plan is nothing. All of a small plan is something you can build on.

### In the timer, what does `if (timerId) return;` prevent?
- [x] A second interval starting and making the clock count down twice as fast
- [ ] The countdown going past zero into negative numbers
- [ ] The page reloading and losing the time you had left
> setInterval returns an id. If you call it again without stopping the first, both keep running.

### `String(7).padStart(2, "0")` gives you what?
- [x] "07"
- [ ] "7"
- [ ] "70"
> padStart fills the front of a string until it reaches the length you asked for, which is how clocks stay two digits.

# Session 22 · Functions and Objects
summary: Grouping data that belongs together, and writing functions you can trust.
minutes: 12

## Objects: one thing with several facts

~~~js
const student = {
  name: "Ayesha",
  xp: 420,
  badges: ["First steps"],
  isActive: true,
};

console.log(student.name);       // Ayesha
console.log(student["name"]);    // same thing, useful when the key is in a variable
~~~

Use an object when several values describe one thing. Use an array when you have many of the same kind of thing. A class of students is an array of student objects.

## Changing and adding

~~~js
student.xp = student.xp + 10;
student.level = 5;               // new key, added on the spot
delete student.isActive;
~~~

## Nesting

~~~js
const classroom = {
  name: "Voyagers VAC 01",
  teacher: { name: "Shahabuddin" },
  students: [
    { name: "Ayesha", xp: 420 },
    { name: "Bilal", xp: 180 },
  ],
};

console.log(classroom.teacher.name);        // Shahabuddin
console.log(classroom.students[0].xp);      // 420
console.log(classroom.students.length);     // 2
~~~

This is exactly the shape of the JSON an API sends you. Learn to walk it with dots and brackets and APIs stop being scary.

## Optional chaining

~~~js
console.log(classroom.owner.name);      // crashes if owner is missing
console.log(classroom.owner?.name);     // undefined, no crash
~~~

The `?.` is worth using whenever you are reading data that came from somewhere else.

## Unpacking

~~~js
const { name, xp } = student;
console.log(name, xp);

function describe({ name, xp }) {
  return `${name} has ${xp} XP`;
}
~~~

Naming the pieces you need at the top of a function makes the rest of it read better.

## Functions that do not surprise people

Two habits worth forming now.

**Return a value instead of changing things far away.**

~~~js
// harder to follow: changes something outside itself
function addXp(student) { student.xp += 10; }

// easier: takes input, returns a new value
function withXp(student, amount) {
  return { ...student, xp: student.xp + amount };
}
~~~

`{ ...student }` copies every key of student into a new object. Then `xp:` after it overwrites one.

**Give it one job, and name it after that job.** `withXp` says what you get. `handle` and `process` say nothing.

## Your turn

Build a small library of functions over this data:

~~~js
const classroom = {
  name: "Voyagers",
  students: [
    { name: "Ayesha", xp: 420, submitted: 5 },
    { name: "Bilal", xp: 180, submitted: 2 },
    { name: "Hira", xp: 640, submitted: 7 },
  ],
};
~~~

1. `totalXp(classroom)` returns the sum of all XP
2. `topStudent(classroom)` returns the student object with the most XP
3. `withXp(student, amount)` returns a new student with more XP, without changing the original
4. `summary(classroom)` returns a sentence like "Voyagers: 3 students, 1240 XP, top is Hira"

Prove number 3 by logging the original student after calling it.

## Urdu

Object میں ایک ہی چیز کی کئی معلومات رکھی جاتی ہیں، اور array میں ایک جیسی کئی چیزیں۔

نیسٹڈ object وہی شکل ہے جو API سے JSON میں آتی ہے، اس لیے dot اور bracket سے چلنا سیکھ لیں۔

اچھا فنکشن ان پٹ لیتا ہے اور نئی قیمت واپس کرتا ہے، باہر کی چیزیں چپکے سے نہیں بدلتا۔

## Quiz
### When should you use an object instead of an array?
- [x] When several different facts describe one thing
- [ ] When you have more than ten values
- [ ] When the values are text
> An object holds named facts about one thing. An array holds many things of the same kind.

### What does `classroom.owner?.name` do when `owner` is missing?
- [x] Gives undefined instead of crashing
- [ ] Creates an empty owner
- [ ] Throws an error you must catch
> Optional chaining stops the lookup as soon as it meets null or undefined, which is exactly what you want with data from an API.

### What does `{ ...student, xp: 500 }` produce?
- [x] A new object with all of student's keys, and xp set to 500
- [ ] The same object with xp changed
- [ ] Only the xp key
> The spread copies the keys first, then anything written after it overwrites. The original object is untouched.

# Session 23 · Debugging, Errors Are Clues
summary: Reading an error properly, and a method that finds any bug.
minutes: 12

Beginners see a red error and feel caught out. Experienced developers see a red error and feel relieved, because the computer just told them where to look.

## Read the error, all of it

~~~text
Uncaught TypeError: Cannot read properties of undefined (reading 'name')
    at describe (app.js:14:22)
~~~

That says four things:

1. **TypeError**: you used a value in a way its type does not allow
2. **Cannot read properties of undefined**: the thing before the dot was undefined
3. **reading 'name'**: you asked for `.name`
4. **app.js:14:22**: file app.js, line 14, character 22

So something on line 14 is undefined and you asked for its `name`. You now know more than enough to start.

## The four errors you will meet most

| Message | It usually means |
|---|---|
| `Cannot read properties of undefined` | The thing before the dot does not exist |
| `x is not a function` | You spelled the name wrong, or it is not what you think |
| `Unexpected token` | A bracket, brace or quote is missing |
| `x is not defined` | Typo in a name, or you used it before it existed |

## The method

When something is wrong, work in this order. Do not skip.

1. **Reproduce it.** Exactly what do you click to make it happen, every time?
2. **Read the error.** File and line number.
3. **Look at the values.** `console.log` the things going into that line.
4. **Cut it in half.** Is the value already wrong halfway up? Then the bug is above that point. Repeat.
5. **Change one thing.** Then test. Changing three things means you will not know which fixed it.

## console.log properly

~~~js
console.log("student:", student);          // label it
console.log({ student, xp, level });       // shows names and values together
console.table(students);                   // a real table for arrays
~~~

Labels matter. Ten bare logs in a row tell you nothing.

## Pause time with a breakpoint

In DevTools, Sources tab, click a line number. Reload. The page stops there and you can hover over any variable to see its value. This beats twenty console.log lines.

Or put this in your code:

~~~js
debugger;
~~~

## When you are truly stuck

Explain the problem out loud, line by line, to a person or to a rubber duck. Most of the time you find the bug while explaining, before anyone answers. This is a real technique with a silly name.

## Your turn

Here is broken code. Find all three bugs without running it first, then run it to check.

~~~js
const students = [
  { name: "Ayesha", xp: 420 },
  { name: "Bilal", xp: 180 },
];

function topStudent(list) {
  let top = null;
  for (let i = 0; i <= list.length; i++) {
    if (top = null || list[i].xp > top.xp) {
      top = list[i];
    }
  }
  return top.Name;
}

console.log(topStudent(students));
~~~

Write down each bug, the line, and how you found it.

## Urdu

ایرر پیغام دشمن نہیں ہے، یہ اشارہ ہے۔ اس میں قسم، وجہ، اور فائل کے ساتھ لائن نمبر لکھا ہوتا ہے۔

طریقہ یہ ہے: مسئلہ دہرائیں، ایرر پڑھیں، ویلیوز کو log کریں، مسئلے کو آدھا آدھا کر کے ڈھونڈیں، اور ایک وقت میں ایک ہی چیز بدلیں۔

اٹک جائیں تو مسئلہ بلند آواز میں کسی کو سمجھائیں۔ اکثر وہیں حل مل جاتا ہے۔

## Quiz
### `Cannot read properties of undefined (reading 'name')` means what?
- [x] The value before `.name` was undefined
- [ ] The name key holds undefined
- [ ] The file could not be found
> Something like `student.name` where `student` itself does not exist. Log the thing before the dot.

### Why change only one thing at a time when debugging?
- [x] So you know which change fixed it
- [ ] So the code stays short
- [ ] Because the browser caches changes
> Three changes and a fix tells you nothing, and often hides a second bug.

### What is the fastest way to see the value of a variable at a certain line?
- [x] Set a breakpoint there and hover over it
- [ ] Add twenty console.log lines
- [ ] Refresh the page repeatedly
> A breakpoint pauses the page and lets you inspect everything in scope at that moment.

# Session 24 · Lab, Debugging Dojo
summary: Fix broken programs under time pressure, and build the habit.
minutes: 14

Five broken programs. Fix them in order. Each one hides a different kind of bug.

## Bug 1: the off by one

~~~js
const items = ["a", "b", "c"];
for (let i = 0; i <= items.length; i++) {
  console.log(items[i].toUpperCase());
}
~~~

## Bug 2: the assignment that should be a comparison

~~~js
function isTeacher(role) {
  if (role = "teacher") {
    return true;
  }
  return false;
}
console.log(isTeacher("student"));   // says true. why?
~~~

## Bug 3: the wrong case

~~~js
const student = { name: "Ayesha", xp: 420 };
console.log(`${student.Name} has ${student.XP} XP`);
~~~

## Bug 4: the silent async

~~~js
function getUser() {
  fetch("https://api.github.com/users/octocat")
    .then((r) => r.json())
    .then((data) => data);
}
const user = getUser();
console.log(user.login);   // undefined. why?
~~~

## Bug 5: the shared state

~~~js
let total = 0;

function addToTotal(numbers) {
  for (const n of numbers) total += n;
  return total;
}

console.log(addToTotal([1, 2, 3]));   // 6
console.log(addToTotal([1, 2, 3]));   // 12. why?
~~~

## What each one teaches

1. Lists stop at `length - 1`. Use `<`, not `<=`.
2. `=` assigns, `===` compares. An assignment inside an if is almost always a bug.
3. JavaScript is case sensitive. `Name` is not `name`.
4. `fetch` is asynchronous. The function returns before the answer arrives, and it returns nothing at all.
5. A variable outside the function keeps its value between calls. That is shared state, and it is the source of a whole family of confusing bugs.

## Your turn

Fix all five. For each one write: the symptom, the cause, and the fix, in one line each.

Then take a piece of your own code from an earlier week and find one thing in it that could break with unexpected input. Fix that too.

## Urdu

آج پانچ خراب پروگرام ٹھیک کرنے ہیں، اور ہر ایک میں الگ قسم کی غلطی ہے۔

سب سے عام غلطیاں: لسٹ کی حد سے آگے جانا، = اور === کا فرق، چھوٹے بڑے حروف، async کا انتظار نہ کرنا، اور باہر رکھی ہوئی ویلیو کا بار بار جمع ہوتے رہنا۔

ہر غلطی کے لیے لکھیں: علامت کیا تھی، وجہ کیا تھی، اور حل کیا ہے۔

## Quiz
### `for (let i = 0; i <= items.length; i++)` over three items. What goes wrong?
- [x] The last turn reads item 3, which does not exist, and crashes
- [ ] It skips the first item, because counting starts at zero
- [ ] It runs forever, because length is checked on every turn
> Three items live at 0, 1 and 2. `<=` takes you to 3, which is undefined.

### `if (role = "teacher")` is always true. Why?
- [x] `=` assigns, and the assigned value "teacher" is truthy
- [ ] Because role is a string
- [ ] Because the function returns true anyway
> A single `=` sets the value and the if then tests that value. Any non empty string is truthy.

### Why does `console.log(user.login)` show undefined after calling a fetch function?
- [x] fetch is asynchronous, so the function returned before the data arrived
- [ ] GitHub blocked the request because there was no API key
- [ ] The key is called username on that response, not login
> Asynchronous code finishes later. You need await, or to use the value inside .then, and the function must return its promise.

# Project · The bug hunt report
summary: Find, explain and fix real bugs, including one of your own.
xp: 80

Hand in a short report with four parts.

1. **The five dojo bugs.** For each: symptom, cause, fix. One or two lines each.
2. **One bug from your own earlier project.** What input broke it, and what you changed.
3. **A debugging story.** One bug from this term that took you longest. How you found it in the end. What you would try first next time.
4. **A defensive fix.** Take one function you wrote and make it safe against bad input: missing value, empty list, wrong type. Show the before and after.

Aim for clear thinking rather than long writing. Half a page is enough if the thinking is right.
