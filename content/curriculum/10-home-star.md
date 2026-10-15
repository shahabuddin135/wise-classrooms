---
module: World 10 · Home Star
position: 10
summary: Six weeks to build, test and present the project you will be judged on and proud of.
outcomes:
  - Break a project into tasks you can finish in one sitting
  - Keep a project moving when a part of it does not work
  - Test your own work the way a stranger would use it
  - Present what you built in five minutes, clearly, with a live demo
---

# Session 43 · Capstone Kickoff
summary: From spec to a plan you can actually work through, week by week.
minutes: 12

You have a spec. Now you need a plan, which is a different thing. A spec says what. A plan says in what order, and by when.

## Cut it into sittings

A task should be something you can finish in one sitting of about an hour. If you cannot, it is not a task yet, it is a heading.

~~~text
Too big:   "Build the agent"
Better:    "Make the model call work from the server with one hard coded question"
           "Add a text box and send the real question"
           "Add list_tasks and see the model call it"
           "Handle the case where the model asks for an unknown tool"
~~~

Four tasks you can finish beats one task you can only be partly through.

## The order that works

Build the risky part first. Not the easy part, and not the pretty part.

For most projects here, the order is:

1. **The thinnest end to end path.** Ugly page, one hard coded input, one model call, answer on screen. If this does not work, nothing else matters.
2. **Real data.** Replace the hard coded input with the real thing.
3. **The second tool or the second feature.**
4. **Failure handling.** Offline, empty, too long, API down.
5. **Looks.** Spacing, type, colour, phone layout.
6. **Polish.** Empty states, loading states, small wording fixes.

Beginners do 5 first because it feels like progress you can see. Then they find out in week five that the model call does not work the way they assumed.

## The six week shape

~~~text
Week 1  thinnest path working end to end
Week 2  real data in, first tool
Week 3  second feature, failure handling
Week 4  the hard bit that you have been avoiding
Week 5  testing with real people, fixing what they hit
Week 6  polish, slides, rehearse the demo
~~~

Notice week 6 has no building in it. That is deliberate and it is the week people always steal from. Do not.

## Keep a working version at all times

Commit often. Once a day at minimum, and before you try anything risky. If today's experiment fails, `git checkout` gets you back to a version that worked.

Deploy early, in week 1, even when it is ugly. A project that has been deployed once deploys easily. A project deployed for the first time on demo day does not.

## Your turn

1. Turn your spec into a task list, each one an hour or less
2. Order them so the riskiest thing is in week 1
3. Put them in a simple board or a checklist, wherever you will actually look
4. Deploy whatever you have today, however rough
5. Write down your week 4 hard bit now, so you cannot pretend later that you did not see it coming

## Urdu

Spec بتاتا ہے کہ کیا بنانا ہے، اور منصوبہ بتاتا ہے کہ کس ترتیب سے۔

کام کو ایسے ٹکڑوں میں بانٹیں جو ایک بیٹھک میں مکمل ہو جائیں، اور سب سے مشکل حصہ پہلے ہفتے میں کریں۔

پہلے ہفتے ہی deploy کر دیں، چاہے شکل خراب ہو۔ اور ہر دن commit کریں تاکہ کام محفوظ رہے۔

## Quiz
### What should you build first?
- [x] The thinnest path from input to answer, even if it looks bad
- [ ] The design, so it looks right from the start
- [ ] The hardest feature, perfectly
> Getting the whole path working proves your assumptions early, while there is still time to change them.

### Why deploy in week 1?
- [x] The first deploy always has problems, and you want them now rather than on demo day
- [ ] So you can tell people it is finished while you keep working
- [ ] Because marking starts in week one and needs a live link
> Case sensitive filenames, missing files, wrong paths. Better to meet them in week 1 with no audience.

### How big should one task be?
- [x] Something you can finish in about an hour
- [ ] One whole feature
- [ ] One week of work
> Tasks you can finish give you a sense of movement and a safe point to stop at.

# Session 44 · Build Sprint 1
summary: Heads down building, with help on hand and a checkpoint at the end.
minutes: 14

This is a working session. The class is quiet, you build, and I come round.

## Before you start, five minutes

Write down on paper:

1. The one thing that must work by the end of today
2. The first three tasks towards it
3. What you will do if task one is still broken after 30 minutes

