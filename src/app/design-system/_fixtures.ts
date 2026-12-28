/**
 * Illustrative sample data for the design-system playground only.
 * This is NOT the language dataset and must not be imported by product code.
 * The real, curated language content arrives with the language engine in Phase 3.
 */
import type { LanguageResultCardProps } from "@/components/lexora/language-result-card";
import type { BarChartData, LineChartData, TaskOneVisualData } from "@/writing/schema/content";
import type { ModelAnswerView } from "@/features/writing/load-model-answers";
import type { WritingAnalysis } from "@/writing/analysis/results";
import type { SavedAssessment } from "@/writing/self-assessment";

type SampleResult = Omit<LanguageResultCardProps, "saved" | "onSaveToggle" | "className"> & {
  id: string;
};

export const SAMPLE_RESULTS: SampleResult[] = [
  {
    id: "responsible-for",
    term: "responsible for",
    category: "preposition",
    meaning: "Having the duty to deal with something, or being the cause of it.",
    pattern: "be responsible for + noun / -ing",
    example: {
      text: "Local governments are responsible for maintaining public parks.",
      highlight: "responsible for",
    },
    note: "A common error is “responsible of”.",
    tags: ["neutral", "writing", "speaking"],
  },
  {
    id: "significant",
    term: "significant",
    category: "synonym",
    meaning: "Large or important enough to have a noticeable effect.",
    pattern: "a significant + increase / impact / role",
    example: {
      text: "Technology has played a significant role in reshaping education.",
      highlight: "significant",
    },
    note: "More precise than “important” when you mean size or effect.",
    tags: ["formal", "writing"],
  },
  {
    id: "in-contrast",
    term: "In contrast,",
    category: "linker",
    meaning: "Introduces a sentence that shows a clear difference from the previous one.",
    pattern: "In contrast, + clause",
    example: {
      text: "Urban populations grew rapidly. In contrast, rural areas saw a steady decline.",
      highlight: "In contrast,",
    },
    tags: ["formal", "writing"],
  },
  {
    id: "pose-a-threat",
    term: "pose a threat",
    category: "collocation",
    meaning: "To be a possible danger to someone or something.",
    pattern: "pose a (serious / significant) threat to + noun",
    example: {
      text: "Rising sea levels pose a serious threat to coastal cities.",
      highlight: "pose a serious threat",
    },
    tags: ["formal", "writing"],
  },
  {
    id: "i-see-your-point",
    term: "I see your point, but…",
    category: "expression",
    meaning: "Acknowledges another view politely before disagreeing with it.",
    pattern: "I see your point, but + clause",
    example: {
      text: "I see your point, but I think the costs outweigh the benefits.",
      highlight: "I see your point, but",
    },
    tags: ["neutral", "speaking"],
  },
  {
    id: "not-only-but-also",
    term: "Not only … but also …",
    category: "pattern",
    meaning: "Adds a second, often stronger, point to the first.",
    pattern: "Not only + auxiliary + subject + verb, but + subject + also …",
    example: {
      text: "Not only does exercise improve health, but it also reduces stress.",
      highlight: "Not only",
    },
    note: "Inverts the subject and auxiliary after “Not only”.",
    tags: ["formal", "writing", "speaking"],
  },
];

export const SAMPLE_QUERIES = [
  "synonyms for important",
  "preposition after responsible",
  "I want to express contrast",
  "I want to disagree politely",
  "natural speaking alternative to furthermore",
];

export const SAMPLE_BANK: {
  term: string;
  category: SampleResult["category"];
  status: "new" | "learning" | "due" | "known";
  nextReview: string;
  accuracy: number;
}[] = [
  {
    term: "responsible for",
    category: "preposition",
    status: "due",
    nextReview: "Today",
    accuracy: 62,
  },
  {
    term: "pose a threat",
    category: "collocation",
    status: "learning",
    nextReview: "In 2 days",
    accuracy: 78,
  },
  {
    term: "In contrast,",
    category: "linker",
    status: "known",
    nextReview: "In 24 days",
    accuracy: 96,
  },
  { term: "significant", category: "synonym", status: "new", nextReview: "Tomorrow", accuracy: 0 },
  {
    term: "Not only … but also …",
    category: "pattern",
    status: "learning",
    nextReview: "In 4 days",
    accuracy: 71,
  },
];

type SampleVisual<T = TaskOneVisualData> = { name: string; note: string; visual: T };

