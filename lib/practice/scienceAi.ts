import type { Rng, Template } from "./generators";

// Question generators for the Class 8 science and CBSE AI lessons. Most
// science and AI answers are words, not numbers, so these draw from small
// banks of real situations and vary the wording. Every question carries the
// phrases that would wrongly contain the answer ("non-contact" contains
// "contact") as reject phrases. The same property tests as the maths
// generators apply (tests/unit/generators.test.ts).

const FORCES = "sci-forces";
const PRESSURE = "sci-pressure";
const MATTER = "sci-matter";
const AI_INTRO = "ai-what-is-ai";
const AI_CYCLE = "ai-project-cycle";
const AI_EVAL = "ai-evaluation";
const ELECTRICITY = "sci-electricity";
const AI_NLP = "ai-nlp";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const NOT_CONTACT = ["non contact", "noncontact", "not contact", "no contact", "not a contact"];

// ---------- Exploring forces ----------

const PUSH_PULL: [action: string, kind: "push" | "pull", why: string][] = [
  ["kicking a football", "push", "The ball moves away from your foot"],
  ["drawing water from a well with a rope", "pull", "The bucket comes up towards you"],
  ["pressing a doorbell", "push", "The button moves away from your finger"],
  ["plucking a mango from a branch", "pull", "The mango comes towards your hand"],
  ["lifting a school bag off the floor", "pull", "The bag comes up towards you"],
  ["squeezing toothpaste out of a tube", "push", "Your fingers press the paste away and out"],
  ["hitting a cricket ball with a bat", "push", "The ball moves away from the bat"],
  ["taking a book out of a tight bag", "pull", "The book comes towards you"],
  ["a bullock moving a cart tied behind it", "pull", "The cart is drawn along towards the bullock"],
  ["shutting a cupboard door by pressing it", "push", "The door moves away from your hand"],
  ["opening a drawer by its handle", "pull", "The drawer comes towards you"],
  ["pressing a key on a keyboard", "push", "The key moves away from your finger"],
];

const CONTACT: [situation: string, kind: "contact" | "non-contact", why: string, friction?: boolean][] = [
  ["Friction slows down a rolling ball", "contact", "Friction acts only where the ball and the ground touch", true],
  ["A magnet pulls an iron pin towards it from a short distance", "non-contact", "The magnet pulls across a gap without touching"],
  ["A mango falls from a tree to the ground", "non-contact", "Gravity pulls the mango down without touching it"],
  ["A rubbed balloon pulls tiny bits of paper towards it", "non-contact", "The electrostatic force works across a gap"],
  ["Your muscles lift a bucket of water", "contact", "Your hand holds the bucket"],
  ["You push a heavy door open", "contact", "Your hands touch the door"],
  ["The Earth keeps the Moon moving around it", "non-contact", "Gravity acts across space without touching"],
  ["Brakes slow down a moving cycle", "contact", "The brake pads rub against the wheel", true],
  ["A comb rubbed in dry hair pulls small bits of paper", "non-contact", "The electrostatic force works without touching"],
  ["A magnet under a table moves a steel clip on top of it", "non-contact", "The magnetic force works through the table, without touching the clip"],
  ["Your shoes grip the floor so you do not slip", "contact", "Friction acts where the shoes touch the floor", true],
  ["A bowler's hand throws a cricket ball", "contact", "The hand touches the ball while throwing it"],
];

const EFFECTS: [situation: string, effect: "speed" | "direction" | "shape"][] = [
  ["You press a ball of dough flat to make a roti", "shape"],
  ["You squeeze a wet sponge", "shape"],
  ["You stretch a rubber band", "shape"],
  ["You crush an empty paper cup", "shape"],
  ["You turn the handlebar to take a cycle round a corner", "direction"],
  ["A footballer taps a rolling ball to one side without slowing it", "direction"],
  ["A car goes round a curve in the road at a steady speed", "direction"],
  ["You push a stopped cart and it starts to roll", "speed"],
  ["A rider presses the brakes of a moving cycle", "speed"],
  ["A fielder catches a moving ball", "speed"],
  ["A cyclist pedals harder on a straight road", "speed"],
  ["The wind pushes a sailing boat faster in a straight line", "speed"],
];

// ---------- Pressure, winds and storms ----------

const PRESSURE_THINGS: [what: string][] = [
  ["A box"],
  ["A cupboard"],
  ["A stack of books"],
  ["A water tank"],
  ["A statue"],
];

const PLACES = ["the sea", "the land", "the lake", "the desert", "the valley", "the hills", "the city", "the forest", "the coast", "the plains"];

// ---------- Elements, compounds and mixtures ----------

type Kind = "element" | "compound" | "mixture";
const SUBSTANCES: [name: string, kind: Kind][] = [
  ["iron", "element"],
  ["oxygen", "element"],
  ["gold", "element"],
  ["copper", "element"],
  ["carbon", "element"],
  ["hydrogen", "element"],
  ["silver", "element"],
  ["aluminium", "element"],
  ["nitrogen", "element"],
  ["water", "compound"],
  ["table salt", "compound"],
  ["sugar", "compound"],
  ["carbon dioxide", "compound"],
  ["air", "mixture"],
  ["salt water", "mixture"],
  ["soil", "mixture"],
  ["lemonade", "mixture"],
  ["muddy water", "mixture"],
];

const WHY_KIND: Record<Kind, string> = {
  element: "is made of only one kind of atom, so it is an element",
  compound: "is made of elements joined chemically, so it is a compound",
  mixture: "has substances mixed but not joined, so it is a mixture",
};

