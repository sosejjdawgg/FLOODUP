// Every term the test uses, grouped into sheets. Each word powers four minigames:
// pick the meaning, true-or-false, fill the blank and unscramble.

export interface Word {
  id: string;
  term: string;
  def: string;
  sentence: string; // must contain the term (case-insensitive), used for fill-the-blank
  visual?: string; // key into the word visual library
}

export interface Sheet {
  id: string;
  title: string;
  icon: string;
  blurb: string;
  words: Word[];
}

const w = (term: string, def: string, sentence: string, visual?: string): Word => ({
  id: term.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  term,
  def,
  sentence,
  visual,
});

export const SHEETS: Sheet[] = [
  {
    id: "basics",
    title: "Test basics",
    icon: "◆",
    blurb: "The words on every screen.",
    words: [
      w("Pattern", "A repeating arrangement that follows a hidden rule.", "Once you spot the pattern, the missing piece becomes obvious.", "pattern"),
      w("Rule", "The instruction that explains how one picture or number changes into the next.", "Every row follows the same rule, so solve it once and reuse it."),
      w("Matrix", "A 3×3 grid of pictures where the last cell is missing.", "The matrix hides its answer in the bottom-right corner.", "matrix"),
      w("Row", "A line of cells running left to right.", "Read each row from left to right to see what changes.", "row"),
      w("Column", "A line of cells running top to bottom.", "Sometimes the column tells the story instead of the row.", "column"),
      w("Cell", "One square of the grid.", "The empty cell is the one you need to fill."),
      w("Option", "One of the possible answers you can choose from.", "Only one option fits every rule."),
      w("Distractor", "A wrong answer designed to look almost right.", "A good distractor differs from the answer in just one detail."),
      w("Construct", "To build the answer yourself instead of choosing it.", "On some puzzles you construct the missing piece on a canvas.", "construct"),
    ],
  },
  {
    id: "rules",
    title: "Pattern rules",
    icon: "▲",
    blurb: "How shapes change across a row.",
    words: [
      w("Progression", "A steady change by the same amount each step, like 1, 2, 3.", "The shapes grow in a progression: small, medium, large.", "progression"),
      w("Distribution", "The same three values appear once in every row, in a shuffled order.", "With a distribution, each row has one circle, one square and one triangle.", "distribution"),
      w("Constant", "Something that never changes anywhere in the grid.", "The colour is constant, so you can ignore it."),
      w("Rotation", "Turning a shape around its centre.", "Each step adds a rotation of 90 degrees.", "rotation"),
      w("Clockwise", "Turning the same way as a clock's hands.", "The arrow turns clockwise across the row.", "clockwise"),
      w("Orientation", "Which way a shape is facing.", "Check the orientation of the arrow in each cell."),
      w("Fill", "How the inside of a shape is drawn: solid, outlined or striped.", "The fill changes from solid to striped across the row.", "fill"),
      w("Attribute", "One feature of a shape, such as its size, count, fill or angle.", "Track one attribute at a time to untangle hard puzzles."),
    ],
  },
  {
    id: "overlay",
    title: "Overlay logic",
    icon: "✕",
    blurb: "Stacking panels like see-through sheets.",
    words: [
      w("Overlay", "Placing one picture on top of another, as if both were drawn on clear plastic.", "Each row follows the same overlay rule to make the third panel.", "overlay"),
      w("Panel", "One picture in a row of the overlay puzzle.", "The third panel is made from the first two."),
      w("Segment", "A single straight line between two dots.", "Tap a segment to draw it into your answer.", "segment"),
      w("Combine", "Keep every line from both panels (also called OR).", "When you combine the panels, nothing disappears.", "or"),
      w("Exclusive", "Keep only lines found in exactly one panel; shared lines cancel out (XOR).", "With the exclusive rule, lines in both panels vanish.", "xor"),
      w("Common", "Keep only the lines both panels share (AND).", "The common rule leaves just the overlap.", "and"),
      w("Subtract", "Start with the first panel and remove anything in the second.", "Subtract the second panel's lines from the first."),
    ],
  },
  {
    id: "numbers",
    title: "Number series",
    icon: "#",
    blurb: "Spotting the step between numbers.",
    words: [
      w("Series", "A list of numbers that follows a rule.", "Find the rule, then extend the series by one."),
      w("Arithmetic", "A series that adds or subtracts the same amount each step.", "2, 5, 8, 11 is arithmetic: add 3 each time.", "arithmetic"),
      w("Geometric", "A series that multiplies by the same amount each step.", "3, 6, 12, 24 is geometric: double each time.", "geometric"),
      w("Gap", "The difference between two neighbouring numbers.", "Write each gap under the series to reveal the rule.", "gap"),
      w("Interleaved", "Two separate series woven together, taking turns.", "In an interleaved series, odd and even positions follow different rules."),
      w("Recursive", "Each number is built from the numbers before it, as in 1, 1, 2, 3, 5.", "The Fibonacci sequence is recursive: add the last two numbers."),
      w("Sequence", "Another word for an ordered list that follows a rule.", "Watch the tiles light up in sequence."),
    ],
  },
  {
    id: "balance",
    title: "Balance & weight",
    icon: "⚖",
    blurb: "Reasoning with scales.",
    words: [
      w("Balance", "When both sides of a scale weigh exactly the same.", "Load the pan until the scale is in balance.", "balance"),
      w("Pan", "The dish on each side of a scale.", "Tap a piece in the right pan to remove it."),
      w("Equivalent", "Worth the same amount, even if it looks different.", "Two cubes are equivalent to three orbs."),
      w("Substitute", "Swap something for an equal amount of something else.", "Substitute each cube with its value in orbs to solve it."),
    ],
  },
  {
    id: "space",
    title: "Space & shape",
    icon: "■",
    blurb: "Turning objects in your mind.",
    words: [
      w("Mirror image", "A flipped copy, like your reflection. No turning can make it match the original.", "Your left hand is the mirror image of your right.", "mirror"),
      w("Rotate", "Turn an object without flipping it.", "Rotate the shape until it matches the target."),
      w("Axis", "The imaginary line an object spins around.", "Swiping sideways turns the object around its vertical axis."),
      w("Quarter-turn", "A rotation of 90 degrees.", "Two quarter-turns make a half-turn.", "quarter"),
      w("Polycube", "A 3D shape made from cubes joined face to face.", "Each polycube in the spatial puzzles is unique.", "polycube"),
      w("Congruent", "Exactly the same shape and size, possibly turned.", "Only one option is congruent with the target."),
    ],
  },
  {
    id: "memory",
    title: "Memory & speed",
    icon: "●",
    blurb: "Holding information and scanning fast.",
    words: [
      w("Span", "How many items you can hold in mind and repeat back.", "Your span grows with practice and good strategies."),
      w("Reverse", "In the opposite order, last one first.", "Tap the tiles in reverse to finish a backward span.", "reverse"),
      w("Chunking", "Grouping items together so they're easier to remember.", "Chunking four tiles into one shape helps memory."),
      w("Deadline", "The time limit before an answer counts as missed.", "Answer before the deadline closes the ring."),
      w("Scan", "Look across quickly to find something.", "Scan the row for either target symbol."),
    ],
  },
  {
    id: "results",
    title: "Your results",
    icon: "✦",
    blurb: "Understanding your score.",
    words: [
      w("Adaptive", "A test that picks harder or easier questions based on your answers.", "Because it's adaptive, everyone gets a different test."),
      w("Estimate", "A best guess based on the evidence so far.", "Your score is an estimate, so it comes with a range."),
      w("Range", "The span of scores that probably includes your true level (the confidence interval).", "A narrow range means the estimate is precise.", "range"),
      w("Percentile", "The percentage of people who would score lower than you.", "The 84th percentile means higher than 84 out of 100 people."),
      w("Domain", "One area of thinking, such as memory or spatial reasoning.", "Your profile shows a score for each domain."),
      w("Fluid reasoning", "Solving brand-new problems without relying on facts you've learned.", "Matrix puzzles are a classic test of fluid reasoning."),
      w("Working memory", "Holding information in mind while you use it.", "Backward span puts working memory to work."),
      w("Revision", "Changing an answer you had already started.", "Each revision is recorded in your process trace."),
    ],
  },
];

export const ALL_WORDS: Word[] = SHEETS.flatMap((s) => s.words);
