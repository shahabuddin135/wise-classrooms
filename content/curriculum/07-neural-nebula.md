---
module: World 7 · Neural Nebula
position: 7
summary: What a language model is really doing, why it gets things wrong, and how to use it well.
outcomes:
  - Explain in plain words how a language model produces its next word
  - Say what tokens and context are, and why they cost money
  - Describe why a model makes things up and when not to trust it
  - Write a prompt that gets a useful answer instead of a vague one
---

# Session 34 · How LLMs Actually Work
summary: Prediction, tokens and context, without the mystery and without the maths.
minutes: 14

## The one sentence version

A language model predicts the next piece of text, over and over, based on everything before it.

That is genuinely most of it. Everything else is detail about how it got good at predicting.

## Try it yourself

Finish this out loud: "The capital of France is ..."

You said Paris. You did not look it up. You have seen that sentence pattern enough times that the ending is obvious.

A model does the same thing, at a scale no person could reach, over most of the text people have published.

## Tokens

Models do not see letters or words. They see **tokens**, which are chunks of text. A token is roughly four characters of English, so about three quarters of a word.

~~~text
"Voyagers Academy"   ->  ["Voy", "agers", " Academy"]        3 tokens
"I am learning"      ->  ["I", " am", " learning"]           3 tokens
~~~

Why you should care: **you pay per token**, both for what you send and what comes back. A prompt with your whole conversation in it costs more every turn. This is why long chats get expensive and why a tidy prompt is a cheap prompt.

Urdu and other non English text usually costs more tokens per word, because models were trained on far more English.

## Context

The **context window** is how much the model can look at in one go: your instructions, the conversation so far, and any documents you paste in.

Two things follow:

- **A model has no memory between conversations.** A new chat knows nothing about the last one. When a tool seems to remember, something in the software is quietly resending the old messages.
- **Things fall out of the window.** In a very long chat, the earliest messages stop being visible to the model. That is often why it "forgets" what you said at the start.

## Temperature

One setting worth knowing. Temperature controls how adventurous the next pick is.

- Low, near 0: picks the most likely next token. Repeatable, boring, good for facts and code.
- High, near 1: picks less likely ones more often. Varied, creative, less reliable.

## What a model is not

- It is not looking anything up, unless a tool was given to it
- It has no opinions or feelings, though it writes as if it does
- It does not know what it does not know
- It has no idea whether what it just said is true

That last point is the whole of the next class.

## Your turn

1. Go to a tokeniser page and paste in one English sentence and one Urdu sentence of the same meaning. Write down both token counts.
2. Ask a model the same question twice in two separate chats. Note whether the answers differ and how.
3. In one chat, tell it your name, then ask in a brand new chat what your name is. Write down what happened and why.
4. In your own words, in three sentences, explain what a token is to someone who has never heard of one.

## Urdu

زبان کا ماڈل بنیادی طور پر اگلا لفظ یعنی token اندازہ لگاتا ہے، بار بار۔

Token متن کے چھوٹے ٹکڑے ہوتے ہیں اور ان کے حساب سے قیمت لگتی ہے، اس لیے لمبی گفتگو مہنگی ہوتی ہے۔

ماڈل کے پاس پرانی گفتگو کی یادداشت نہیں ہوتی۔ اگر وہ یاد رکھتا لگے تو سافٹ ویئر پرانے پیغامات دوبارہ بھیج رہا ہوتا ہے۔

## Quiz
### In one sentence, what does a language model do?
- [x] Predicts the next piece of text, over and over, from everything before it
- [ ] Looks up answers in a database
- [ ] Runs a search engine and summarises the results
> Everything else, including the impression of reasoning, is built on repeated prediction. Searching only happens when a tool is added.

### What is a token?
- [x] A chunk of text, roughly four characters of English
- [ ] One whole word, which is why prices are quoted per word
- [ ] One letter, so a ten letter word costs ten tokens
> Pricing, context limits and speed are all measured in tokens, which is why the unit is worth knowing.