/** Task 1 charts with invented figures. The last two have as many series as the format allows. */
export const SAMPLE_CHARTS: SampleVisual<LineChartData | BarChartData>[] = [
  {
    name: "Line graph",
    note: "Three lines that cross",
    visual: {
      kind: "line",
      title: "Ways of getting to work in Linton, 2000–2020",
      text_alternative:
        "Car use fell from 52% to 31%, and cycling rose from 8% to 33%. Bus use stayed near 30%.",
      category_axis: { label: "Year", categories: ["2000", "2005", "2010", "2015", "2020"] },
      value_axis: { label: "Share of commuters", unit: "%", min: 0, max: 60 },
      series: [
        { id: "car", label: "Car", values: [52, 50, 46, 38, 31] },
        { id: "bus", label: "Bus", values: [30, 31, 29, 30, 29] },
        { id: "bicycle", label: "Bicycle", values: [8, 11, 19, 27, 33] },
      ],
    },
  },
  {
    name: "Bar chart",
    note: "Vertical, two series",
    visual: {
      kind: "bar",
      title: "Books borrowed from one library, 2010 and 2020",
      text_alternative:
        "Fiction was borrowed most in both years. Travel books fell by half, and science rose.",
      orientation: "vertical",
      category_axis: { label: "Subject", categories: ["Fiction", "History", "Science", "Travel"] },
      value_axis: { label: "Number of books", unit: "books", min: 0, max: 1500 },
      series: [
        { id: "y2010", label: "2010", values: [1280, 640, 410, 760] },
        { id: "y2020", label: "2020", values: [1430, 590, 720, 380] },
      ],
    },
  },
  {
    name: "Horizontal bar chart",
    note: "Long category names",
    visual: {
      kind: "bar",
      title: "Time spent on household tasks, by age group",
      text_alternative: "People over 60 spent more time on every task than people aged 18 to 30.",
      orientation: "horizontal",
      category_axis: {
        label: "Task",
        categories: ["Cooking and cleaning", "Repairs", "Looking after pets", "Food shopping"],
      },
      value_axis: { label: "Time spent", unit: "hours a week", min: 0, max: 12 },
      series: [
        { id: "younger", label: "Aged 18 to 30", values: [5.5, 1, 2, 2.5] },
        { id: "older", label: "Over 60", values: [10.5, 3, 4.5, 4] },
      ],
    },
  },
  {
    name: "Horizontal bar chart, one series",
    note: "Category names as long as the format allows, on two lines on a phone",
    visual: {
      kind: "bar",
      title: "Satisfaction with public services in Linton",
      text_alternative:
        "Residents were happiest with libraries, at 82%, and least happy with road repairs, at 31%.",
      orientation: "horizontal",
      category_axis: {
        label: "Service",
        categories: [
          "Community programmes",
          "Environmental health",
          "Libraries",
          "Road repairs",
          "Waste and recycling",
        ],
      },
      value_axis: { label: "Satisfied residents", unit: "%", min: 0, max: 100 },
      series: [{ id: "satisfied", label: "Satisfied", values: [64, 47, 82, 31, 58] }],
    },
  },
  {
    name: "Line graph at the limits",
    note: "Six lines and twelve months; the plot scrolls sideways",
    visual: {
      kind: "line",
      title: "Average temperature in six cities",
      text_alternative:
        "Every city was warmest in July or August. Norhaven was the coldest all year, and below zero from December to March.",
      category_axis: {
        label: "Month",
        categories: [
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ],
      },
      value_axis: { label: "Average temperature", unit: "°C" },
      series: [
        { id: "a", label: "Norhaven", values: [-8, -7, -2, 3, 9, 14, 17, 16, 11, 5, 0, -6] },
        { id: "b", label: "Eastmere", values: [2, 3, 6, 10, 14, 18, 20, 20, 16, 11, 6, 3] },
        { id: "c", label: "Calder Bay", values: [9, 9, 11, 13, 16, 19, 22, 23, 20, 16, 12, 10] },
        { id: "d", label: "Port Sable", values: [14, 15, 17, 20, 24, 28, 31, 31, 28, 23, 18, 15] },
        { id: "e", label: "Highmoor", values: [-1, 0, 3, 7, 11, 15, 18, 17, 13, 8, 3, 0] },
        { id: "f", label: "San Orel", values: [19, 20, 22, 24, 26, 28, 29, 29, 28, 25, 22, 20] },
      ],
    },
  },
  {
    name: "Bar chart with five series",
    note: "The most the format allows, with values below zero",
    visual: {
      kind: "bar",
      title: "Change in visitor numbers at four museums",
      text_alternative:
        "Every museum lost visitors in 2020. The Rail Museum fell furthest, by 42%, and the Science Museum recovered most, by 38% in 2022.",
      orientation: "vertical",
      category_axis: { label: "Museum", categories: ["City", "Rail", "Science", "Toys"] },
      value_axis: { label: "Change on the year before", unit: "%" },
      series: [
        { id: "y2018", label: "2018", values: [4, -2, 6, 3] },
        { id: "y2019", label: "2019", values: [5, 1, 8, -4] },
        { id: "y2020", label: "2020", values: [-35, -42, -30, -28] },
        { id: "y2021", label: "2021", values: [12, 9, 21, 15] },
        { id: "y2022", label: "2022", values: [22, 17, 38, 12] },
      ],
    },
  },
];