type Method = "magnet" | "filtering" | "evaporation";
const SEPARATIONS: [task: string, method: Method][] = [
  ["get iron filings out of sand", "magnet"],
  ["get sand out of water", "filtering"],
  ["get salt back from salt water", "evaporation"],
  ["separate tea leaves from tea", "filtering"],
  ["pick iron nails out of sawdust", "magnet"],
  ["separate chalk powder from water", "filtering"],
  ["get sugar back from sugar water", "evaporation"],
  ["pick steel pins out of a bowl of rice", "magnet"],
  ["get clean water from muddy water", "filtering"],
];
const METHOD: Record<Method, { accept: string[]; why: string }> = {
  magnet: { accept: ["with a magnet", "using a magnet"], why: "A magnet pulls the iron or steel out and leaves the rest" },
  filtering: { accept: ["filter", "filtration", "by filtering"], why: "Filtering holds back the solid bits and lets the water through" },
  evaporation: {
    accept: ["evaporating", "evaporate", "boiling", "boil it", "heating"],
    why: "Heating dries the water away and leaves the solid behind. That is evaporation",
  },
};

// ---------- AI ----------

const RULES_OR_LEARNING: [system: string, kind: "learning" | "rules"][] = [
  ["an email app that learned what spam looks like from millions of emails people marked as spam", "learning"],
  ["a phone keyboard that suggests your next word after studying how people usually type", "learning"],
  ["a maps app that predicts traffic from the movement of many phones", "learning"],
  ["a crop app trained on thousands of photos of healthy and diseased leaves", "learning"],
  ["voice typing that was trained on many hours of recorded speech", "learning"],
  ["a shopping app that suggests things based on what similar people bought", "learning"],
  ["a calculator", "rules"],
  ["a school bell that rings at the same fixed times every day", "rules"],
  ["a cash machine that gives money only after the right PIN is typed", "rules"],
  ["a traffic light that changes every 60 seconds", "rules"],
  ["a washing machine that runs the same programme every time", "rules"],
  ["a lift that goes to the floor whose button is pressed", "rules"],
];

type Domain = "data" | "computer vision" | "natural language processing";
const DOMAINS: [app: string, domain: Domain][] = [
  ["An app translates Hindi speech into English", "natural language processing"],
  ["A chatbot answers questions typed in messages", "natural language processing"],
  ["A voice assistant sets an alarm when you ask it out loud", "natural language processing"],
  ["An email app suggests short replies to a message", "natural language processing"],
  ["An app decides whether film reviews are happy or angry", "natural language processing"],
  ["A camera reads the number plates of passing cars", "computer vision"],
  ["An app spots diseased leaves in photos of crops", "computer vision"],
  ["Face unlock recognises the owner of a phone", "computer vision"],
  ["A system counts cars in traffic videos", "computer vision"],
  ["A shop checkout recognises fruit held in front of a camera", "computer vision"],
  ["A model predicts tomorrow's rainfall from past weather records", "data"],
  ["A model predicts exam results from past marks and attendance", "data"],
  ["A model predicts house prices from their size and location", "data"],
  ["A model predicts next month's electricity use from past bills", "data"],
];
const DOMAIN_ANSWER: Record<Domain, { accept: string[]; reject: string[]; why: string }> = {
  data: {
    accept: ["statistical data", "data science"],
    reject: ["computer vision", "natural language", "nlp"],
    why: "It learns from numbers and records, so it belongs to the data domain",
  },
  "computer vision": {
    accept: ["vision"],
    reject: ["natural language", "nlp"],
    why: "It learns from images or video, so it is computer vision",
  },
  "natural language processing": {
    accept: ["nlp", "natural language", "language processing"],
    reject: ["computer vision"],
    why: "It works with human language, spoken or written, so it is natural language processing",
  },
};

const STAGES: [name: string, accept: string[]][] = [
  ["problem scoping", ["scoping", "problem scope", "scoping the problem"]],
  ["data acquisition", ["acquisition", "collecting data", "data collection", "acquiring data"]],
  ["data exploration", ["exploration", "exploring the data", "explore the data"]],
  ["modelling", ["modeling", "building the model", "model building"]],
  ["evaluation", ["evaluating", "evaluate", "testing the model"]],
  ["deployment", ["deploy", "deploying", "deploying the model"]],
];

type W = "who" | "what" | "where" | "why";
const SCOPING: [project: string, lines: Record<W, string>][] = [
  [
    "a pest warning app",
    {
      who: "Cotton farmers in villages near Bharuch",
      what: "Pests destroy much of the crop before farmers notice them",
      where: "In cotton fields during the monsoon months",
      why: "Farmers would lose less crop and earn more",
    },
  ],
  [
    "a reading app",
    {
      who: "Students in Classes 8 to 10 who are blind or have low vision",
      what: "Most study material is printed and cannot be heard",
      where: "At home and in school, often with no reader nearby",
      why: "Students could study on their own and keep up with their class",
    },
  ],
  [
    "a water leak alert",
    {
      who: "Families living in a housing colony",
      what: "Water leaks from hidden pipes go unnoticed for weeks",
      where: "In the underground pipes and overhead tanks of the colony",
      why: "Less water would be wasted and bills would be lower",
    },
  ],
];
const W_MEANS: Record<W, string> = {
  who: "the people affected",
  what: "the problem itself",
  where: "the place or situation",
  why: "the benefit of solving it",
};

