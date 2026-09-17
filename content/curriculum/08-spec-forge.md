---
module: World 8 · Spec Forge
position: 8
summary: Deciding what you are building, and what you are not, before you write the code.
outcomes:
  - Explain what a spec is and why it saves time rather than costing it
  - Write a spec with scope, users, rules and a definition of done
  - Cut a big idea down to something you can actually finish
  - Review someone else's spec and find the hole in it
---

# Session 37 · What a Spec Is
summary: A short document that says what you are building, for whom, and when you are finished.
minutes: 12

## Why bother

You have an idea. You can see it. You start building. Three weeks later you have something that half works, you are not sure whether to add a feature or fix a bug, and you cannot tell anyone whether you are nearly done.

That is not a discipline problem. It is a decision problem. You never decided what "done" meant, so every day is a fresh argument with yourself.

A spec is where you decide, once, while decisions are still cheap.

## What goes in

Six parts. Keep the whole thing to one or two pages.

**1. The problem.** Who has it, and what do they do now instead? "Students forget which assignments are due" is a problem. "An assignments app" is not.

**2. The users.** Who will actually use it. Be specific. "Students in this class who check on a phone between classes" tells you more than "everyone".

**3. What it does.** A short list of the things a user can do.

~~~text
A student can:
  - see everything due this week, soonest first
  - mark something as done
  - add their own task with a deadline
~~~

**4. What it does not do.** The most useful section in the document, and the one beginners leave out.

~~~text
Not in version 1:
  - accounts or sign in
  - sharing between people
  - notifications
  - a calendar view
~~~

Writing this down is what stops the project growing sideways every time you have a new idea. New ideas go in a list for later, not into the build.

**5. The rules.** The things that must always be true.

~~~text
  - a task always belongs to exactly one student
  - a deadline in the past shows as overdue, in red
  - nothing is ever deleted without a confirm step
~~~

**6. Done means.** How you will know it is finished.

~~~text
Done when:
  - a student can add, complete and delete a task
  - the list survives a page reload
  - it works at 360px wide
  - it is deployed at a public address
~~~

## What a spec is not

It is not a contract, and it is not permanent. You will change it, and that is fine. The value is not in predicting the future correctly. The value is in noticing, early, when you are building something different from what you set out to build.

## Why this matters for AI work especially

An AI agent will do what you actually asked, which is often not what you meant. Writing the spec first forces the difference into the open while it is still a sentence and not a week of work.

## Your turn

Take an idea you have had and write the first three sections only: the problem, the users, and three things a user can do. Ten minutes, no more. Bring it to the next class.

## Urdu

Spec ایک چھوٹی دستاویز ہے جس میں لکھا ہوتا ہے کہ آپ کیا بنا رہے ہیں، کس کے لیے، اور مکمل ہونے کا مطلب کیا ہے۔

سب سے اہم حصہ وہ ہے جس میں آپ لکھتے ہیں کہ کیا نہیں بنائیں گے۔ اسی سے پروجیکٹ پھیلنے سے بچتا ہے۔

Spec پتھر پر لکیر نہیں ہے۔ اس کا فائدہ یہ ہے کہ آپ کو جلدی پتہ چل جاتا ہے کہ آپ کچھ اور بنانے لگے ہیں۔

## Quiz
### Which section of a spec do beginners most often skip, and most need?
- [x] What it does not do
- [ ] The problem
- [ ] The list of features
> Without a written boundary, every new idea becomes work, and the project never converges on finished.

### Which is a problem statement rather than a solution?
- [x] "Students forget which assignments are due this week"
- [ ] "Build an assignments app with reminders"
- [ ] "Use a database and a calendar view"
> Start with the problem. Two good solutions may exist, and the spec is where you notice that.

### What does "done means" give you?
- [x] A test you can apply to know whether to keep working
- [ ] A deadline
- [ ] A list of technologies
> Without it, finished is a feeling, and the feeling never arrives.