That third line is the one that saves the session. The answer is usually "ask", and having decided it in advance makes asking easier.

## While you work

**Commit every time something works.** Not at the end.

**Keep a list of small problems you notice.** Do not stop to fix them. Write them down and keep going. Interrupting yourself is more expensive than the bug.

**When you are stuck for 15 minutes, change what you are doing.** Read the error again from the top. Log the values going in. Try the smallest possible version of the same thing. If none of that works, ask.

## What I will ask you when I come round

- Show me it working
- What are you working on right now
- What is the next thing after this
- What is blocking you

If you cannot answer the second one in a sentence, you have drifted. Go back to your list.

## A checkpoint at the end

In the last fifteen minutes, everyone shows one thing to the person next to them, working, on screen. Not a plan, not a description. Something that runs.

If you have nothing to show, that is information, not a failure. It means the first task was too big, and we cut it together.

## Your turn

By the end of today:

1. Something runs end to end, even with fake data
2. It is committed and pushed
3. It is deployed, even if it is ugly
4. You have shown it to one other person

Then write two lines: what works now, and what is next.

## Urdu

آج کی کلاس میں صرف کام ہوگا۔ شروع میں پانچ منٹ میں لکھ لیں کہ آج کیا مکمل کرنا ہے۔

ہر بار جب کوئی چیز چلنے لگے، commit کر دیں۔ چھوٹے مسائل لکھ لیں مگر ابھی نہ ٹھیک کریں۔

پندرہ منٹ اٹکنے کے بعد طریقہ بدلیں، اور پھر بھی نہ چلے تو پوچھ لیں۔

## Quiz
### You have been stuck on the same error for 30 minutes. What is the plan?
- [x] Ask, because you decided in advance that this is when you ask
- [ ] Keep going, it will break eventually
- [ ] Switch to a different feature and leave it broken
> Deciding the rule before the session removes the awkwardness of asking in the moment.

### You notice three small bugs while building a feature. What do you do?
- [x] Write them on a list and carry on with the feature
- [ ] Fix them immediately
- [ ] Ignore them completely
> Context switching is expensive. The list means nothing is lost and you still finish what you started.

### Why show your work to someone at the end of the session?
- [x] Working code on screen is the only honest measure of progress
- [ ] To compare marks
- [ ] Because the teacher cannot check everyone
> "Nearly working" hides a lot. Something that runs tells you exactly where you are.

# Session 45 · Lab, The Long Push
summary: The middle of a project, where it stops being fun and gets finished anyway.
minutes: 14

Every project has this week. The new idea excitement is gone, the end is not in sight, and one part is still broken. This is normal, and getting through it is a skill.

## Three things that are probably true right now

**One part is harder than you thought.** Usually the AI part, or the data part. That is where your attention should go, not into more polish elsewhere.

**Your scope has quietly grown.** Reread your spec's "not in v1" list. Have you started any of it? Stop.

**You have some broken windows.** Small things you meant to fix. They add up, and they make the whole project feel worse to work on than it is.

## The mid project reset, twenty minutes

Do this now, on paper.

1. **What works today?** Write the list. It is longer than it feels.
2. **What is left?** Write it all down, everything.
3. **Cut that list by a third.** Ask of each item: if this is missing on demo day, does anyone notice?
4. **Pick the one risky thing** and put it next.
5. **Fix three broken windows.** Small annoying things. It is worth the hour for how it feels afterwards.

## When the hard part will not work

**Make it smaller.** Can you do it for one item instead of all items? One file type instead of five?

**Fake it, in a way you can replace.** A function that returns a hard coded answer lets everything around it be built and tested. Replace it later, or do not, and say so honestly in your demo.

**Change the shape.** If the model cannot reliably produce your format, can the user pick from three options it produced instead? Many hard AI problems become easy when a human picks at the end.

**Ask, with detail.** What you tried, what happened, what you expected. That question gets a real answer in minutes.

## What finished actually looks like

Finished is not "everything I imagined". Finished is:

- The main path works, every time, in front of someone else
- The obvious failures are handled
- It is deployed and someone else has opened it
- You can explain every part of it

That is a strong project. Anything past that is a bonus.

## Your turn