type Ethic = "training data" | "testing data" | "bias" | "privacy";
const ETHICS: [make: (r: Rng) => string, answer: Ethic, options: string][] = [
  [(r) => `A team shows a model ${r.pick([2000, 5000, 8000, 10000])} labelled photos so that it can learn.`, "training data", "training data or testing data"],
  [(r) => `A model learns to tell ripe mangoes from ${r.pick([3000, 6000, 9000])} examples marked ripe or unripe.`, "training data", "training data or testing data"],
  [(r) => `After learning, a model is checked on ${r.pick([500, 1000, 2000])} new photos it has never met.`, "testing data", "training data or testing data"],
  [(r) => `A team keeps back ${r.pick([200, 400, 800])} examples to check the finished model fairly.`, "testing data", "training data or testing data"],
  [() => "A voice model was trained only on city accents, and it often fails for village speakers.", "bias", "bias or privacy"],
  [() => "A face recogniser trained mostly on adults often fails for children.", "bias", "bias or privacy"],
  [() => "A hiring model learned from old records in which mostly men were chosen, so it prefers men.", "bias", "bias or privacy"],
  [() => "An app records people's voices without asking them.", "privacy", "bias or privacy"],
  [() => "A school shares students' marks and home addresses with a company without permission.", "privacy", "bias or privacy"],
  [() => "A photo app uploads every picture on a phone without telling its owner.", "privacy", "bias or privacy"],
];
const ETHIC_ANSWER: Record<Ethic, { accept: string[]; why: string }> = {
  "training data": { accept: ["training", "training set", "train data"], why: "The examples a model learns from are its training data" },
  "testing data": { accept: ["test data", "testing", "testing set", "test set"], why: "New data used to check a model is testing data, like a surprise test" },
  bias: { accept: ["biased", "data bias"], why: "The model treats some people unfairly because they were left out of the data. That is bias" },
  privacy: { accept: ["their privacy", "privacy rights"], why: "Using people's data without permission breaks their privacy" },
};

type Result = "true positive" | "true negative" | "false positive" | "false negative";
const RESULTS: Result[] = ["true positive", "true negative", "false positive", "false negative"];
const SCENARIOS: [model: string, saidYes: string, saidNo: string, realYes: string, realNo: string][] = [
  ["A rain model", "says it will rain", "says it will not rain", "it really rains", "it stays dry"],
  ["A smoke alarm", "rings", "stays silent", "there really is a fire", "there is no fire"],
  ["A spam filter", "marks an email as spam", "lets an email into the inbox", "the email really is spam", "the email is a real message"],
  ["A disease screening model", "says a person is sick", "says a person is healthy", "the person really is sick", "the person is healthy"],
  ["A flood warning model", "warns of a flood", "says there will be no flood", "a flood really comes", "no flood comes"],
  ["A fruit sorting model", "says a mango is ripe", "says a mango is not ripe", "the mango really is ripe", "the mango is not ripe"],
];

const WORSE: [situation: string, positive: string, worse: "false positive" | "false negative", why: string][] = [
  ["A model screens people for a serious disease.", "it says the person is sick", "false negative", "a sick person would go home without treatment"],
  ["A model warns villages about floods.", "it warns of a flood", "false negative", "people would not leave in time"],
  ["A smoke alarm listens for fires.", "it rings", "false negative", "a real fire would go unnoticed"],
  ["A self-driving car looks for people on the road.", "it sees a person", "false negative", "the car might not stop for someone"],
  ["A model checks bridges for dangerous cracks.", "it reports a crack", "false negative", "a weak bridge would stay open"],
  ["A spam filter sorts emails.", "it marks an email as spam", "false positive", "an important real email would be hidden"],
  ["Face unlock checks who is holding a phone.", "it decides the person is the owner", "false positive", "a stranger could open the phone"],
  ["A model flags students it thinks cheated in an exam.", "it flags a student", "false positive", "an honest student would be wrongly accused"],
  ["A camera model decides which drivers get a fine.", "it fines a driver", "false positive", "an innocent driver would be fined"],
];

// ---------- Electricity: heating and magnetic effects ----------

const CIRCUITS: [situation: string, state: "open" | "closed", why: string][] = [
  ["A torch has a fresh cell, but its switch is off", "open", "The switch makes a gap in the loop"],
  ["A wire has come loose from the bulb holder", "open", "The loose wire makes a gap in the loop"],
  ["The switch is on and every wire is joined from the cell to the bulb and back", "closed", "The loop is complete"],
  ["The bulb in a circuit is glowing brightly", "closed", "A bulb glows only when the loop is complete"],
  ["The filament inside the bulb has broken", "open", "The broken filament makes a gap in the loop"],
  ["You press the switch of a doorbell and it rings", "closed", "Pressing the switch completes the loop"],
  ["One wire is cut in the middle", "open", "The cut makes a gap in the loop"],
  ["A fuse has melted in the main switch box", "open", "The melted fuse makes a gap in the loop"],
  ["A table lamp is switched on and lights up the page", "closed", "The light shows the loop is complete"],
  ["A plastic strip sits between the cell and the wire in a new toy", "open", "Plastic is an insulator, so it makes a gap"],
];

const MATERIALS: [thing: string, kind: "conductor" | "insulator"][] = [
  ["a copper wire", "conductor"],
  ["an iron nail", "conductor"],
  ["an aluminium spoon", "conductor"],
  ["a steel key", "conductor"],
  ["a silver coin", "conductor"],
  ["a brass tap", "conductor"],
  ["a plastic ruler", "insulator"],
  ["a rubber eraser", "insulator"],
  ["a dry wooden stick", "insulator"],
  ["a glass bangle", "insulator"],
  ["a cotton thread", "insulator"],
  ["a paper strip", "insulator"],
];
const NOT_CONDUCTOR = ["non conductor", "nonconductor", "not a conductor", "bad conductor", "poor conductor"];