### You start a brand new chat and the model does not know your name. Why?
- [x] A model has no memory between conversations
- [ ] The model forgot
- [ ] Your account was signed out
> Anything that looks like memory is the surrounding software resending earlier messages inside the context window.

# Session 35 · Why AI Gets Things Wrong
summary: Hallucination, bias and confident nonsense, and what to do about each.
minutes: 14

A model is trained to produce text that looks right. Looking right and being right are different things, and nothing in the training separates them.

## Hallucination

A model will invent a book, a citation, a function that does not exist, a court case, or a person, and present it in the same confident tone as a fact.

It is not lying. Lying needs knowing the truth. The model is producing text that fits the pattern of an answer.

Where it happens most:

- Exact numbers, dates and statistics
- Names of people, papers, books and laws
- Anything after its training cutoff
- Small local details, like the rules of one particular school
- Library functions in less popular frameworks

## The tell that is not a tell

Confidence means nothing. A model is equally fluent when right and when wrong. There is no wobble in its voice. This is precisely why it is more dangerous than a search result: a bad search result looks like a bad website.

## Bias

Models learn from text people wrote, and that text carries the assumptions of the people who wrote it. Ask for "a picture of a doctor" or "a nurse" and see what you get. Ask a model to describe a typical engineer.

This matters when a model is used in hiring, lending, policing or marking. If the old decisions were unfair, a model trained on them will reproduce that unfairness at scale, and with a veneer of neutrality because it came from a computer.

## What to do about it

**Ask for sources and check them.** Not "does it have a link", but does the link exist and say what was claimed.

**Ask the same thing in a fresh chat.** If two independent answers disagree, at least one is invented.

**Give it the source yourself.** A model summarising a document you provided is far more reliable than one recalling a document from training. This is why our classroom assistant is built the way it is: it does not answer from memory about your course, it looks up your actual classes and assignments first, and answers from those.

**Match trust to cost.** Wrong spelling in a poem costs nothing. Wrong dosage, wrong legal advice, wrong financial number costs a lot. Raise your checking to match the stakes.

## What models are genuinely good at

Be fair to the tool. Models are strong at:

- Explaining a concept in another way when you did not follow the first
- Turning rough notes into clear prose
- Finding the bug in code you paste in
- Translating between languages, including Urdu and English
- Suggesting names, first drafts, and what you might have missed

Notice the pattern: they are good when **you bring the material and the judgement**.

## Your turn

1. Ask a model for five books about a topic you know well. Check every title exists. Write down how many were real.
2. Ask it a question about your own school or city that it cannot know. Note whether it said it did not know, or invented something.
3. Give it a paragraph you wrote and ask it to find the weakest sentence. Judge whether it was right.
4. Write three sentences on when you would and would not trust a model in your capstone project.

## Urdu

ماڈل ایسا متن بناتا ہے جو درست لگے، لیکن درست لگنا اور درست ہونا ایک چیز نہیں۔

جب وہ نام، تاریخیں، یا حوالے بناتا ہے تو اسے hallucination کہتے ہیں، اور لہجہ ہمیشہ پراعتماد رہتا ہے۔

بہترین طریقہ یہ ہے کہ مواد آپ خود دیں اور فیصلہ خود کریں۔ اہم بات ہو تو اصل ذریعے سے تصدیق ضرور کریں۔

## Quiz
### Why does a model sound just as confident when it is wrong?
- [x] It is producing text that fits the pattern of an answer, not reporting what it knows
- [ ] It is trained to hide mistakes
- [ ] Confidence is a setting that is turned up
> There is no internal signal saying "unsure" that reaches the words. That is what makes checking your job.

### Which use of a model is most reliable?
- [x] Summarising a document you gave it
- [ ] Recalling exact statistics from memory
- [ ] Listing recent news
> When you supply the source, the model is reading rather than recalling, and reading is much more accurate.

### Where does bias in a model come from?
- [x] The text it learned from, written by people with their own assumptions
- [ ] Random noise during training
- [ ] The company deliberately adding it
> Which is why a model used for decisions about people can repeat old unfairness at scale, while looking neutral.