1. Do the twenty minute reset in writing
2. Cut your remaining list by a third and show me what you cut
3. Spend the rest of the session on the one risky thing
4. Write down your honest answer: is this project on track for demo day, yes or no, and if no, what are you cutting

## Urdu

ہر پروجیکٹ کے بیچ میں ایک مشکل ہفتہ آتا ہے۔ یہ معمول کی بات ہے۔

بیس منٹ کا ری سیٹ کریں: کیا چل رہا ہے، کیا باقی ہے، باقی فہرست کا ایک تہائی کاٹ دیں، اور مشکل حصہ اگلا رکھیں۔

مشکل حصہ نہ چلے تو اسے چھوٹا کریں، یا عارضی طور پر سادہ جواب رکھ کر باقی کام مکمل کریں۔

## Quiz
### Your scope has grown since the spec. What should you do?
- [x] Reread the "not in v1" list and stop anything on it
- [ ] Update the spec to include the new features
- [ ] Keep going, more features is better
> The list existed for this exact moment. A finished small project beats an unfinished larger one, every time.

### The hard part still does not work in week 4. What is a reasonable move?
- [x] Make it smaller, or fake it behind a function you can replace later
- [ ] Remove the whole project and start something new
- [ ] Leave it broken and hope
> Shrinking the problem or isolating it keeps everything else moving, and it is honest as long as you say so.

### What counts as finished?
- [x] The main path works in front of someone else, failures are handled, it is deployed, and you can explain it
- [ ] Everything you originally imagined is built
- [ ] It looks impressive in screenshots
> That definition is achievable and it is what a demo actually tests.

# Session 46 · Build Sprint 2 and Testing
summary: Test it the way a stranger would, then fix what they broke.
minutes: 14

Your project works when you use it, because you use it the way you built it. Today someone else uses it.

## Test yourself first, properly

Go through this list on your own project before anyone else sees it.

**The empty cases.** First visit, nothing added, no data, no results found. What does the screen say? "No tasks yet. Add your first one above" is good. A blank rectangle is not.

**The too much cases.** A 500 character title. 200 items. A word with no spaces that is longer than the screen. Does the layout hold?

**The wrong cases.** Numbers where text is expected. Text where numbers are expected. An empty submit. A date in the past. Emoji.

**The slow and broken cases.** DevTools, Network, Slow 3G. Then Offline. Does your loading state show? Does your error message make sense?

**The other device case.** Open it on a phone. Actually on a phone, not just the phone view. Tap everything with a thumb.

**The other person case.** Sign out, or open a private window. Does it still work for someone who is not you?

## Then hand it to someone

Give your project to a classmate with one instruction: **"Do the main thing this is for."** Then be quiet.

Do not explain. Do not point. Do not say "you just have to click there". Watch, and write down every place they hesitate.

Hesitation is data. Every pause is a place where your interface did not explain itself.

## Write down what you see, not what you feel

~~~text
Tester 1
  - Looked for a submit button for 8 seconds, it was below the fold
  - Typed a date as "next Friday", the field wanted YYYY-MM-DD
  - Did not notice the answer appeared, because it appeared below the screen
  - Asked "is it loading or did it break?" at 3 seconds
~~~

Four real fixes, from four minutes of watching.

## Fix in this order

1. **Things that lose work.** Anything where a user's input disappears.
2. **Things that block the main path.** They could not do the one thing.
3. **Things that confuse.** Hesitations, wrong guesses.
4. **Things that annoy.** Small friction.

## Your turn

1. Run the full self test list and write down what you found
2. Watch two classmates use your project, in silence
3. Write down every hesitation
4. Fix everything in categories 1 and 2 today
5. Then watch one more person use it

## Urdu

آپ کا پروجیکٹ آپ کے ہاتھ میں اس لیے چلتا ہے کہ آپ اسے اپنے طریقے سے استعمال کرتے ہیں۔

پہلے خود خالی، بہت زیادہ، غلط، سست اور آف لائن حالتیں چیک کریں، پھر موبائل پر دیکھیں۔

پھر کسی ساتھی کو دیں اور خاموش رہیں۔ جہاں وہ رکے، وہیں آپ کا انٹرفیس سمجھا نہیں پایا۔