const DEVICES: [device: string, effect: "heating" | "magnetic", what: string][] = [
  ["an electric iron", "heating", "it gets hot to press clothes"],
  ["an electric kettle", "heating", "it heats water"],
  ["a toaster", "heating", "it heats bread"],
  ["a room heater", "heating", "it warms the room"],
  ["an immersion rod", "heating", "it heats a bucket of water"],
  ["a fuse wire that melts when too much current flows", "heating", "it melts because it gets hot"],
  ["an old filament bulb", "heating", "its thin wire glows because it is white hot"],
  ["an electric bell", "magnetic", "an electromagnet pulls its small hammer"],
  ["a crane lifting scrap iron with a big coil", "magnetic", "an electromagnet pulls the iron up"],
  ["the motor that spins a ceiling fan", "magnetic", "magnets and coils push the fan round"],
  ["a loudspeaker", "magnetic", "a coil and a magnet move the speaker to make sound"],
];

const COIL_TURNS = [20, 30, 40, 50, 60, 80, 100, 150];
const turns = (k: number) => `${k} turns`;
const cells = (k: number) => (k === 1 ? "one cell" : `${k} cells`);

// ---------- Natural language processing ----------

const REVIEWS: [text: string, feeling: "positive" | "negative"][] = [
  ["the phone is fast and the battery lasts all day", "positive"],
  ["the bus was late and the seats were dirty", "negative"],
  ["the teacher explained everything clearly", "positive"],
  ["the movie was boring and far too long", "negative"],
  ["I love how simple this app is", "positive"],
  ["the shoes broke after one week", "negative"],
  ["the food was tasty and the staff were kind", "positive"],
  ["nobody answered my call for three days", "negative"],
  ["this is the best book I have read this year", "positive"],
  ["the mangoes were sour and half of them were rotten", "negative"],
  ["the delivery came early and the box was well packed", "positive"],
  ["the sound keeps cutting out and it hurts my ears", "negative"],
];

const SENTENCES = [
  "Raju likes ripe mangoes",
  "Meena reads a story",
  "birds fly south in winter",
  "the train is late today",
  "my sister plays cricket every evening",
  "rain helps the crops grow",
  "we planted a neem tree near the school gate",
  "computers can learn from data",
  "the cat sleeps",
  "Asha sings well",
  "please close the door",
  "my grandfather tells funny stories after dinner",
];

const STEMS: [word: string, stem: string, ending: string][] = [
  ["playing", "play", "i n g"],
  ["jumped", "jump", "e d"],
  ["books", "book", "s"],
  ["walking", "walk", "i n g"],
  ["helped", "help", "e d"],
  ["trees", "tree", "s"],
  ["singing", "sing", "i n g"],
  ["talked", "talk", "e d"],
  ["reads", "read", "s"],
  ["cooking", "cook", "i n g"],
  ["climbed", "climb", "e d"],
  ["birds", "bird", "s"],
];

