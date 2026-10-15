---
module: World 2 · Builder's Moon
position: 2
summary: Your first real pages, written by hand, that look good on a phone.
outcomes:
  - Write a page in HTML using the right tag for each kind of content
  - Style a page with CSS using colour, spacing and type
  - Build a layout with flexbox that works on a phone and a laptop
  - Take a rough sketch and turn it into a working page
---

# Session 7 · HTML From Scratch
summary: The tags that hold your content, and why choosing the right one matters.
minutes: 12

HTML is not a programming language. It has no logic and no decisions. It is a way of labelling content so a browser knows what each piece is.

## Your first page

Make a file called `index.html` and type this in. Do not copy paste it.

~~~html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Ayesha Khan</title>
  </head>
  <body>
    <h1>Ayesha Khan</h1>
    <p>I am learning to build AI agents at Voyagers Academy.</p>
  </body>
</html>
~~~

Save it. Double click it. That is a website. It is on your machine only, but it is real.

## What each part does

- `<!DOCTYPE html>` tells the browser this is modern HTML.
- `<head>` is information about the page. Nobody sees it directly.
- `<title>` is the text in the browser tab.
- The `viewport` line is what makes your page usable on a phone. Leave it in every time.
- `<body>` is everything people actually see.

## Tags come in pairs

~~~html
<p>This is a paragraph.</p>
~~~

`<p>` opens. `</p>` closes. What is between them is the content.

A few tags do not have a pair, because they have no content inside them:

~~~html
<img src="cat.jpg" alt="A cat asleep on a keyboard" />
<br />
~~~

## Use the right tag, not the closest looking one

This is the part most beginners skip, and it matters.

| Content | Right tag | Not this |
|---|---|---|
| The main title | `<h1>` | `<p>` in big bold text |
| A list of things | `<ul>` and `<li>` | lines with dashes |
| A link | `<a href="...">` | a `<span>` you made clickable |
| A button | `<button>` | a `<div>` you made clickable |

Why it matters: screen readers for blind students read tags out loud. Google reads them. Your own code reads them later. A `<div>` says nothing about what it holds. An `<h1>` says "this is the title of this page".

## The tags you will use every day

~~~html
<h1> to <h6>   headings, in order of importance
<p>            a paragraph
<ul> <ol> <li> lists, unordered and ordered
<a href="">    a link
<img src="">   an image, always with alt text
<button>       something you click that does an action
<section>      a block of related content
<header>       the top of a page or a section
<footer>       the bottom
~~~

## Your turn

Build a one page profile of yourself. It must contain:

1. An `<h1>` with your name
2. A paragraph saying what you want to build this term
3. A `<ul>` with three things you are interested in
4. A link to any website you like, which opens correctly when clicked
5. An image with real `alt` text that describes it

No CSS yet. It will look plain. That is expected and fine.

## Urdu

HTML کوئی پروگرامنگ زبان نہیں ہے۔ یہ صرف مواد پر لیبل لگانے کا طریقہ ہے تاکہ براؤزر سمجھ سکے کہ کون سی چیز کیا ہے۔

ہر ٹیگ عموماً جوڑے میں آتا ہے، ایک کھلنے والا اور ایک بند ہونے والا۔

سب سے اہم بات: صحیح ٹیگ استعمال کریں۔ عنوان کے لیے h1، فہرست کے لیے ul اور li، اور بٹن کے لیے button۔

## Quiz
### What does HTML actually do?
- [x] Labels content so the browser knows what each piece is
- [ ] Adds logic and decisions to a page
- [ ] Makes the page look good
> HTML is structure and meaning. CSS is looks. JavaScript is logic.

### Why use `<button>` instead of a `<div>` you made clickable?
- [x] It works with the keyboard and with screen readers automatically
- [ ] A div is fine as long as you add an onclick handler to it
- [ ] Buttons are only for forms, so a div is correct outside one
> A real button can be reached by Tab, pressed with Enter and announced as a button. A div has to be taught all of that by hand, and usually is not.

### Which line makes a page usable on a phone?
- [x] `<meta name="viewport" content="width=device-width, initial-scale=1" />`
- [ ] `<meta charset="utf-8" />`
- [ ] `<!DOCTYPE html>`
> Without the viewport line a phone pretends to be a desktop and shrinks everything down.

# Session 8 · CSS, Making It Yours
summary: Colour, spacing and type, and the box that is around everything.
minutes: 12

