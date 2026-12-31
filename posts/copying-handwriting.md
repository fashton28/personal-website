---
title: "Teaching a Language Model to Copy Handwriting"
date: "2026-12-31"
summary: "training inkling 2 mini to write by hand in anyone's style, including mine"
icon: "/penn.png"
iconSize: 64
image: "/writing/copying-handwriting/poster.jpg"
---

Part of what makes humans great teachers is our approachability and our ability to convey ideas through multiple mediums.
In the age of superintelligence, we need to make sure those ideas are aligned with how we humans learn.
Extending a model's capacity to become, in a way, more human is necessary if we truly intend to leverage it as a new paradigm for education.

This project is heavily inspired by a Twitter post (s/o [@omar81939](https://x.com/omar81939)) on training Inkling 2 Mini to free-write math.
I thought there was something fundamentally interesting about the experiment, and it sparked the idea for my own, starting from a simple question: what if I could take that model as a foundation and train it on my own handwriting, or anyone's handwriting?
I've been building an edtech app for some months now, and a core part of it has been making the models feel more human and approachable, and having them provide the same experience a private tutor would.

I want to give you a rundown of how I achieved this.
Obviously, my agents did a lot of the heavy lifting here, and most of the very specific technical details and observations were written with Codex.

I spent quite a bit of time optimizing the speed of the model after training.
Since I plan on testing it in a real-time environment (my tutoring app), part of the optimization involved 1) taking the best attempt out of the various versions the model made, and 2) creating a small set of commonly used words so that the model can write seamlessly.
In fact, this last part removes the model from the loop almost completely, only resorting to it whenever there's something it can't build from what's already saved, like a new equation.
I found this particularly useful, since it extended the use cases I could give the model.

Anyways, here are the technical details:

{{figure:video}}

