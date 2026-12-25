# Generating material

The generator is [Stable Audio 3 Small SFX](https://github.com/Stability-AI/stable-audio-3): 44.1 kHz stereo, up to 120 seconds, free, on this machine and without sending anything away. The same prompt and seed give the same clip on the same machine.

## What it does well and badly

From one blind trial of twelve prompts, two takes each. Marks out of 10 from a listening model.

| Strong, taken for recordings                                                                                        | Useful as a layer                                            | Weak                                                                             |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Rusted iron grinding (9, 9), a road collapsing (7, 9), timber smashed by a wave (8, 9), a storm in a harbour (9, 8) | A roar (6, 7), a sword (8, 8), chains in an iron hall (8, 7) | Paper (4, 5), thin ice (6, 5), breath (5, 6, it loops), one short dry hit (7, 4) |

## Prompts

- One plain sentence about something happening: material and size first, then what it does, then what follows. "Huge rusted iron plates grind and groan as a giant machine turns, deep metal creak and a heavy clank."
- Another seed helps more than more words. Detail often moves it further away.
- Ask for the event, and add its weight in the mix. "Colossal giant footstep" came out as an earthquake once, and once as boots on a wooden floor.
- For many single hits, make one long clip of something breaking or falling and cut it up. A prompt for one short hit gives a weak one.
- For something that builds and then happens, ask for 3 to 5 seconds. For a texture, 20 and more.
- For air without an audible loop, lay two or three long clips over each other, at lengths that don't divide.

## Afterwards

Many clips touch 0 dBFS. Make such a one again, or lower it: flattened peaks don't come back. Quiet things come out 10 dB below loud ones, so compare them only at the same loudness.

## Licence

The [Stability AI Community License](https://stability.ai/community-license-agreement) covers commercial use below a yearly revenue that it names. Read it before the sounds ship. What the model makes is yours; the model itself is not part of this repository and must not become part of it.