# Session 38 · Writing Your Own Spec
summary: Write the real one, for the thing you will build in your capstone.
minutes: 14

Today you write the spec for the project you will demo in December. You will change it later. Write it anyway.

## Start by cutting

Write your idea in one sentence. Then cut it in half. Then cut it in half again.

~~~text
First:  "An AI study assistant that reads my notes, makes flashcards, quizzes
         me, tracks my progress, and reminds me to study."

Half:   "An AI assistant that turns my notes into flashcards and quizzes me."

Half:   "An AI assistant that turns one page of notes into five flashcards."
~~~

The third one you can finish, demo and be proud of. The first one you will still be starting in December.

You can always add. You cannot always finish.

## The template

Copy this and fill it in.

~~~text
PROJECT: <name>

PROBLEM
  Who has it:
  What they do now:
  Why that is annoying:

USERS
  Main user:
  What device:
  When they use it:

WHAT IT DOES (v1)
  1.
  2.
  3.

NOT IN V1
  -
  -
  -

RULES
  -
  -

THE AI PART
  What the model does:
  What it is given:
  What it must not do:
  What happens when it is wrong:

DONE MEANS
  -
  -
  -

RISKS
  Biggest thing that could go wrong:
  What I will do about it:
~~~

## The AI section deserves care

"Uses AI" is not a plan. Answer four questions.

**What does the model do?** One job. "Turns a paragraph of notes into five question and answer pairs." Not "helps with studying".

**What is it given?** The user's notes, and what else? The more you supply, the less it has to invent.

**What must it not do?** Give medical advice, make up sources, write the whole assignment for the student, use another student's data.

**What happens when it is wrong?** Because it will be. Can the user edit the result? Is there a "regenerate"? Does anything irreversible happen automatically? The answer to that last one should always be no.

## Sizing it honestly

You have about six weeks of part time work. That is roughly:

- One screen, done well, with three or four actions on it
- One AI call that does one job
- One place data is stored
- One deployment

If your list is longer than that, cut it now rather than in week five.

## Your turn

Fill in the whole template for your capstone. Then do three things:

1. Show it to one classmate and ask them to tell you what it does, in their words. If they get it wrong, your spec is unclear, not them.
2. Underline every feature you could remove and still have a project worth demoing. Remove them.
3. Write down the one thing you are most worried about, and one small experiment you could run this week to find out if it works.

## Urdu

آج اپنے capstone کے لیے spec لکھیں۔ پہلے خیال ایک جملے میں لکھیں، پھر اسے آدھا کریں، پھر دوبارہ آدھا۔

AI والے حصے میں چار باتیں ضرور لکھیں: ماڈل کیا کرے گا، اسے کیا دیا جائے گا، کیا نہیں کرنا، اور غلط ہونے پر کیا ہوگا۔

چھ ہفتوں میں ایک اچھی اسکرین، ایک AI کال، ایک جگہ ڈیٹا، اور ایک deployment کافی ہے۔

## Quiz
### Why cut your project idea in half twice?
- [x] A small finished project beats a large unfinished one
- [ ] Teachers prefer small projects
- [ ] Smaller code has fewer bugs
> You can add features to something that works. You cannot demo something that was never finished.

### In the AI section, why write down what happens when the model is wrong?
- [x] It will be wrong sometimes, and the design has to survive that
- [ ] To satisfy the marking scheme
- [ ] Because models are always wrong
> Every good AI feature has an answer for being wrong: editable output, regenerate, or a human confirming before anything irreversible.

### Your classmate reads your spec and describes a different project. What does that mean?
- [x] The spec is unclear and needs fixing
- [ ] They did not read it properly
- [ ] It does not matter, you know what you meant
> A spec exists to be understood by someone who is not you. That test is the whole point.

# Session 39 · Lab, Spec Review Clinic
summary: Read each other's specs and find the holes before they become weeks of work.
minutes: 12

A spec review takes twenty minutes and can save a fortnight. Today you do three.

## How to review a spec