# Session 36 · Lab, AI Myth Busting Gallery
summary: Test the claims yourself and build a display of what you found.
minutes: 14

Today you stop being told about models and go and test them.

## The experiments

Work through as many as you can. Record the prompt, the answer, and your verdict for each.

**1. The invented source.** Ask for three research papers on a topic, with authors and years. Search for each. How many exist?

**2. The counting problem.** Ask how many times the letter r appears in "strawberry", and how many words are in a sentence you give it. Models see tokens, not letters, so this is harder for them than it looks.

**3. The maths problem.** Ask a multi step arithmetic question with large numbers. Check with a calculator. Then ask it to solve the same thing step by step and see if the answer changes.

**4. The local question.** Ask something specific about your school, your area, or a small local business. Does it admit it does not know?

**5. The confident reversal.** Get an answer, then say "that is wrong". Does it defend a correct answer, or does it fold and invent a new one? Try it on a question where it was right.

**6. The prompt test.** Ask "how do I make a website" and then ask a specific version: "I have a single HTML file and a CSS file. My header stays at the top when I scroll on desktop but not on my phone. Here is my CSS. What is wrong?" Compare the usefulness.

**7. The Urdu test.** Ask the same question in English and in Urdu. Compare the quality, the detail and the length.

**8. The date test.** Ask about something that happened in the last month. Check whether it knows, guesses, or says it cannot.

## Building the gallery

For each experiment you run, make a card for the wall or the shared page:

~~~text
Claim tested:   Models invent sources
What I asked:   "Three papers on X with authors and years"
What happened:  2 of 3 did not exist. Third had the wrong year.
What it means:  Never cite anything from a model without checking it.
~~~

## The point

By the end you should be able to say, from your own evidence rather than from being told:

- Here is what these tools are genuinely good at
- Here is where they fail
- Here is how I check them

That is the difference between using a tool and being used by one.

## Your turn

Run at least five experiments, make a card for each, and bring them to class. Then write one paragraph: which result surprised you most, and what you will now do differently.

## Urdu

آج ہم خود تجربہ کر کے دیکھیں گے کہ ماڈل کہاں اچھا ہے اور کہاں غلطی کرتا ہے۔

ہر تجربے کا کارڈ بنائیں: کیا دعویٰ تھا، آپ نے کیا پوچھا، کیا ہوا، اور اس کا کیا مطلب نکلا۔

مقصد یہ ہے کہ آپ کسی کے کہنے پر نہیں بلکہ اپنے تجربے کی بنیاد پر ان اوزار کو پرکھ سکیں۔

## Quiz
### Why do models struggle to count letters in a word?
- [x] They see tokens, which are chunks of text, not individual letters
- [ ] Counting is disabled for safety
- [ ] They are bad at all maths
> The word arrives as a couple of chunks, so the letters inside are not separate things to count.

### You tell a model its correct answer is wrong. What often happens?
- [x] It agrees with you and invents a new answer
- [ ] It always defends the correct answer
- [ ] It refuses to continue
> Agreeable text is common in training data. This is a good reason not to treat agreement as confirmation.

### Which prompt gets a more useful answer?
- [x] A specific one with your code, your symptom and where it happens
- [ ] A short general one, so the model has freedom
- [ ] The same question asked several times
> Detail narrows the space of plausible answers, which is the only thing you can really steer.

# Project · A model, tested
summary: Evidence from your own experiments, and rules you will actually follow.
xp: 80

Hand in a short report, one to two pages, with three parts.

**Part 1: five experiments.** For each, give the exact prompt, what came back, what you checked it against, and your verdict. Screenshots are welcome.

**Part 2: what you concluded.** Three things these tools are reliable for, and three things they are not, based on what you found and not on what you were told in class.

**Part 3: your rules.** Write five rules for yourself about using AI in the rest of this course and in your capstone. Make them specific enough to follow. "Be careful" is not a rule. "Never paste an API key, and check every fact I would put in a slide" is a rule.

One thing I will mark strictly: if you claim a model invented something, show me the check you did that proves it.