const BOTS: [description: string, kind: "script bot" | "smart bot"][] = [
  ["A bank bot only says: press 1 for your balance, or press 2 for a cheque book.", "script bot"],
  ["A helper bot understands a question however you word it, and gets better with more data.", "smart bot"],
  ["A ticket bot shows three fixed buttons and cannot answer anything else.", "script bot"],
  ["A voice assistant answers questions asked in many different ways.", "smart bot"],
  ["A pizza shop bot only offers two choices: order a pizza or track an order.", "script bot"],
  ["A study bot learns which topics you find hard and changes its questions.", "smart bot"],
  ["A railway bot replies with the same fixed menu whatever you type.", "script bot"],
  ["A shopping bot understands you when you say you need something cheap for a birthday.", "smart bot"],
  ["A school bot only answers if you type one of five fixed words.", "script bot"],
  ["A farming bot understands questions in Hindi or English and learns from new questions.", "smart bot"],
];

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
/** "1 true positive", "3 true positives". */
const n = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export const SCIENCE_AI_TEMPLATES: Template[] = [
  // ----- Exploring forces -----
  {
    id: "sci-push-pull",
    lessonId: FORCES,
    conceptId: "force-meaning",
    make(r) {
      const [action, kind, why] = r.pick(PUSH_PULL);
      const prompt = r.pick([`Is ${action} a push or a pull?`, `${cap(action)}: is that a push or a pull?`]);
      return {
        prompt,
        expected: kind,
        type: "short-answer",
        hints: ["Does the object move away from you, or towards you?"],
        explanation: `${why}, so it is a ${kind}.`,
        mis: [[kind === "push" ? "pull" : "push", "mis-push-pull"]],
      };
    },
  },
  {
    id: "sci-contact",
    lessonId: FORCES,
    conceptId: "contact-noncontact",
    make(r) {
      const [situation, kind, why, friction] = r.pick(CONTACT);
      const prompt = r.pick([`${situation}. Is that a contact or a non-contact force?`, `${situation}. Contact force or non-contact force?`]);
      const contact = kind === "contact";
      return {
        prompt,
        expected: kind,
        type: "short-answer",
        hints: ["Do the two things have to touch for the force to act?"],
        explanation: `${why}, so it is a ${kind} force.`,
        ...(contact ? { reject: NOT_CONTACT } : { accept: ["noncontact"] }),
        mis: contact ? (friction ? [["non-contact", "mis-friction-distance"]] : []) : [["contact", "mis-must-touch"]],
      };
    },
  },
  {
    id: "sci-force-effect",
    lessonId: FORCES,
    conceptId: "force-effects",
    make(r) {
      const [situation, effect] = r.pick(EFFECTS);
      const what = { speed: "how fast it moves changes", direction: "it goes a different way", shape: "it changes its form" }[effect];
      return {
        prompt: `${situation}. Does the force change its speed, its direction or its shape?`,
        expected: effect,
        type: "short-answer",
        hints: ["Is it moving faster or slower, turning, or changing form?"],
        explanation: `Here ${what}, so the force changes its ${effect}.`,
        mis: effect === "speed" ? [] : [["speed", "mis-effect-speed"]],
      };
    },
  },

  // ----- Pressure, winds and storms -----
  {
    id: "sci-pressure-calc",
    lessonId: PRESSURE,
    conceptId: "pressure-meaning",
    make(r) {
      const area = r.pick([2, 3, 4, 5, 8, 10]);
      const p = r.int(2, 30) * 5;
      const force = p * area;
      const [what] = r.pick(PRESSURE_THINGS);
      const prompt = r.pick([
        `A force of ${force} newtons acts on an area of ${area} square metres. What is the pressure in pascals?`,
        `${what} pushes down with a force of ${force} newtons on a base of ${area} square metres. What pressure does it make, in pascals?`,
      ]);
      return {
        prompt,
        expected: p,
        type: "numeric",
        accept: [`${p} pascals`],
        hints: ["Pressure is force divided by area.", `Work out ${force} divided by ${area}.`],
        explanation: `${force} divided by ${area} is ${p}, so the pressure is ${p} pascals.`,
        mis: [[force * area, "mis-multiply"]],
      };
    },
  },
  {
    id: "sci-depth",
    lessonId: PRESSURE,
    conceptId: "liquid-pressure",
    make(r) {
      const a = r.int(2, 20);
      const b = a + r.int(2, 20);
      const [first, second] = r.next() < 0.5 ? [a, b] : [b, a];
      const who = r.pick(["a diver", "a fish", "a submarine window", "a pebble in a lake"]);
      return {
        prompt: `Is the water pressure on ${who} greater at ${first} metres deep or at ${second} metres deep?`,
        expected: b,
        type: "numeric",
        accept: [`${b} metres`],
        hints: ["Where is there more water above?"],
        explanation: `At ${b} metres there is more water above, so the pressure is greater.`,
        mis: [[a, "mis-shallow"]],
      };
    },
  },
  {
    id: "sci-wind",
    lessonId: PRESSURE,
    conceptId: "air-wind",
    make(r) {
      const high = r.pick(PLACES);
      const low = r.pick(PLACES.filter((p) => p !== high));
      const bare = (s: string) => s.replace(/^the /, "");
      const [o1, o2] = r.next() < 0.5 ? [[high, low], [low, high]] : [[low, high], [high, low]];
      return {
        prompt: `Air pressure is high over ${high} and low over ${low}. Does the wind blow from ${o1[0]} to ${o1[1]}, or from ${o2[0]} to ${o2[1]}?`,
        expected: `from ${high} to ${low}`,
        type: "short-answer",
        accept: [`${high} to ${low}`, `${bare(high)} to ${bare(low)}`, `towards ${low}`],
        hints: ["Air moves from high pressure to low pressure."],
        explanation: `Air moves from high to low pressure, so the wind blows from ${high} to ${low}.`,
        mis: [[`from ${low} to ${high}`, "mis-low-to-high"]],
      };
    },
  },

  // ----- Elements, compounds and mixtures -----
  {
    id: "sci-is-element",
    lessonId: MATTER,
    conceptId: "element",
    make(r) {
      const [name, kind] = r.pick(SUBSTANCES);
      const yes = kind === "element";
      return {
        prompt: r.pick([`Is ${name} an element? Say yes or no.`, `Is ${name} made of only one kind of atom? Say yes or no.`]),
        expected: yes ? "yes" : "no",
        type: "short-answer",
        hints: ["An element is made of only one kind of atom."],
        explanation: `${yes ? "Yes" : "No"}. ${cap(name)} ${WHY_KIND[kind]}.`,
        mis: kind === "compound" ? [["yes", "mis-element-compound"]] : [],
      };
    },
  },
  {
    id: "sci-water-ratio",
    lessonId: MATTER,
    conceptId: "compound",
    make(r) {
      const k = r.int(1, 12);
      const water = 9 * k;
      const askOxygen = r.next() < 0.6;
      const ans = askOxygen ? 8 * k : k;
      const wrong = askOxygen ? k : 8 * k;
      const g = (n: number) => `${n} ${n === 1 ? "gram" : "grams"}`;
      return {
        prompt: `How many grams of ${askOxygen ? "oxygen" : "hydrogen"} are in ${water} grams of water?`,
        expected: ans,
        type: "numeric",
        accept: [`${ans} grams`],
        hints: ["Every 9 grams of water has 1 gram of hydrogen and 8 grams of oxygen.", `${water} is ${k === 1 ? "1 lot" : `${k} lots`} of 9.`],
        explanation: `${g(water)} of water is ${k === 1 ? "1 lot" : `${k} lots`} of 9 grams, so it has ${g(k)} of hydrogen and ${g(8 * k)} of oxygen.`,
        mis: [[wrong, "mis-ratio-reversed"]],
      };
    },
  },
  {
    id: "sci-classify",
    lessonId: MATTER,
    conceptId: "mixture",
    make(r) {
      const [name, kind] = r.pick(SUBSTANCES);
      const mis: [string, string][] =
        kind === "mixture" ? [["compound", "mis-mixture-compound"]] : kind === "compound" ? [["mixture", "mis-compound-mixture"]] : [["compound", "mis-element-compound"]];
      return {
        prompt: r.pick([`Is ${name} an element, a compound or a mixture?`, `${cap(name)}: element, compound or mixture?`]),
        expected: kind,
        type: "short-answer",
        hints: ["One kind of atom? Elements joined chemically? Or things just mixed?"],
        explanation: `${cap(name)} ${WHY_KIND[kind]}.`,
        mis,
      };
    },
  },
  {
    id: "sci-separate",
    lessonId: MATTER,
    conceptId: "mixture",
    make(r) {
      const [task, method] = r.pick(SEPARATIONS);
      const m = METHOD[method];
      return {
        prompt: `How would you ${task}: with a magnet, by filtering, or by evaporation?`,
        expected: method,
        type: "short-answer",
        accept: m.accept,
        hints: ["Is one part pulled by a magnet? Is one part solid bits in water? Or is something dissolved?"],
        explanation: `${m.why}.`,
      };
    },
  },

  // ----- What is AI? -----
  {
    id: "ai-rules-or-learning",
    lessonId: AI_INTRO,
    conceptId: "ai-meaning",
    make(r) {
      const [system, kind] = r.pick(RULES_OR_LEARNING);
      const learning = kind === "learning";
      return {
        prompt: `Think of ${system}. Is it following fixed rules, or learning from data?`,
        expected: learning ? "learning from data" : "fixed rules",
        type: "short-answer",
        accept: learning ? ["learning", "learns from data", "from data"] : ["rules", "fixed rule", "following fixed rules"],
        reject: learning ? ["not learning"] : ["not fixed rules", "learning"],
        hints: ["Did a person write every rule, or did it find patterns in many examples?"],
        explanation: learning ? "It found patterns in many examples, so it is learning from data." : "It does the same thing every time, following rules a person wrote.",
        mis: learning ? [["fixed rules", "mis-ai-rules"]] : [],
      };
    },
  },
  {
    id: "ai-is-it",
    lessonId: AI_INTRO,
    conceptId: "ai-or-not",
    make(r) {
      const [system, kind] = r.pick(RULES_OR_LEARNING);
      const ai = kind === "learning";
      return {
        prompt: r.pick([`Is ${system} an example of AI? Say yes or no.`, `Does ${system} use AI? Say yes or no.`]),
        expected: ai ? "yes" : "no",
        type: "short-answer",
        hints: ["Does it learn from data, or always do the same fixed thing?"],
        explanation: ai ? "Yes. It learns from data, so it uses AI." : "No. It always does the same fixed thing and never learns, so it is not AI.",
        mis: ai ? [] : [["yes", "mis-smart-is-ai"]],
      };
    },
  },
  {
    id: "ai-domain",
    lessonId: AI_INTRO,
    conceptId: "ai-domains",
    make(r) {
      const [app, domain] = r.pick(DOMAINS);
      const d = DOMAIN_ANSWER[domain];
      const mis: [string, string][] =
        domain === "natural language processing" ? [["computer vision", "mis-voice-vision"]] : domain === "computer vision" ? [["data", "mis-vision-data"]] : [];
      return {
        prompt: r.pick([`${app}. Which AI domain is that: data, computer vision, or natural language processing?`, `${app}. Which domain of AI does it belong to?`]),
        expected: domain,
        type: "short-answer",
        accept: d.accept,
        reject: d.reject,
        hints: ["Is it learning from numbers, from pictures, or from language?"],
        explanation: `${d.why}.`,
        mis,
      };
    },
  },

  // ----- The AI project cycle -----
  {
    id: "ai-stage-order",
    lessonId: AI_CYCLE,
    conceptId: "cycle-stages",
    make(r) {
      const form = r.int(0, 11);
      let prompt: string;
      let i: number;
      if (form < 5) {
        i = form + 1;
        prompt = `Which stage of the AI project cycle comes straight after ${STAGES[form][0]}?`;
      } else if (form < 10) {
        i = form - 5;
        prompt = `Which stage of the AI project cycle comes just before ${STAGES[i + 1][0]}?`;
      } else {
        i = form === 10 ? 0 : 5;
        prompt = `What is the ${form === 10 ? "first" : "last"} stage of the AI project cycle?`;
      }
      const [name, accept] = STAGES[i];
      const mis: [string, string][] = i === 1 ? [["data exploration", "mis-explore-acquire"]] : i === 0 ? [["modelling", "mis-model-first"]] : [];
      return {
        prompt,
        expected: name,
        type: "short-answer",
        accept,
        hints: ["The order is: scoping, acquisition, exploration, modelling, evaluation, deployment."],
        explanation: `The stages go problem scoping, data acquisition, data exploration, modelling, evaluation and deployment. So the answer is ${name}.`,
        mis,
      };
    },
  },
  {
    id: "ai-4ws",
    lessonId: AI_CYCLE,
    conceptId: "problem-scoping",
    make(r) {
      const [project, lines] = r.pick(SCOPING);
      const w = r.pick(["who", "what", "where", "why"] as W[]);
      const mis: [string, string][] = w === "why" ? [["what", "mis-what-why"]] : w === "what" ? [["why", "mis-what-why"]] : [];
      return {
        prompt: `In the 4Ws canvas for ${project}, which W does this line answer: who, what, where or why? ${lines[w]}.`,
        expected: w,
        type: "short-answer",
        hints: ["Is it about the people, the problem, the place, or the benefit?"],
        explanation: `That line is about ${W_MEANS[w]}, so it answers ${w}.`,
        mis,
      };
    },
  },
  {
    id: "ai-data-ethics",
    lessonId: AI_CYCLE,
    conceptId: "data-ethics",
    make(r) {
      const [make, answer, options] = r.pick(ETHICS);
      const a = ETHIC_ANSWER[answer];
      return {
        prompt: `${make(r)} Is this about ${options}?`,
        expected: answer,
        type: "short-answer",
        accept: a.accept,
        hints: answer.endsWith("data") ? ["Is the data for learning, or for checking afterwards?"] : ["Is it about being fair to everyone, or about permission to use data?"],
        explanation: `${a.why}.`,
        mis: answer === "testing data" ? [["training data", "mis-test-on-train"]] : [],
      };
    },
  },

  // ----- Evaluating an AI model -----
  {
    id: "ai-result",
    lessonId: AI_EVAL,
    conceptId: "prediction-reality",
    make(r) {
      const [model, saidYes, saidNo, realYes, realNo] = r.pick(SCENARIOS);
      const said = r.next() < 0.5;
      const real = r.next() < 0.5;
      const result: Result = `${said === real ? "true" : "false"} ${said ? "positive" : "negative"}`;
      const swap: Record<Result, Result> = {
        "false positive": "false negative",
        "false negative": "false positive",
        "true positive": "true negative",
        "true negative": "true positive",
      };
      return {
        prompt: `${model} ${said ? saidYes : saidNo}, and ${real ? realYes : realNo}. Which result is that?`,
        expected: result,
        type: "short-answer",
        reject: RESULTS.filter((x) => x !== result),
        hints: ["Did the model say yes or no? Was it right?"],
        explanation: `The model said ${said ? "yes" : "no"}, so it is a ${said ? "positive" : "negative"}. It was ${said === real ? "right" : "wrong"}, so it is a ${result}.`,
        mis: result.startsWith("false") ? [[swap[result], "mis-fp-fn"]] : [],
      };
    },
  },
  {
    id: "ai-accuracy",
    lessonId: AI_EVAL,
    conceptId: "accuracy",
    make(r) {
      const total = r.pick([20, 25, 40, 50, 100, 200]);
      const step = total / gcd(total, 100);
      const correct = step * r.int(Math.ceil((total * 0.4) / step), Math.floor((total - 1) / step));
      const acc = (correct * 100) / total;
      const tp = r.int(1, correct - 1);
      const tn = correct - tp;
      const wrong = total - correct;
      const fp = r.int(0, wrong);
      const fn = wrong - fp;
      const counts = r.next() < 0.5;
      const prompt = counts
        ? `A model had ${n(tp, "true positive")}, ${n(tn, "true negative")}, ${n(fp, "false positive")} and ${n(fn, "false negative")}. What is its accuracy as a percentage?`
        : `A model made ${total} predictions and ${correct} were correct. What is its accuracy as a percentage?`;
      const mis: [number, string][] = [[correct / total, "mis-no-100"]];
      if (counts) mis.push([(tp * 100) / total, "mis-only-tp"]);
      return {
        prompt,
        expected: acc,
        type: "numeric",
        accept: [`${acc} percent`],
        hints: counts
          ? [`Correct ones are the true positives and true negatives: ${tp} plus ${tn}.`, `Divide by the total, ${total}, then multiply by 100.`]
          : [`Divide ${correct} by ${total}.`, "Then multiply by 100."],
        explanation: `${correct} correct out of ${total}. ${correct} divided by ${total}, times 100, is ${acc} percent.`,
        mis,
      };
    },
  },
  {
    id: "ai-which-error",
    lessonId: AI_EVAL,
    conceptId: "which-error",
    make(r) {
      const [situation, positive, worse, why] = r.pick(WORSE);
      const other = worse === "false positive" ? "false negative" : "false positive";
      return {
        prompt: r.pick([
          `${situation} A positive means ${positive}. Which mistake is worse here: a false positive or a false negative?`,
          `${situation} A positive means ${positive}. Is a false negative or a false positive more harmful here?`,
        ]),
        expected: worse,
        type: "short-answer",
        reject: [other],
        hints: ["For each mistake, ask: what would happen to people?"],
        explanation: `A ${worse} is worse here, because ${why}.`,
        mis: worse === "false positive" ? [["false negative", "mis-fn-always"]] : [],
      };
    },
  },

  // ----- Electricity: heating and magnetic effects -----
  {
    id: "sci-circuit",
    lessonId: ELECTRICITY,
    conceptId: "circuit",
    make(r) {
      const [situation, state, why] = r.pick(CIRCUITS);
      const prompt = r.pick([`${situation}. Is the circuit open or closed?`, `${situation}. Open circuit or closed circuit?`]);
      return {
        prompt,
        expected: state,
        type: "short-answer",
        reject: [state === "open" ? "closed" : "open"],
        hints: ["Is there a gap anywhere in the loop?"],
        explanation: `${why}, so the circuit is ${state}.`,
        mis: state === "open" ? [["closed", "mis-gap-glows"]] : [],
      };
    },
  },
  {
    id: "sci-conductor",
    lessonId: ELECTRICITY,
    conceptId: "circuit",
    make(r) {
      const [thing, kind] = r.pick(MATERIALS);
      const prompt = r.pick([`Is ${thing} a conductor or an insulator?`, `${cap(thing)}: conductor or insulator?`]);
      const conductor = kind === "conductor";
      return {
        prompt,
        expected: kind,
        type: "short-answer",
        reject: conductor ? NOT_CONDUCTOR : ["not an insulator", "not insulator"],
        hints: ["Is it made of metal? Most metals let current pass."],
        explanation: conductor
          ? `${cap(thing)} is made of metal and lets current pass, so it is a conductor.`
          : `${cap(thing)} stops current from passing, so it is an insulator.`,
        mis: [[conductor ? "insulator" : "conductor", "mis-conductor-insulator"]],
      };
    },
  },
  {
    id: "sci-heat-or-magnet",
    lessonId: ELECTRICITY,
    conceptId: "heating-effect",
    make(r) {
      const [device, effect, what] = r.pick(DEVICES);
      const prompt = r.pick([
        `Does ${device} use the heating effect or the magnetic effect of current?`,
        `Which effect of electric current does ${device} use: heating or magnetic?`,
      ]);
      const other = effect === "heating" ? "magnetic" : "heating";
      return {
        prompt,
        expected: effect,
        type: "short-answer",
        accept: [`${effect} effect`],
        reject: [other],
        hints: ["Does it make something hot, or does it pull, move or ring?"],
        explanation: `Here ${what}, so it uses the ${effect} effect.`,
        mis: [[other, "mis-heat-magnet"]],
      };
    },
  },
  {
    id: "sci-electromagnet",
    lessonId: ELECTRICITY,
    conceptId: "magnetic-effect",
    make(r) {
      const kind = r.pick(["turns", "cells"] as const);
      let before: string;
      let after: string;
      let up: boolean;
      if (kind === "turns") {
        const a = r.pick(COIL_TURNS);
        let b = r.pick(COIL_TURNS);
        while (b === a) b = r.pick(COIL_TURNS);
        [before, after, up] = [turns(a), turns(b), b > a];
      } else {
        const a = r.int(1, 4);
        let b = r.int(1, 4);
        while (b === a) b = r.int(1, 4);
        [before, after, up] = [cells(a), cells(b), b > a];
      }
      const answer = up ? "stronger" : "weaker";
      const other = up ? "weaker" : "stronger";
      const what = kind === "turns" ? "turns of wire" : "cells";
      return {
        prompt:
          kind === "turns"
            ? `An electromagnet has ${before} of wire around an iron nail. You change it to ${after}. Does it get stronger or weaker?`
            : `An electromagnet runs on ${before}. You change it to ${after}. Does it get stronger or weaker?`,
        expected: answer,
        type: "short-answer",
        reject: [other, `not ${answer}`],
        hints: [`Are there more ${what} now, or fewer?`, `More ${what} make an electromagnet stronger.`],
        explanation: `There are ${up ? "more" : "fewer"} ${what} now, so the electromagnet gets ${answer}.`,
        mis: [[other, "mis-fewer-stronger"]],
      };
    },
  },

  // ----- Natural language processing -----
  {
    id: "ai-sentiment",
    lessonId: AI_NLP,
    conceptId: "nlp-sentiment",
    make(r) {
      const [text, feeling] = r.pick(REVIEWS);
      const other = feeling === "positive" ? "negative" : "positive";
      return {
        prompt: r.pick([
          `Sentiment analysis reads this review: ${text}. Is it positive or negative?`,
          `A customer writes: ${text}. Is the sentiment positive or negative?`,
        ]),
        expected: feeling,
        type: "short-answer",
        reject: [other, `not ${feeling}`],
        hints: ["Is the writer happy or unhappy?"],
        explanation: `The writer sounds ${feeling === "positive" ? "happy" : "unhappy"}, so the sentiment is ${feeling}.`,
        mis: [[other, "mis-sentiment-flip"]],
      };
    },
  },
  {
    id: "ai-tokens",
    lessonId: AI_NLP,
    conceptId: "text-processing",
    make(r) {
      const sentence = r.pick(SENTENCES);
      const words = sentence.split(" ");
      const count = words.length;
      const letters = words.join("").length;
      return {
        prompt: r.pick([
          `How many word tokens are in the sentence: ${sentence}?`,
          `Tokenisation splits the sentence ${sentence} into word tokens. How many tokens is that?`,
        ]),
        expected: count,
        type: "numeric",
        accept: [`${count} tokens`],
        hints: ["Count the words one by one.", `It starts with ${words[0]}, then ${words[1]}.`],
        explanation: `${cap(words.join(", "))}. That is ${count} word tokens.`,
        mis: [[letters, "mis-token-count"]],
      };
    },
  },
  {
    id: "ai-stem",
    lessonId: AI_NLP,
    conceptId: "text-processing",
    make(r) {
      const [word, stem, ending] = r.pick(STEMS);
      return {
        prompt: r.pick([`What does stemming turn the word ${word} into?`, `Stemming cuts a word to its root. What is the root of ${word}?`]),
        expected: stem,
        type: "short-answer",
        reject: [word],
        hints: [`Cut off the ending ${ending}.`],
        explanation: `Stemming cuts off the ending ${ending}, so ${word} becomes ${stem}.`,
        mis: [[word, "mis-stem-unchanged"]],
      };
    },
  },
  {
    id: "ai-chatbot",
    lessonId: AI_NLP,
    conceptId: "chatbots",
    make(r) {
      const [description, kind] = r.pick(BOTS);
      const other = kind === "script bot" ? "smart bot" : "script bot";
      const word = kind.split(" ")[0];
      return {
        prompt: r.pick([`${description} Is it a script bot or a smart bot?`, `${description} Script bot or smart bot?`]),
        expected: kind,
        type: "short-answer",
        accept: [word, `${word}bot`],
        reject: [other],
        hints: ["Does it follow fixed choices, or does it understand many ways of asking and learn?"],
        explanation:
          kind === "script bot"
            ? "It only follows fixed choices that a person wrote, so it is a script bot."
            : "It understands many ways of asking and learns, so it is a smart bot.",
        mis: [[other, "mis-bot-swap"]],
      };
    },
  },
];