/** The other Task 1 visuals with invented figures, each kind also at the format's limits. */
export const SAMPLE_VISUALS: SampleVisual[] = [
  {
    name: "Maps",
    note: "Every kind of feature, a bridge, a crossing and names moved out of their way",
    visual: {
      kind: "map",
      title: "Farmland before and after a bypass was built",
      text_alternative:
        "A bypass now crosses the river and the old lane, and a farm shop with a car park stands where the north of the orchard was.",
      maps: [
        {
          label: "2005",
          features: [
            { kind: "water", label: "River", x: 0, y: 0, w: 3, h: 12, label_at: "start" },
            { kind: "road", label: "Old lane", x: 12.5, y: 0, w: 2, h: 12, label_at: "end" },
            { kind: "green", label: "Orchard", x: 4, y: 0.5, w: 7.5, h: 6, label_at: "middle" },
            { kind: "green", label: "Pasture", x: 4, y: 8.5, w: 7.5, h: 3, label_at: "middle" },
          ],
        },
        {
          label: "2025",
          features: [
            { kind: "water", label: "River", x: 0, y: 0, w: 3, h: 12, label_at: "start" },
            { kind: "road", label: "Old lane", x: 12.5, y: 0, w: 2, h: 12, label_at: "end" },
            {
              kind: "building",
              label: "Farm shop",
              x: 4,
              y: 0.5,
              w: 4,
              h: 2.5,
              label_at: "middle",
            },
            { kind: "open", label: "Car park", x: 8.5, y: 0.5, w: 3, h: 2.5, label_at: "middle" },
            { kind: "green", label: "Orchard", x: 4, y: 3.5, w: 7.5, h: 3, label_at: "middle" },
            { kind: "road", label: "Bypass", x: 0, y: 7, w: 16, h: 1, label_at: "middle" },
            { kind: "green", label: "Pasture", x: 4, y: 8.5, w: 7.5, h: 3, label_at: "middle" },
          ],
        },
      ],
    },
  },
  {
    name: "Pie charts",
    note: "Two pies that share six segments",
    visual: {
      kind: "pie",
      title: "What one bakery sold, 2010 and 2020",
      text_alternative:
        "Bread stayed the largest share but fell from 46% to 34%. Cakes and hot drinks both grew.",
      segments: [
        { id: "bread", label: "Bread" },
        { id: "cakes", label: "Cakes and pastries" },
        { id: "sandwiches", label: "Sandwiches" },
        { id: "drinks", label: "Hot drinks" },
        { id: "biscuits", label: "Biscuits" },
        { id: "other", label: "Other" },
      ],
      charts: [
        { label: "2010", values: [46, 18, 14, 9, 8, 5] },
        { label: "2020", values: [34, 24, 13, 19, 4, 6] },
      ],
    },
  },
  {
    name: "Pie charts at the limits",
    note: "Four pies, eight segments, small slices and a zero",
    visual: {
      kind: "pie",
      title: "Passengers on four ferry routes, by reason for travel",
      text_alternative:
        "Commuting was the main reason on the harbour route and holidays on the island route. No one used the night route for school.",
      segments: [
        { id: "commuting", label: "Commuting" },
        { id: "holidays", label: "Holidays" },
        { id: "family", label: "Visiting family" },
        { id: "shopping", label: "Shopping" },
        { id: "school", label: "School" },
        { id: "business", label: "Business trips" },
        { id: "medical", label: "Medical visits" },
        { id: "other", label: "Other" },
      ],
      charts: [
        { label: "Harbour route", values: [41.5, 24.5, 12, 9.5, 6, 3.5, 2, 1] },
        { label: "Island route", values: [6, 58, 15, 7, 5, 4, 3, 2] },
        { label: "Night route", values: [22, 31, 25, 2, 0, 14, 1, 5] },
        { label: "River route", values: [80, 4, 3, 3, 3, 3, 2, 2] },
      ],
    },
  },
  {
    name: "Table",
    note: "Figures and words in the same columns",
    visual: {
      kind: "table",
      title: "Items handed in at a lost-property office, 2005–2020",
      text_alternative:
        "Umbrellas were the most common item in every year. There is no record of headphones before 2015.",
      unit: "items a month",
      row_header: "Item",
      columns: ["2005", "2010", "2015", "2020"],
      rows: [
        { label: "Umbrellas", values: [85, 92, 88, 61] },
        { label: "Gloves and scarves", values: [64, 58, 60, 47] },
        { label: "Mobile phones", values: [21, 37, 42, 30] },
        { label: "Headphones", values: ["no record", "no record", 18, 33] },
      ],
    },
  },
  {
    name: "Table at the limits",
    note: "Six columns and ten rows; scrolls on a phone, with the row names in view",
    visual: {
      kind: "table",
      title: "Ten invented towns in one year",
      text_alternative:
        "Harrowgate Mills was the largest town and grew fastest. Three towns lost people.",
      row_header: "Town",
      columns: [
        "Population",
        "Change (%)",
        "Homes",
        "Schools",
        "Average rent (£)",
        "Main employer",
      ],
      rows: [
        { label: "Harrowgate Mills", values: [128400, 4.2, 51200, 34, 940, "Hospital"] },
        { label: "Port Ellery", values: [96250, 1.8, 40100, 27, 1015, "Docks"] },
        { label: "Saint Orrin on the Water", values: [74900, -0.6, 33800, 21, 870, "Tourism"] },
        { label: "Brackwell", values: [61300, 2.1, 25400, 18, 760, "Car factory"] },
        { label: "Nether Tolling", values: [48750, 0.4, 20900, 14, 705, "University"] },
        { label: "Cresswick", values: [39200, -2.3, 17600, 12, 640, "Paper mill"] },
        { label: "Linton Vale", values: [27800, 3.5, 11300, 8, 810, "Film studio"] },
        { label: "Oddminster", values: [15400, 0, 6900, 5, 590, "Farming"] },
        { label: "Fenn", values: [8150, -1.1, 3700, 3, 555, "Farming"] },
        { label: "Upper Dray", values: [2960, 0.9, 1400, 1, 520, "Quarry"] },
      ],
    },
  },
  {
    name: "Process",
    note: "Seven stages, with the longest label and description allowed",
    visual: {
      kind: "process",
      title: "How a reusable lunch box is made",
      text_alternative:
        "A linear process of seven stages, from plastic pellets arriving at a factory to boxes being sent to shops.",
      cycle: false,
      stages: [
        { id: "deliver", label: "Delivery", description: "Plastic pellets arrive by lorry." },
        {
          id: "melt",
          label: "Melting",
          description: "The pellets are heated until they become a thick liquid.",
        },
        {
          id: "mould",
          label: "Moulding the lid and the base separately",
          description:
            "The liquid is pressed into two metal moulds, one for the lid and one for the base, and held there until both are firm enough.",
        },
        { id: "cool", label: "Cooling" },
        { id: "check", label: "Checking", description: "Workers remove any box with a crack." },
        { id: "pack", label: "Packing", description: "Boxes are packed in groups of twelve." },
        { id: "send", label: "Delivery to shops" },
      ],
    },
  },
  {
    name: "Process that repeats",
    note: "Five stages, the last leading back to the first",
    visual: {
      kind: "process",
      title: "The life of a library book",
      text_alternative:
        "A cycle of five stages: a book is borrowed, read, returned, checked and put back on the shelf.",
      cycle: true,
      stages: [
        {
          id: "shelve",
          label: "On the shelf",
          description: "Readers find the book by its number.",
        },
        { id: "borrow", label: "Borrowing", description: "The reader scans the book at a desk." },
        { id: "read", label: "Reading", description: "The reader keeps it for up to three weeks." },
        { id: "return", label: "Returning" },
        { id: "check", label: "Checking", description: "Staff repair any damage." },
      ],
    },
  },
];

