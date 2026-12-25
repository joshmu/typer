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

## Come True (the game)

- **Ride**: one game, from the first letter to the last. In the code a **run** is a ride's number: run 1 is somebody's first.
- **Road**: the sentence being typed. It is laid in **lines**: a link, a result, a setup, and a gap.
- **Gap**: where the road waits for a word. Its **options** are the words offered. A gap is _about_ somebody.
- **State**: the six numbers that everything is (size, heat, water, noise, heart, body). An **axis** is one of them.
- **Thing**: anything on the road. The rider is **me** and the full stop that follows is **the end**. Both are things with the same numbers.
- **Lead**: how many letters the end is behind. **Danger** is the same as 0 (safe) to 1 (caught).
- **Meeting**: the rider getting to a thing. How he gets past it (over, through, along) follows from the numbers.
- **Chain**: what a word sets off among neighbours. Its depth is how far each step is from the word.
- **Rubs off**: the last thing said of somebody passes to whoever meets it, or eats it.
- **Untaught**: a rule no scene has shown this person yet. It is not true for them.
- **Happening**: a fact the ride reports. Pictures and sound listen to these and decide nothing.
- **Page**: a ride that has ended, as text. **The book** is every page so far.
- **Spine**: another way to ride, opened by one act.
- **Record**: a ride key by key, enough to play it again exactly.
- **Body**: the drawn shape of a thing. It is shown a state and owns no rules.
- **World**: the renderer and the scene in it. There is one, made once and kept.