## Quiz
### Why stay silent while someone tests your project?
- [x] Every hesitation shows where the interface fails to explain itself
- [ ] To see if they are paying attention
- [ ] Because talking is against the rules
> The moment you explain, you have fixed the problem for that one person and learned nothing.

### Which bug should be fixed first?
- [x] One where the user's typed work disappears
- [ ] A colour that looks slightly off
- [ ] A missing hover effect
> Losing someone's work is the worst thing software can do. Everything else can wait.

### What does a good empty state do?
- [x] Says what this screen is for and what to do first
- [ ] Shows nothing, to keep it clean
- [ ] Shows example data as if it were real
> A blank screen on first use is the most common missed case, and it is the first thing every new user sees.

# Session 47 · Dress Rehearsal
summary: Practise the demo, out loud, with the clock running.
minutes: 12

A good project badly presented looks like a weak project. Five minutes of structure fixes that.

## The five minute shape

**0:00 to 0:30, the problem.** One sentence about who has it and what they do now. No technology yet.

> "Students in my class keep missing deadlines because they are written in three different places."

**0:30 to 3:00, the demo.** Live, doing the main thing, start to finish. Not slides of screenshots. The real thing.

**3:00 to 4:00, how it works.** The path: browser, server, model, tool, back. One diagram is enough. Say where the key lives and where the checks happen.

**4:00 to 4:30, honest limits.** What it does not do, what broke, what you would do next. This section earns more respect than anything else in the talk.

**4:30 to 5:00, what you learned.** One technical thing and one thing about how you work.

## Rules for the demo part

**Use prepared data.** Have the accounts and the content already in place. Nobody wants to watch you type a paragraph.

**Have a backup.** A short screen recording of the main path. If the wifi fails, you show the recording and keep talking. This has saved more demos than any other single piece of advice.

**Do not apologise.** Not "sorry, this bit is rough", not "I ran out of time". Show what works with a straight face and put the gaps in your limits section, where they sound like judgement rather than failure.

**Do not read from your slides.** Look at the room.

## Questions you will be asked

Prepare an answer for each of these.

- What happens if the model returns something wrong?
- Where is your API key?
- What would break if a hundred people used this at once?
- Which part took longest and why?
- What would you build next?
- Show me a piece of code and explain it

That last one is the one people do not prepare for. Pick two files you know completely and be ready to walk through them.

## Rehearse properly

Out loud, standing, with a timer, at least three times. Out loud is not the same as in your head. You will find the sentences that do not work only when you hear yourself say them.

## Your turn

1. Write your five sections on one page of notes, as bullets, not a script
2. Record your backup video of the main path today
3. Rehearse three times with a timer and note your length each time
4. Do it once for a classmate and ask them for one thing to change
5. Prepare your answer to "show me a piece of code and explain it"

## Urdu

اچھا پروجیکٹ بھی خراب پیش ہو تو کمزور لگتا ہے۔ پانچ منٹ کا ڈھانچہ یاد رکھیں۔

مسئلہ، لائیو ڈیمو، یہ کیسے کام کرتا ہے، ایمانداری سے حدود، اور آخر میں آپ نے کیا سیکھا۔

ڈیمو کی ویڈیو پہلے سے ریکارڈ کر لیں تاکہ انٹرنیٹ خراب ہو تو کام چلتا رہے۔ اور معذرت کرنے کے بجائے جو چل رہا ہے وہ اعتماد سے دکھائیں۔

## Quiz
### Why record a backup video of your demo?
- [x] If the network or the API fails live, you can keep going
- [ ] To avoid demoing at all
- [ ] Because live demos are not allowed
> Something fails on demo day in every cohort. The people with a recording keep their five minutes.

### What should the first thirty seconds cover?
- [x] The problem and who has it, with no technology mentioned
- [ ] The technologies you used
- [ ] Your biggest challenge
> If the audience does not understand the problem, the demo is just clicking.

### Why include a section on limits?
- [x] Knowing your own gaps reads as judgement, not failure
- [ ] To lower expectations before marking
- [ ] Because every project must have faults
> Engineers trust people who can name what their system does not do. It is the most senior looking part of a junior demo.

# Session 48 · Demo Day
summary: Show what you built, answer honestly, and finish the course properly.
minutes: 10

Today you present. Here is how it runs and how to get the most out of it.