/** A model answer for the viewer's sample (P10.8b). Invented, like every sample here. */
export const SAMPLE_MODEL_ANSWER: ModelAnswerView = {
  id: "sample-model-answer",
  intro: "This answer groups the clubs by how they changed, with an overview before any figures.",
  estimatedBand: 7.5,
  status: "published",
  paragraphs: [
    "The bar chart compares how many students joined five clubs at one school in two years.",
    "Overall, most clubs grew, and coding changed the most. Music, in contrast, lost members.",
  ],
  notes: [
    {
      id: "overall",
      phrase: "Overall,",
      kind: "linking",
      note: "Signals the overview: the main trends before any figures.",
      span: { paragraph: 1, start: 0, end: 8 },
      link: { href: "/language/overall", label: "overall" },
    },
    {
      id: "in-contrast",
      phrase: "in contrast",
      kind: "linking",
      note: "Moves to the club that behaved differently.",
      span: { paragraph: 1, start: 62, end: 73 },
      link: null,
    },
  ],
};

/** What a writing check finds in a short invented text (P10.5a). Sample data. */
export const SAMPLE_ANALYSIS_TEXT =
  "However, many parents work late, and we need to discuss about this. However, schools close at three. In addition, important clubs are important only if children can reach them. However, an important bus is important too. It depends of the town.";