CSS decides how your HTML looks. The HTML says "this is a heading". The CSS says "headings are dark blue and 32 pixels".

## Connecting a stylesheet

Make `style.css` next to your `index.html`, then add this inside `<head>`:

~~~html
<link rel="stylesheet" href="style.css" />
~~~

## A rule

~~~css
h1 {
  color: #1a73e8;
  font-size: 32px;
}
~~~

- `h1` is the **selector**: which elements this applies to.
- Inside the braces are **declarations**: a property, a colon, a value, a semicolon.

## Selectors you need

~~~css
h1 { }              /* every h1 */
.card { }           /* every element with class="card" */
#main { }           /* the one element with id="main" */
.card p { }         /* every p inside a .card */
a:hover { }         /* a link, while the mouse is over it */
~~~

Use classes for almost everything. Ids are for the one thing on the page that is unique.

## Everything is a box

Every element is a rectangle with four layers, from the inside out:

1. **content**: the text or image
2. **padding**: space inside the box, before the border
3. **border**: the line around it
4. **margin**: space outside the box, pushing others away

~~~css
.card {
  padding: 16px;          /* space inside */
  border: 1px solid #ddd; /* the line */
  margin-bottom: 12px;    /* space below, outside */
  border-radius: 8px;     /* rounded corners */
}
~~~

Remember the difference: **padding pushes the border away from the text. Margin pushes other elements away from the border.**

## One rule that saves a lot of pain

Put this at the top of every stylesheet you write:

~~~css
* {
  box-sizing: border-box;
}
~~~

Without it, a box 200px wide with 16px of padding is actually 232px wide, and your layouts get 32px wider than you asked for. With it, 200px means 200px.

## Colour and type

~~~css
body {
  font-family: system-ui, sans-serif;
  line-height: 1.6;
  color: #202124;
  background: #ffffff;
}
~~~

`line-height: 1.6` is the single easiest way to make a page more readable. Try 1 and then 1.6 and see the difference.

## Your turn

Style the profile page you built last class:

1. Add `box-sizing: border-box` and a readable `line-height`
2. Give your page a background colour that is not pure white
3. Put your content in a `.card` with padding, a border and rounded corners
4. Make links change colour when the mouse is over them
5. Pick two colours only, and use them consistently

## Urdu

CSS صفحے کی شکل طے کرتا ہے۔ HTML بتاتا ہے کہ چیز کیا ہے، اور CSS بتاتا ہے کہ وہ کیسی دکھے گی۔

ہر عنصر ایک ڈبہ ہے جس میں content، padding، border اور margin ہوتے ہیں۔

padding ڈبے کے اندر جگہ دیتا ہے اور margin ڈبے کے باہر۔ box-sizing: border-box لکھنے سے حساب آسان ہو جاتا ہے۔

## Quiz
### What is the difference between padding and margin?
- [x] Padding is space inside the border, margin is space outside it
- [ ] Padding is for text, margin is for images
- [ ] They are the same thing with different names
> Padding pushes the border away from the content. Margin pushes other elements away from this one.

### Which selector targets every element with `class="card"`?
- [x] `.card`
- [ ] `#card`
- [ ] `card`
> A dot means class. A hash means id. A bare word means a tag name.

### Why add `box-sizing: border-box`?
- [x] So a width of 200px stays 200px after padding and border are added
- [ ] So the page loads faster
- [ ] So colours look the same in every browser
> By default padding and border are added on top of the width you set, which makes layouts wider than intended.

# Session 9 · Lab, The Makeover
summary: Take an ugly page and make it good, one small change at a time.
minutes: 12

Today you get a page that works and looks terrible. You will fix it in passes. Fixing in passes is how real design work happens.

## The starting point

~~~html
<div>
  <div>My Portfolio</div>
  <div>Projects</div>
  <div>Project one. It does things.</div>
  <div>Project two. It also does things.</div>
  <div>email me at me@example.com</div>
</div>
~~~

Everything is a `<div>`. It works, and it tells the browser nothing.

## Pass 1: fix the meaning

Before touching colour, give every piece the right tag.

~~~html
<header>
  <h1>My Portfolio</h1>
</header>
<main>
  <h2>Projects</h2>
  <ul>
    <li><h3>Project one</h3><p>It does things.</p></li>
    <li><h3>Project two</h3><p>It also does things.</p></li>
  </ul>