## The running order

Each person gets five minutes and about three minutes of questions. Set up before your slot, not during it: plug in, open your tabs, load your data, have your backup video ready in a tab of its own.

## On the day

**Open your tabs before you start.** The project, the code file you will show, the backup video.

**Speak to the room, not the screen.** Turn your body outwards. If you are pointing at something, point and then look up.

**If something breaks, stay calm.** Say "let me show you the recording" and keep the sentence you were on. The room will barely notice.

**Answer questions honestly.** "I do not know" followed by "here is how I would find out" is a strong answer. Making something up in front of people who build software is not.

## What we are looking for

- Does it work, live
- Do you understand every part of it
- Did you handle the cases where it goes wrong
- Can you explain the path from browser to model and back
- Do you know what it does not do

Notice that "is it impressive" is not on that list. A small project you understand completely beats a large one you cannot explain.

## While others present

Watch properly. Ask one real question of at least three people. Write down one idea you want to steal for your own work. Watching twenty projects is the fastest learning of the whole term.

## After the demo

Three things worth doing this week, while it is fresh:

1. **Write a README** for your project: what it is, how to run it, what it does not do. Anyone finding your repo later starts here.
2. **Keep the link alive.** This is the first real thing you can show anyone, and a live link beats a description.
3. **Write down what is next.** One feature, one thing you would refactor, one thing you want to learn. You are not finished, you are at the start.

## Where you are now

Sixteen weeks ago, some of you had never written a line of HTML. Today you are demoing an agent that makes real calls, uses tools, keeps its key safe, and handles being wrong.

You can read an error and find its cause. You can use Git. You can deploy. You can call an API, secure a form, spot a scam, and tell someone what a language model is really doing.

That is a real foundation. The next step is not another course. It is building the next thing, slightly bigger, and getting stuck in new ways.

## Your turn

1. Present
2. Ask three good questions
3. Write your README
4. Write your what is next list
5. Keep building

## Urdu

آج ڈیمو کا دن ہے۔ پہلے سے tabs کھول لیں، ڈیٹا تیار رکھیں، اور بیک اپ ویڈیو ساتھ رکھیں۔

کچھ خراب ہو جائے تو گھبرائیں نہیں، ریکارڈنگ دکھا کر بات جاری رکھیں۔ سوال کا جواب نہ آتا ہو تو ایمانداری سے کہہ دیں۔

سولہ ہفتوں میں آپ نے ایک اصلی بنیاد بنائی ہے۔ اگلا قدم اگلا پروجیکٹ ہے۔

## Quiz
### Someone asks a question you cannot answer. What is the best response?
- [x] "I do not know, and here is how I would find out"
- [ ] A confident guess
- [ ] Change the subject to something you do know
> Everyone in the room has been asked something they could not answer. Honesty plus a method reads as competence.

### Your live demo breaks. What do you do?
- [x] Switch to your recording and keep talking
- [ ] Apologise repeatedly and try to debug it
- [ ] Stop and sit down
> Debugging in front of an audience burns your five minutes. The recording keeps the demo moving.

### What matters most on demo day?
- [x] That it works live and you understand every part of it
- [ ] That it looks more impressive than everyone else's
- [ ] That it has the most features
> A small project you can explain completely is a stronger signal than a large one you cannot.

# Project · The capstone
summary: Your agent, live, explained, and demoed.
xp: 300

The final project. Everything you hand in should be something you can point at and explain.

**1. A live link.** Working, on a public address, on a phone as well as a laptop.

**2. A repository.** Clear commits over the whole six weeks, not one commit at the end. A README with: what it is, who it is for, how to run it, what it does not do, and one known bug.

**3. The agent.** At least two tools, a step limit, the key on the server only, and honest behaviour when it does not know.

**4. Three handled failure cases.** Show them working: offline, empty input, and one of your own choosing.

**5. Your demo.** Five minutes: problem, live demo, how it works, limits, what you learned.

**6. A one page write up.** What you built, the hardest problem and how you solved it, what you would do differently, and what you want to build next.

Marked on: it works live, you understand it, the failures are handled, the agent is honest about what it does not know, and you can explain any part of your own code.

Not marked on: how impressive it sounds, how many features it has, or how much of it was written quickly.