const sampleOccurrences = (words: RegExp) =>
  [...SAMPLE_ANALYSIS_TEXT.matchAll(words)].map(({ index, 0: text }) => ({
    start: index,
    end: index + text.length,
    text,
  }));
export const SAMPLE_ANALYSIS: WritingAnalysis = {
  mistakes: [
    {
      id: "discuss.talk-about:about",
      wrong: "We need to discuss about this problem.",
      right: "We need to discuss this problem.",
      explanation: "Discuss takes a direct object, with no preposition.",
      headword: "discuss",
      href: "/language/discuss",
      occurrences: sampleOccurrences(/discuss about this/g),
    },
    {
      id: "depend-on.rely:of",
      wrong: "Many families depend of one income.",
      right: "Many families depend on one income.",
      explanation: "Depend takes on, never of.",
      headword: "depend on",
      href: "/language/depend-on",
      usage: "depend on + noun",
      occurrences: sampleOccurrences(/depends of/g),
    },
  ],
  linkers: [
    {
      senseId: "however.contrast",
      headword: "however",
      function: "contrast",
      occurrences: sampleOccurrences(/However/g),
      overused: true,
      suggestions: [
        {
          senseId: "nevertheless.contrast",
          term: "nevertheless",
          href: "/language/nevertheless",
          relation: "more_formal",
          note: "Sample note on how the two differ.",
        },
      ],
    },
    {
      senseId: "in-addition.addition",
      headword: "in addition",
      function: "addition",
      occurrences: sampleOccurrences(/In addition/g),
      overused: false,
      suggestions: [],
    },
  ],
  repeated: [
    {
      kind: "word",
      label: "important",
      forms: ["important"],
      occurrences: sampleOccurrences(/important/g),
      suggestions: [
        {
          senseId: "significant.notable",
          term: "significant",
          href: "/language/significant",
          relation: "synonym",
        },
      ],
    },
  ],
};

/** Two self-assessments of one attempt, newest first (P10.7b). Sample data. */
export const SAMPLE_ASSESSMENTS_NOW = "2026-12-20T10:00:00.000Z";
export const SAMPLE_ASSESSMENTS: SavedAssessment[] = [
  {
    id: "sample-assessment-2",
    ratings: {
      taskAchievementResponse: 7,
      coherenceCohesion: 6,
      lexicalResource: 6,
      grammarAccuracy: 6,
    },
    notes: "The overview is clearer now. Still too few linking words between the paragraphs.",
    createdAt: "2026-12-20T09:00:00.000Z",
  },
  {
    id: "sample-assessment-1",
    ratings: {
      taskAchievementResponse: 5,
      coherenceCohesion: 6,
      lexicalResource: 6,
      grammarAccuracy: 5,
    },
    notes: null,
    createdAt: "2026-12-17T09:00:00.000Z",
  },
];
