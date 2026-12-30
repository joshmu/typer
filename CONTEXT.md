# Domain glossary

Names for the concepts the code is organised around. Use these terms in code, tests, tickets and reviews.

## Typing

- **Test**: one timed or counted typing attempt in a given mode (time, words, quote, zen, custom, book). It ends exactly once and produces a **Result**.
- **Typing session**: the module that owns a test from first keystroke to completion: the keystroke fold, the clock, each mode's end rule, and refilling words in continuous modes. UI components wire DOM events into it and render its state.
- **End rule**: what finishes a test in a given mode. Time mode ends at its time limit, even if no key is pressed. Words and quote modes end on the last word. Zen ends on Esc. Book mode ends on Esc or when the book runs out.
- **Early Space**: Space pressed partway through a word. It ends the word: the letters left are **missed** and typing goes on at the next word.
- **Extra**: a letter typed where a space belongs. It is counted on its word and never becomes part of the text.
- **Abandoned run**: a test restarted or left before its end rule. It produces no Result; a book still commits the words typed.
- **Continuous mode**: a mode with no fixed end that the user finishes with Esc (zen, book).
- **Feed**: the source time, zen and book modes refill from as the user types (the word generator on the chosen word list, or a Book reader cursor).

## Books

- **Book reader**: the module that owns a reader's position in a book. It opens a book at the saved progress and hands out a cursor for the text. It commits the words actually typed, and reports the chapter and percent.
- **Committed position**: the chapter and word offset the reader has actually typed up to. Only a commit moves it, and it is what gets persisted as book progress.
- **Cursor**: a throwaway feed that starts at the committed position. The session reads ahead from it, and reading ahead never changes the committed position.
- **Book percent**: committed word offset divided by the book's total words.

## Horde (the game at `/horde`)

- **Sim**: the pure, deterministic fixed-timestep simulation. `step()` is its only mutator.
- **Sim event**: a fact the sim reports about a tick (kill, breach, absorb, hit, powerup). Events are deterministic but are not part of the hashed game state.
- **Combo**: the kill streak that multiplies score and decays over ticks. Its decay window can be changed by perks.
- **HUD view**: a pure projection of game state into what the HUD shows (combo fraction, multiplier, boss, wave label).

## Full Stop (the game at `/game`)

With capitals it is the game. In small letters, a full stop is the mark, and the one that hunts the rider is **the end**. The game was first called Come True: stored rows and saved rides still carry that as their id.

- **Ride**: one game, from the first letter to the last. In the code a **run** is a ride's number: run 1 is somebody's first.
- **Road**: the sentence being typed. It is laid in **lines**: a link, a result, sometimes lanes, a setup, and a gap.
- **Gap**: where the road waits for a word. Its **options** are the words offered. A gap is _about_ somebody.
- **Fork**: a gap whose options are ways to go. Each leads to a place by a **move** (climb, slide, dive).
- **Lane**: one of two or three stretches of road side by side. The first letter of a lane's clause takes the rider over to it.
- **State**: the six numbers that everything is (size, heat, water, noise, heart, body). An **axis** is one of them.
- **Thing**: anything on the road. The rider is **me** and the full stop that follows is **the end**. Both are things with the same numbers.
- **Rider**: who the player is, one of ten. In the rules a rider has a kind (`wizard`, `machine`) and on the page a name (Vellum, Toll).
- **Lead**: how many letters the end is behind. **Danger** is the same as 0 (safe) to 1 (caught).
- **Meeting**: the rider getting to a thing. How he gets past it (over, through, along) follows from the numbers.
- **Chain**: what a word sets off among neighbours. Its depth is how far each step is from the word.
- **Rubs off**: the last thing said of somebody passes to whoever meets it, or eats it.
- **Untaught**: a rule no scene has shown this person yet. It is not true for them.
- **Place**: one of nine countries the road goes through, most with a law of their own.
- **Act**: a third of a ride, with a boss at its end.
- **Map**: the **stops** of a ride and the ways between them. In the code everything that lies over the ride like this is the **rogue** layer.
- **Find**: something picked up on the road that changes what things are worth for the rest of the ride. **Commas** are what finds cost.
- **Tier**: how hard a ride is. A win at the hardest one opens the next.
- **Happening**: a fact the ride reports. Pictures and sound listen to these and decide nothing.
- **Notice**: words over the world for a moment: a place, a find, a lesson. One at a time.
- **Question**: the page asking who rides, before a ride.
- **Page**: a ride that has ended, as text. **The book** is every page so far. **Today's page** is the same ride for everybody on that day.
- **Spine**: another way to ride, opened by one act.
- **Record**: a ride key by key, enough to play it again exactly.
- **Body**: the drawn shape of a thing. It is shown a state and owns no rules.
- **World**: the renderer and the scene in it. There is one, made once and kept.
- **Draft**: where the game is written, outside this repo. **Made** code is what the port tool brings from it.
