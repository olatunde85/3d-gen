# Ara Educate

Educate makes lesson videos. You write the steps (what to write on the board, what to show on the screen and what to say), and an Ara teacher writes them out, points at them and explains them, in a classroom or another room. A lesson runs for up to 10 minutes and exports as an MP4 with sound. Go to `/educate/` on [ara3dgen.com](https://ara3dgen.com/educate/). It's free, it runs in your browser, and there's no account to make lessons.

## Start a lesson

The first time you open Educate, **Start a lesson** offers ready-made lessons to start from, or a blank one. **New** in the top bar opens it again; choosing a lesson there replaces the one that's open, so **Save it first** if you want to keep a copy.

| Lesson | Subject | What it shows |
|---|---|---|
| Ara 3D Gen in five minutes | Masterclass | Ara's apps, bringing your own work, Ara for developers and making lessons: writing, slides, a terminal and code changes, about five minutes |
| Solving for x | Maths | An equation solved one step at a time on a whiteboard, circled and checked |
| Straight-line graphs | Maths | What m and c mean in y = mx + c, with a line drawn on axes |
| Newton's laws of motion | Science | The three laws on a slide, then force worked out on a chalkboard |
| Your first Python function | Coding | Code typed out, run in a terminal, changed, and a common mistake fixed |
| Writing a strong paragraph | English | The PEEL shape for a paragraph, with an example on a slide |

Change anything: the steps, the words, the teacher, the room. Your lesson is kept in this browser as you work.

## Steps

A lesson is a list of steps, played in order. **＋ Add a step** adds one after the open step; click a step to open it, and use the arrows to move it, **Duplicate** or **Delete**.

| Step | What happens |
|---|---|
| **Write** | The teacher handwrites words or a formula on the board, in an ink colour of your choice (on a chalkboard, chalk of that colour, so it's always easy to read). Maths is written as by hand: fractions stacked, powers raised, roots under a root sign |
| **Quiz** | A question for the class: it's written and asked, a countdown runs on the board while they think, then the answer is written in green and ticked. **Time to think** sets the countdown (5 seconds unless you change it) |
| **Diagram** | An array, stack, queue, linked list or tree, drawn on the board, with values highlighted and named pointers. A diagram straight after another of the same kind changes it: values slide to their new places, new ones appear and old ones fade away |
| **Mark** | Underline, circle, box, tick or cross the writing before it, draw a line or arrow, or plot a graph (`2*x+1`, `sin(x)`) on axes |
| **Say** | The teacher talks to the class. With a student, **Who says it** gives the line to either of them |
| **Student** | A line for the student: a question, a guess or an answer. It's a Say step said by the student, and shows when the lesson has one |
| **Code** | Code types out in an editor on the screen, with its colours. Highlight lines, show a mistake underlined with the editor's message and its fix, or show it as a change to the code before |
| **Terminal** | Commands type out and their output appears. Lines starting with `$ ` are commands |
| **Image** | A diagram or photo, zoomed into, highlighted and zoomed back out |
| **Slide** | A title and points, revealed one by one |
| **Point** | The teacher turns towards what was just written and points at it |
| **Wipe** | The teacher wipes the board with an eraser (a duster on a chalkboard), a half at a time, row by row; a clear board isn't wiped |

Every step has **The teacher says, meanwhile**: the words spoken while it happens. Write them as they're said aloud ("two x plus three", not "2x + 3"). **Pause after** adds a wait, and **Starts a chapter** names a chapter of the video that begins with the step. Steps are timed for you: each lasts as long as its writing or its words, whichever is longer.

The **ⓘ** beside a field explains it. **Highlight lines** takes line numbers: `2` for one line, `2-3` for a run, commas for more (`2-3, 5`). **Mistake on line** underlines that line with what the editor says, and **The line, fixed** retypes it correctly a moment later.

**Maths** in a Write step: `3/8` or `(x+1)/(x−1)` is a fraction, stacked over its bar; `x^2` or `x^(n+1)` a power; `x_1` or `a_(n+1)` a small number below; `√x`, `√(x+1)` or `sqrt(x+1)` a root. Brackets that only group a fraction's top or bottom, a power or a root aren't written. The buttons under the writing put each one in where the cursor is. A word with a slash, like `km/h`, is written as it is; `\/` writes a slash anywhere else.

**Diagrams** take their values as text:

| Diagram | Values | Example |
|---|---|---|
| Array | separated by commas; positions shown from 0 | `4, 9, 2, 7` |
| Stack | bottom to top | `1, 2, 3` |
| Queue | front to back | `a, b, c` |
| Linked list | joined by `->` (or commas); ends in null | `3 -> 8 -> 1` |
| Tree | a value, then its left and right children in brackets | `8(3(1, 6), 10(, 14))` |

**Highlight** lights up values (`7`), or an array's cell by position (`[3]`). **Pointers** names arrows: `i=0, j=3` for positions in an array, `head=3` for a value in a list. To show an algorithm, add a diagram step for each move, with the diagram as it is after it: Educate turns each one into the next, with the teacher beside it as it changes. **＋ Add a step** after a diagram starts from a copy of it.

**Show as a change to the code before** turns a code step into a change: it starts from the code before (the last code step's, at first, so code already on the screen stays put), marks the lines taken out in red and folds them away, then opens the new lines in green and types them in.

## Where things go

Writing goes down the board's left half, then its right; a **Wipe** starts again at the top. The first writing is the largest, as the lesson's heading, and a long line is written smaller so it fits. When the board is full, the note under the preview says which step goes over earlier writing and where to add a Wipe.

Slides, code, terminals and images go on a projector screen that rolls down when a step needs it, while the teacher walks over, and rolls back up when they return to the board. A screen shows one thing at a time: a new slide or new code replaces what was there, and a terminal joins the code above it. Long code is shown smaller so all of it fits. Choose **On the board** for an image to put it on the board instead.

## A student

Turn on **A student who asks and answers** in Preferences to add a second person: a student who stands at the front, left of the board, and watches the teacher. Choose who they are (a preset, or your own character with **Open a character file…**) and their voice; a free voice follows the character, and is never the teacher's own.

Give them lines with **Student** under **＋ Add a step**. When they speak, they turn towards the class and the camera comes to them; the teacher turns to listen, and answers in the next step, still half turned towards them. A few questions in the places a learner would get stuck make a lesson feel like a conversation. Turning the student off gives their lines to the teacher.

## The camera

The camera follows the lesson: the room while the teacher moves, the teacher and the board while they write, the screen while it shows something, and the teacher when they talk. Drag the preview to turn the camera and scroll to zoom; your view is added to every shot. **Reset camera** puts it back.

## Preferences

- **Where:** Classroom, Laboratory, Studio (plain), Office or Home library. The board hangs on the room's back wall, with the room arranged to face it and the floor in front of it clear for the teacher and a student.
- **The room** (all but the plain studio): the wall colours (slate blue, sky blue, sage green, sand and terracotta, mustard and teal, lilac or stone grey) and the posters on the walls (learning, maths, science, coding, languages or art).
- **Props:** add a prop, such as a Christmas tree, from **Add a prop**, and choose where it stands from the spots that are clear of the desks, the board and the people. Beside the board, it's in the lesson's shots (on the left unless the student stands there); the room's corners and sides show when you turn the camera. In a lesson file, `props` lists them as in a Studio film: `[{ "kind": "christmas-tree", "x": -2, "z": -4.1 }]`, where x runs across the room (0 in the middle) and z towards the back wall, where the board hangs at about -5.5.
- **Writing board:** a whiteboard or a chalkboard.
- **Handwriting:** Kalam, Caveat or Patrick Hand (fonts under the SIL Open Font Licence).
- **Teacher:** any Ara preset, or your own character: save it in the character builder with **Save character**, then choose **Open a character file…** in the list. Lessons leave off weapons, carried items and sunglasses.
- **Voice:** a free voice, or a voice from your own AI account (below). A free voice follows the teacher you choose.
- **Captions:** show what the teacher (and the student) says on screen.
- **Language:** the language the lesson is in, one of 31: English, Arabic, Bulgarian, Croatian, Czech, Danish, Dutch, Estonian, Finnish, French, German, Greek, Hindi, Hungarian, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Polish, Portuguese, Romanian, Russian, Slovak, Slovenian, Spanish, Swedish, Turkish, Ukrainian and Vietnamese. Write the steps in it: the free voices speak it, and the board writes its letters by hand, right to left for Arabic. Gemini and ElevenLabs voices follow the words. Numbers and maths are read as words in English.
- **Background music:** a track from Ara's music library (two made for lessons: Happy Education and Playful Learning) under the whole lesson. It fades in, dips under every line and fades out at the end. **Volume** sets how loud.
- **Student:** a second person who asks and answers ([A student](#a-student)), with their own character and voice.

## Voices

Free voices (F1 to F5, women's, and M1 to M5, men's) are made here in your browser, automatically, as you write. The first time, Educate downloads them once (about 195 MB). Numbers and maths are read as words: 2x + 3 = 11 is "two x plus three equals eleven". A line can start with a laugh, `<laugh>`, with voices F2, F5 and M3, or a breath, `<breath>`, with M2 and M5; other voices leave it out, and captions never show it. The chip in the top bar shows how far it has got.

Voices from your own Gemini or ElevenLabs account use your key and your allowance, so they're never made automatically: choose **Make voices**, or they're made when you export. Connect a key with **Connect AI voices…** in the voice list; see [Your own AI and voices](keys.md). Keys stay in your browser.

Once its lines are voiced, a lesson is timed to their real length. The teacher's mouth follows the voice, while they talk, write and point; before a line is voiced, it follows the words.

## Images

An **Image** step asks for a picture: PNG, JPEG, WebP, GIF or SVG, up to 30 MB (a very large picture is scaled down to 2048 pixels on its longest side). Images are kept in this browser, and a saved lesson file carries them inside it.

In the open step, drag across the picture to mark a region, then choose **Zoom** or **Highlight**. **Zoom back out** shows all of it again. The actions play in order while the teacher talks; **Shown** chooses the screen or the board.

## Export

**Export video** makes an MP4 at 720p or 1080p, with the teacher's voice. The **Captions in the video** switch, also in Preferences, shows the teacher's words in the picture. Every frame is made in your browser. Lines not voiced yet are voiced first. A lesson longer than two minutes asks where to save the file first, and is written into it as it's made; a shorter one downloads when it's ready.

Once the video is made, **For YouTube** has what to upload with it:

- **Captions**: the teacher's words as a captions file (`.srt`), timed to the video. YouTube shows them, translates them and searches them. It's offered for a video made with captions in the video switched off, so they don't show twice.
- **Thumbnail**: a picture of the board at its fullest, without captions, at the video's size.
- **Chapters**: start times and titles to paste into the video's description. They come from the steps marked **Starts a chapter**, or, when none are, from the lesson's shape: the opening, each slide, each new piece of code, the first writing after a wipe and the closing words. YouTube shows chapters when there are at least three, each ten seconds or longer, so a short lesson has none.

## Assist

**Assist** writes a lesson from a description, such as "a 3-minute lesson for 12-year-olds on photosynthesis". Tick **Start from my current lesson** to revise the open one instead.

- **Use any AI chat:** copy the guide into ChatGPT, Claude, Gemini or another assistant, then paste its whole reply back.
- **Your own key:** connect a key (Gemini has a free allowance) and Assist writes the lesson right there, checks it and asks the assistant to fix anything Educate can't use.

Before you build, Assist checks the lesson and lists anything **worth a look**: writing that goes over earlier writing, writing too long for the board, busy slides, long speeches, steps where the teacher says nothing. **Copy fix request** asks the assistant to sort them out. Assistants can get facts wrong, so check facts, figures and spelling before you share a lesson. **Build lesson** replaces the open lesson; save first to keep a copy.

**Ask Ara**, in the corner, is a chat with your own AI that knows Educate and the lesson that's open. Ask how to do something, or ask it to write a lesson or change this one ("add a check question before the recap"); what it writes goes through the same checks, and its card offers to build it, with Undo.

## Save and open

**Save** downloads the lesson as `.ara-lesson.json`, with its images. **Open** opens one, from Educate, a colleague or an AI assistant. A link to `ara3dgen.com/educate/#lesson=…` opens the lesson it carries.

## For developers

### Lesson files

A lesson is a JSON file (`.ara-lesson.json`, `"kind": "ara-lesson"`, `"version": 1`): the room (`set`, and `room`: `{ "walls": "sky", "posters": "maths" }`, for any set but the plain studio), the board, the teacher, the voice, an optional `student` (`{ "preset": "The Schoolgirl", "voice": "F1" }`), and the steps, each with `type`, what the teacher says (`say`) and the step's own fields. A talk step with `"by": "student"` is the student's line. Educate times the steps, lays the writing out and places the teacher; leave out positions and sizes unless you need them.

```json
{
  "$schema": "https://ara3dgen.com/schemas/educate-lesson.v1.json",
  "kind": "ara-lesson", "version": 1, "title": "Solving for x",
  "set": "classroom", "board": { "kind": "whiteboard", "font": "kalam" },
  "teacher": { "preset": "The Doctor" }, "voice": "M1", "captions": true, "aspect": "landscape",
  "steps": [
    { "type": "write", "text": "2x + 3 = 11", "say": "Here is our equation: two x plus three equals eleven." },
    { "type": "shape", "shape": "underline" },
    { "type": "write", "text": "x = 4", "say": "Take three away, divide by two, and x is four." },
    { "type": "shape", "shape": "circle" },
    { "type": "code", "lang": "python", "fileName": "solve.py", "text": "x = (11 - 3) / 2\nprint(x)", "say": "Or let Python do it." },
    { "type": "terminal", "text": "$ python solve.py\n4.0", "say": "Four." }
  ]
}
```

The schema is published at [ara3dgen.com/schemas/educate-lesson.v1.json](https://ara3dgen.com/schemas/educate-lesson.v1.json), and `ara3d schema lesson` prints it ([Command line](cli.md)). Editors such as VS Code read the `$schema` line and offer every field as you type. Educate checks more when it opens a lesson, such as a graph's formula and the 10-minute limit, and names the step to fix.

### AI assistants

With the [ara3d MCP server](mcp.md), assistants such as Claude, Cursor and VS Code write lessons: `lesson_guide` gives them the format, the steps and how to teach well, and `create_lesson` checks the lesson as Educate does, lists anything worth a look, saves it and returns a link that opens it in Educate, where you hear it, change it and export the video.

### Links

`https://ara3dgen.com/educate/#lesson=<packed>` opens a lesson packed into the link (as the MCP server writes them), and `#src=<https address>` opens a lesson file hosted elsewhere (its host must allow other sites to read it). Everything after `#` stays in the browser, so a link sends nothing to ara3dgen.com. A link carries up to 512 KB: share a lesson with images as a file.

`https://ara3dgen.com/educate/#template=<id>` opens one of the ready-made lessons: `equation`, `graphs`, `newton`, `python`, `paragraph` or `masterclass`. If a lesson of your own is open in that browser, the start screen comes up first, with that lesson picked and the option to save yours.