[Omar's model](https://pythonomar22.github.io/blog/post-training-inkling-2-mini-to-write-math-by-hand.html) already writes math by hand, but it isn't anyone's handwriting in particular.
What I wanted was to choose whose handwriting it was, starting with mine.

{{figure:six-hands}}

## Turning handwriting into text

Language models only read and write tokens, so the first thing you need is a way to turn handwriting into text.
I went with the same format Omar used, because it's really simple.
Picture a page that's 1000 by 1000.
Every stroke is a line of text, and every point along that stroke is six digits, three for x and three for y.

{{figure:stroke-format}}

What makes this work so nicely is that Inkling reads three digits as a single token, so every point costs exactly two tokens.
You also don't have to change the model's architecture at all.
There's no image encoder and no special vocabulary.
It just gets really good at knowing what these numbers look like once you draw them.

The other thing is that a pen records way more points than you actually need.
So before encoding anything, I simplify each stroke and drop the points that barely change its shape, meaning anything within 1.5 units of the simplified line (this is the Ramer-Douglas-Peucker algorithm, if you want to look it up).
For phrases, I went down to 1 unit, since a lot of someone's style lives in the small details.

{{figure:thinning}}

## Teaching it to imitate

My first instinct was to just fine-tune the model on my handwriting.
The problem is that I was only ever going to write a few dozen samples, and a model needs thousands of them just to figure out what letters look like.

So instead of teaching it my handwriting, I taught it how to copy handwriting in general.
Every training example is a conversation with three to seven phrases that were all written by the *same person*, and the model gets graded on the strokes of each one.
It has to write the first phrase blind, but from there on, the best thing it can do is look at the previous ones and match them.

{{figure:training-example}}

There were a few things that helped here.
The first was keeping a single scale and baseline for each person, because if you resize every phrase to fit the page, you lose how big or small they write.
I also gave each group of phrases a small random slant, stretch and tilt, so the model got to see more styles than the ones that were actually recorded.

The last one had to do with the data itself.
[BRUSH](https://github.com/brownvc/decoupled-style-descriptors) only has around 2,500 different phrases, which is few enough for a model to learn them by heart.
So for half of the groups in the last run, I took words each person had already written and shuffled them into new phrases.

When it's time to write, there's no training involved.
The model looks at 20 samples from one person, gets the new text, and picks up from there.

## Training it

I trained a rank 32 LoRA adapter on [Tinker](https://tinker-docs.thinkingmachines.ai/tinker/) with regular supervised fine-tuning.
I did it in three runs, each one picking up where the last one left off:

| Run | Steps | What it practiced |
|---|---|---|
| 1. Math | 500 | Writing and reading math, from MathWriting |
| 2. Style | 350 | English phrases grouped by person, from BRUSH, plus some math |
| 3. Everything | 2,500 | All of the above, the shuffled phrases, and some ordinary questions so it could still hold a conversation |

The last run took about four and a half hours.
Everything ran on Tinker's free tier, and it added up to around 66 million training tokens once you count the tests and the experiments that went nowhere.

If you're going to try something like this, I'd recommend starting with a very small test.
Before any of the real runs, I trained the model on the same 50 drawings over and over until it could reproduce them, and it got 41 of the 50 exactly right, down to the digit.
That doesn't tell you anything about how well it writes, but it does tell you that your pipeline works, and it only takes 15 minutes.

{{figure:loss}}

The gap between those two lines is small, but it's there the whole way through, and it was the thing I cared about the most.
It means that seeing someone's handwriting really does help the model predict what they'll write next.

To make sure, I ran a more direct test with 34 real phrases from people the model had never seen.
For each one, the model compared samples from 16 different people, and I checked whose samples made the phrase most likely.
It got the right person **33 out of 34 times**.
If it were guessing, it would've gotten around two.

## The style came first, and the spelling took a while

You'd think that copying someone's style would be the hard part, but it turned out to be the opposite.
After 850 steps, the model could already tell people apart, and it still couldn't spell.

{{figure:before-after}}

To put a number on it, I used a handwriting recognition model called TrOCR to read everything back.
It's far from perfect, and it gets plenty of real handwriting wrong too, so what you want to look at is how close the model gets to the dashed line.

{{figure:letters-wrong}}

Math went pretty much the same way.
I tested it on 200 expressions it hadn't seen, using a different reader called TexTeller.
After the first run, 42% of them could be read back exactly, and by the end it was 78.5%.
For reference, the same reader gets 82% when real people write those expressions.

## Training it on my handwriting made it worse

Once the model could copy strangers, I went back to my original idea.
I wrote 58 samples on my iPad and trained it for another 200 steps with my handwriting in the mix, leaving eight phrases out so I could test it on them.

{{figure:overfitting}}

It didn't go well.
The model kept getting better at the phrases it was training on, while the loss on the ones I'd left out went from 2.57 all the way up to 3.75.
In other words, it was memorizing my samples, and the results didn't look any more like my handwriting.
I ended up throwing that run away.

What did work was a lot simpler, which was showing the general model more of my samples every time it writes.
So, funnily enough, the model that writes like me was never actually trained on my handwriting.

## Letting it try more than once

Even after all of that, the model still drops a letter here and there.
Rather than training it for longer, I just let it try again.
It writes one word at a time, up to 16 times, and the reader models decide which attempt is the clearest.

{{figure:sixteen-attempts}}

This made a big difference.
On the eight phrases I'd left out, between 16% and 25% of the letters were misread when the model only got one attempt.
With 12 attempts per word, the best setup I tried got that down to 3.4%, and my real handwriting gets 5.1%.
It's only eight phrases, so I wouldn't read too much into the exact numbers, but it's roughly as readable as I am.

There's a catch, though.
The readers have seen so much English that they'll correct a misspelled word without telling you, so something like "bebeuse" can pass as "because." And the longer the word, the more often it went wrong:

{{figure:word-length}}

## Building words out of pieces

Since short words almost always came out right, I stopped asking the model for long ones.
I had it write 2,038 little pieces ahead of time, each one between one and three characters long, and new words get put together from those.

{{figure:pieces}}

I did this to fix the spelling, but it ended up solving the speed problem as well.
Asking the model for a single word took between 6 and 11 seconds, which is way too slow for anything real-time.
Putting one together from saved pieces takes around 0.2 seconds on my laptop, so the words are ready before the pen even gets to them.
The common words I mentioned at the beginning are saved ahead of time too, and with the pieces, most new words don't need the model anymore either.

Math is the exception.
The layout depends on the entire expression, so you can't really build it out of pieces, and a new equation still takes 10 to 20 seconds.

{{figure:integral}}

## It stopped thinking

For a tutor, writing nicely isn't enough.
I also wanted to be able to ask it a question and have it write out the answer by hand, so I was curious whether one model could do both.
I gave the same 80 public math questions to my model and to the original Inkling 2 Mini, and the answers that got marked wrong were double-checked by hand.

| Model | Correct | Used its thinking step |
|---|---|---|
| Original Inkling 2 Mini | 79 of 80 | 80 of 80 |
| After my training | 62 of 80 | 0 of 80 |

What I found really interesting is that my model never stops to think before answering.
All of the examples I trained it on go straight to the answer, even the ordinary questions, so it probably learned that it could skip that step.
That also means I can't tell you whether it got worse at math or if it just stopped reasoning.

For now, I went with the easy solution and used both.
The original model works out the answer, and mine writes it down.

## What still needs work

It looks like my handwriting, but I don't think it would fool anyone who knows it well.
It gets my slant, my proportions and my spacing, but it's still neater than I am, and it misses some of my habits, like the way I loop my f's.
Cursive is where it struggles the most, since the letters start to blend together and you can sometimes see where two pieces were joined.

I should also say that these tests are small and that I only did each training run once.
Most of them measure how readable the writing is, and I haven't done a proper blind test to see if people can tell the copies from the real thing.

This was a pretty fun experiment, and it's cool to see that labs care about training platforms like Tinker.
I'll definitely be testing the model in real-time environments to see how well it behaves!

## Credits

The stroke format and the basic recipe come from Omar's [inkling-mathhandwriting](https://github.com/pythonomar22/inkling-mathhandwriting), and [PenGPT](https://greydanus.github.io/2026/11/12/pengpt/) was another influence.
The base model is [Inkling 2 Mini](https://huggingface.co/thinkingmachines/Inkling-2-Mini) by Thinking Machines.

The handwriting data comes from [MathWriting](https://github.com/google-research/google-research/tree/master/mathwriting) by Google (CC BY-NC-SA 4.0) and [BRUSH](https://github.com/brownvc/decoupled-style-descriptors) by Brown University (non-commercial use), and some of the figures here include adapted samples from both.
The ordinary questions are from [Databricks Dolly 15k](https://huggingface.co/datasets/databricks/databricks-dolly-15k) (CC BY-SA 3.0).
This is a non-commercial project.