Read it once through, then ask these questions. Write your answers down for the author.

**1. Can I say what this does in one sentence?** If not, the scope is unclear.

**2. Do I know who it is for?** "Everyone" means nobody was thought about.

**3. Is the "not in v1" list real?** If it is empty or vague, the project will grow. Suggest two things to move into it.

**4. Is "done" testable?** Could a stranger check each item and give a yes or no? "Works well" is not testable. "Loads in under 3 seconds on 3G" is.

**5. Where does the data come from?** Real data has a source and a shape. Ask for one example record.

**6. What does the AI actually do?** If the answer is a category rather than a job, push for the job.

**7. What happens when it goes wrong?** No internet, API down, empty input, a hostile user, a very long input.

**8. Is this six weeks of work?** Say so honestly, and say which item you would cut first.

## Common holes, and what they look like

| Hole | How it shows up | The question to ask |
|---|---|---|
| Scope creep | "and also" three times | Which of these would you drop? |
| No user | "for everyone" | Who is the one person you are building for? |
| Vague AI | "uses AI to help" | What does the model take in and give back? |
| No failure plan | Nothing about errors | What does the user see when the API is down? |
| Untestable done | "works nicely" | How would I check that in front of you? |
| Hidden dependency | "gets the data from the school" | Have you asked them? What if they say no? |

## Review notes that help

Bad: "Too ambitious."

Good: "Five features in v1 and six weeks of part time work. I would ship 1 and 3 only, and move 2, 4 and 5 to the not in v1 list. Then I think you finish."

Specific, kind, and actionable.

## Your turn

1. Review three classmates' specs, writing answers to all eight questions for each
2. Read the reviews of your own and rewrite your spec
3. Write down the single biggest change you made after the reviews, and who prompted it

## Urdu

Spec کا جائزہ بیس منٹ لیتا ہے اور کئی ہفتے بچا سکتا ہے۔

آٹھ سوال پوچھیں: کیا بن رہا ہے، کس کے لیے، کیا شامل نہیں، مکمل ہونے کی جانچ کیسے ہوگی، ڈیٹا کہاں سے آئے گا، AI کا کام کیا ہے، غلطی پر کیا ہوگا، اور کیا یہ چھ ہفتوں کا کام ہے۔

تبصرہ مخصوص اور مددگار ہو۔ صرف یہ کہنا کہ بہت بڑا ہے، کافی نہیں۔

## Quiz
### What makes a "done means" item good?
- [x] A stranger could check it and answer yes or no
- [ ] It sounds ambitious
- [ ] It mentions the technology used
> Testable beats impressive. If you cannot check it in front of someone, it will not tell you when to stop.

### A spec says the AI will "help students study". What should a reviewer ask?
- [x] What exactly goes in, what exactly comes out
- [ ] Which model will be used
- [ ] How much it will cost
> Model and cost matter later. First, the job has to be small enough to describe in one sentence.

### Which review comment is most useful to the author?
- [x] "I would ship features 1 and 3, and move the rest to v2, then I think you finish"
- [ ] "Too ambitious for six weeks, you should cut it down"
- [ ] "Looks good to me, I cannot see anything to change"
> A useful review names what to cut and why, so the author has a decision to make rather than a feeling to have.

# Project · Your capstone spec
summary: The document you will build from, reviewed and cut to size.
xp: 80

Hand in your capstone spec, using the template from Session 38, plus three extra pieces.

1. **The spec itself.** All sections filled in. One or two pages.
2. **The three reviews you gave**, with your answers to the eight questions for each.
3. **A change log.** What you changed after your own reviews, and why. At least three items.
4. **One experiment.** The riskiest assumption in your project, and a small thing you did this week to test it. For example: "I assumed the model could turn my notes into good flashcards. I tried it with one page of real notes. Result: four of five were usable, so I will let the user edit each card."

Marking pays most attention to two things: whether the scope is honestly six weeks of work, and whether the AI section describes a specific job rather than a category.