</main>
<footer>
  <p>Email me at <a href="mailto:me@example.com">me@example.com</a></p>
</footer>
~~~

The page still looks the same. It is now readable by machines and by people using screen readers.

## Pass 2: space

Most bad pages are not badly coloured. They are badly spaced. Fix spacing before colour.

~~~css
* { box-sizing: border-box; }

body {
  font-family: system-ui, sans-serif;
  line-height: 1.6;
  max-width: 640px;   /* stop lines getting too long to read */
  margin: 0 auto;     /* centre the page */
  padding: 24px;
}

h1, h2, h3 { margin-bottom: 8px; }
li { margin-bottom: 16px; }
~~~

That `max-width` line is one of the highest value lines in CSS. Text that runs the full width of a wide screen is hard to read.

## Pass 3: type

Pick a size scale and stick to it. For example 32, 24, 18, 16.

~~~css
h1 { font-size: 32px; }
h2 { font-size: 24px; }
h3 { font-size: 18px; }
body { font-size: 16px; }
~~~

## Pass 4: colour, last

~~~css
body { color: #202124; background: #f8f9fa; }
a { color: #1a73e8; }
ul { list-style: none; padding: 0; }
li {
  background: #ffffff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 16px;
}
~~~

## The order matters

Meaning, then spacing, then type, then colour. If you start with colour you spend an hour choosing a blue for a page that was never going to look right anyway.

## Your turn

Apply all four passes to your own profile page. Then take two screenshots, before and after, and bring them to class. Be ready to say which single change made the biggest difference.

## Urdu

آج ہم ایک بھدے صفحے کو مرحلہ وار بہتر بنائیں گے۔

ترتیب یاد رکھیں: پہلے صحیح ٹیگ، پھر جگہ یعنی spacing، پھر لکھائی کا سائز، اور سب سے آخر میں رنگ۔

max-width لگانے سے لائنیں چھوٹی رہتی ہیں اور پڑھنا آسان ہو جاتا ہے۔

## Quiz
### In what order should you improve a page?
- [x] Meaning, spacing, type, then colour
- [ ] Colour, type, spacing, then meaning
- [ ] Colour first, because it is the most visible
> Colour is the last thing that fixes a page and the first thing beginners reach for. Structure and spacing do most of the work.

### Why set `max-width` on the body?
- [x] Long lines of text are hard to read on wide screens
- [ ] It makes the page load faster
- [ ] It is required for mobile
> Around 60 to 80 characters per line is comfortable. Without a max-width, a wide monitor gives you 200.

### The starting page used `<div>` for everything. What was wrong with that?
- [x] A div carries no meaning, so machines and screen readers learn nothing from it
- [ ] Divs cannot be styled without giving each one an id first
- [ ] Browsers render divs more slowly than headings and lists
> Divs are fine as generic containers. They are wrong when a heading, a list or a link is what you actually have.

# Session 10 · Layout and Mobile First
summary: Flexbox, and building for the small screen before the big one.
minutes: 12

Most of your students, and most of your users, will be on a phone. So build for the phone first and let the layout grow.

## Mobile first

Write your normal CSS for the small screen. Then add extra rules for bigger screens.

~~~css
/* phone: the default */
.cards { display: flex; flex-direction: column; gap: 16px; }

/* tablet and up */
@media (min-width: 640px) {
  .cards { flex-direction: row; }
}
~~~

This is easier than the other way round, because a phone layout is usually just one column, and one column is the simplest thing to write.

## Flexbox in five properties

Put `display: flex` on a parent, and its children line up.

~~~css
.row {
  display: flex;              /* children sit in a line */
  flex-direction: row;        /* row (default) or column */
  gap: 16px;                  /* space between children */
  justify-content: space-between;  /* along the line */
  align-items: center;        /* across the line */
}
~~~

The two that confuse everyone:

- `justify-content` moves things along the direction you set.
- `align-items` moves them across it.

If `flex-direction` is `row`, justify is left and right, align is up and down. If you flip to `column`, they swap. That is the whole trick.

## A real example: a header

~~~html
<header class="row">
  <h1>Voyagers</h1>
  <nav class="row">
    <a href="#">Course</a>
    <a href="#">Classes</a>
  </nav>
</header>
~~~

~~~css
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
~~~

Title on the left, links on the right, all vertically centred, in four lines of CSS.

## Making things share space

~~~css
.sidebar { width: 200px; }
.content { flex: 1; }   /* take all the space that is left */
~~~

`flex: 1` means "grow to fill". It is how you make one column flexible and the other fixed.

## Test it properly

In DevTools, press **Ctrl+Shift+M** (or the little phone icon). You get a phone sized screen. Every page you build this term should be checked there before you say it is done.

## Your turn

Rebuild your profile page so that:

1. On a phone, everything is one column
2. On a screen 640px or wider, your project cards sit side by side
3. Your header has your name on the left and two links on the right
4. Nothing overflows sideways on a 360px wide screen

Check all four in the phone view of DevTools.

## Urdu

پہلے موبائل کے لیے ڈیزائن کریں، پھر بڑی اسکرین کے لیے اضافی اصول لکھیں۔

Flexbox میں والدین پر display: flex لگائیں، پھر gap، justify-content اور align-items سے ترتیب طے کریں۔

DevTools میں فون والا بٹن دبا کر ہر صفحہ چھوٹی اسکرین پر ضرور چیک کریں۔

## Quiz
### What does mobile first mean?
- [x] Write the phone layout as your normal CSS, then add rules for bigger screens
- [ ] Only support phones
- [ ] Build the desktop version and shrink it
> Starting small keeps the default simple, and media queries add complexity only where there is room for it.

### In a row, which property moves children left and right?
- [x] justify-content
- [ ] align-items
- [ ] flex-direction
> justify-content works along the direction of the flex. align-items works across it. Change the direction and they swap.

### What does `flex: 1` do to an element?
- [x] Makes it grow to fill the space left over
- [ ] Sets its width to 1 pixel
- [ ] Puts it first in the row
> It is how you make one part of a layout flexible while others stay a fixed size.

# Session 11 · Design Clinic
summary: A few rules that make an ordinary page look deliberate.
minutes: 10

You do not need to be a designer. You need about six rules, applied consistently.

## Rule 1: fewer colours

Two colours and a set of greys. That is enough for almost any page.

~~~css
:root {
  --brand: #1a73e8;
  --text: #202124;
  --muted: #5f6368;
  --line: #e0e0e0;
  --bg: #ffffff;
}

a, .primary { color: var(--brand); }
body { color: var(--text); background: var(--bg); }
.small { color: var(--muted); }
.card { border: 1px solid var(--line); }
~~~

Naming colours once at the top and using the names everywhere is what makes a page feel like one thing.

## Rule 2: one spacing scale

Pick multiples of 4: 4, 8, 12, 16, 24, 32, 48. Use only those. Never 13px or 17px. Your eye notices consistency even when it cannot name it.

## Rule 3: one type scale

Four sizes is plenty: 32, 24, 18, 16. Add weight rather than more sizes: bold at the same size reads as more important.

## Rule 4: alignment

Things that belong together should line up on the same edge. Most amateur pages have five slightly different left edges. Pick one.

## Rule 5: contrast

Light grey text on white looks elegant on your screen and is unreadable on a phone in sunlight. Body text should be close to `#202124` on white, not `#999999`.

## Rule 6: space is not wasted

Beginners fill every pixel. Space is what tells the eye where one thing ends and the next begins. When a page feels cluttered, the fix is almost always more space, not smaller text.

## Common mistakes and their fixes

| Mistake | Fix |
|---|---|
| Six colours | Two, plus greys |
| Text touching the border | Padding of 16px |
| Long full width lines | max-width 640px |
| Everything the same size | One clear heading per section |
| Centre aligned paragraphs | Left align body text |

## Your turn

Open your page and count:

1. How many different colours are you using? Get it down to two plus greys.
2. How many spacing values? Get it onto the 4 scale.
3. How many font sizes? Get it to four.

Write the three numbers before and after.

## Urdu

اچھی ڈیزائن کے لیے چند اصول کافی ہیں۔

دو رنگ اور کچھ گرے شیڈز استعمال کریں، spacing کے لیے 4 کے ضرب والے نمبر رکھیں، اور زیادہ سے زیادہ چار فونٹ سائز رکھیں۔

خالی جگہ ضائع نہیں ہوتی۔ صفحہ بھرا ہوا لگے تو جگہ بڑھائیں، لکھائی چھوٹی نہ کریں۔

## Quiz
### Your page feels cluttered. What usually fixes it?
- [x] More space between things
- [ ] Smaller text
- [ ] More colours to separate sections
> Space is what separates. Shrinking text or adding colour usually makes it worse.

### How many colours should a simple page use?
- [x] Two, plus a set of greys
- [ ] One for each section
- [ ] As many as look nice
> A brand colour, a text colour and greys will carry almost any page, and keeps it looking deliberate.

### Why avoid light grey body text?
- [x] It is hard to read on a phone screen outdoors
- [ ] It loads slowly
- [ ] It breaks on old browsers
> Contrast is an accessibility issue before it is a taste issue. Body text needs to be dark on light.

# Session 12 · Lab, Wireframe to Reality
summary: Draw it on paper first, then build exactly what you drew.
minutes: 12

Today you build a page from a sketch. Drawing first sounds like a delay. It saves more time than it costs, every time.

## Step 1: draw boxes on paper

Do not open your editor. Take paper and draw the phone screen as a tall rectangle. Inside it, draw a box for each part of the page. Label each box. Nothing else. No colours, no fonts, no real text.

You should end up with something like: header, hero, three cards, footer.

## Step 2: name the boxes in HTML

Turn each box into an element with a class.

~~~html
<header class="site-header">...</header>
<section class="hero">...</section>
<section class="cards">
  <article class="card">...</article>
  <article class="card">...</article>
  <article class="card">...</article>
</section>
<footer class="site-footer">...</footer>
~~~

Notice you are writing the structure before you have any content. That is on purpose.

## Step 3: make the boxes visible

~~~css
.site-header, .hero, .card, .site-footer {
  outline: 1px dashed #c0c0c0;
}
~~~

Now you can see your sketch in the browser. Fix the shape here, while it is cheap.

## Step 4: fill in real content

Put in your real words and images. Keep the outlines on while you do it.

## Step 5: remove the outlines and style it

Now do spacing, type and colour, in that order, the same as the makeover class.

## Why this order works

Every step you take is reversible and cheap until step 5. Beginners do step 5 first, get attached to what they made, and then cannot bear to change the shape even when the shape is the problem.

## Your turn

Build any one of these, from a paper sketch, following all five steps:

- A page for a small business (a shop, a tutor, a bakery)
- A page for a club or a cause you care about
- A recipe page with ingredients and steps

Requirements: it works at 360px wide, it uses at least one flex row, it has one clear `<h1>`, and every image has alt text.

Bring your paper sketch to class with the finished page. We will compare them.

## Urdu

آج ہم پہلے کاغذ پر خاکہ بنائیں گے، پھر اسی کے مطابق صفحہ بنائیں گے۔

پہلے ڈبے بنائیں اور نام دیں، پھر HTML لکھیں، پھر outline لگا کر شکل درست کریں، اور آخر میں رنگ اور ڈیزائن۔

خاکہ بنانا وقت ضائع کرنا نہیں ہے۔ یہ بعد میں بہت وقت بچاتا ہے۔

## Quiz
### Why draw the page on paper before writing code?
- [x] Changing the shape is cheap on paper and expensive in code
- [ ] Because teachers ask for it
- [ ] Because HTML is hard to change later
> Sketching lets you throw away three bad layouts in five minutes instead of one bad layout in two hours.

### What is the point of a dashed outline on every box?
- [x] It shows the layout shape before content and colour hide it
- [ ] It is a required part of CSS
- [ ] It makes the page accessible
> It turns your sketch into something you can see in the browser while the shape is still easy to change.

### In what order do the five steps go?
- [x] Sketch, structure, outlines, content, styling
- [ ] Styling, content, structure, outlines, sketch
- [ ] Content, styling, sketch, structure, outlines
> Each step is cheaper to undo than the one after it.

# Project · Your page, live and honest
summary: A page you made by hand that works on a phone and uses the right tags.
xp: 80

Build and hand in a single page site about anything you like. Yourself, a business, a club, a topic you enjoy.

It must have all of these:

1. Correct structure: one `<h1>`, real headings in order, a list where a list makes sense, real `<a>` links and real `<button>` elements if you have buttons
2. Every image has `alt` text that describes the image
3. A working phone layout at 360px, with no sideways scrolling
4. At least one flexbox row that becomes a column on a small screen
5. Two colours plus greys, one spacing scale, and no more than four font sizes
6. A `max-width` on your text so lines stay readable

Hand in your HTML and CSS files, plus one screenshot of the page in the phone view of DevTools.

In two or three sentences, tell me which part you found hardest and what you tried before it worked.
