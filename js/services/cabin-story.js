// The cabin's hidden story, as plain rules: no randomness, no AI, the same answer every time. The bookcase has thirteen
// places for its nine letter books: the nine along HOLY MERRY's shelf (0–8) and the four empty ones left of the SANTA
// picture book (9–12). A book moves to an empty place, or swaps with the book already there; the shelf opens when the four
// places spell MORE (the two R books are alike, either will do).
import { ever, holds } from './cabin-bag.js';

export const LETTERS = ['H', 'O', 'L', 'Y', 'M', 'E', 'R', 'R', 'Y'];
export const BOOK_IDS = ['book-h1', 'book-o1', 'book-l1', 'book-y1', 'book-m1', 'book-e1', 'book-r1', 'book-r2', 'book-y2'];
export const PLACES = 13, GAPS = [9, 10, 11, 12];
export const homeShelf = () => [...BOOK_IDS, null, null, null, null];
const letterOf = id => LETTERS[BOOK_IDS.indexOf(id)];

// A saved arrangement is used only if it still holds each book exactly once in thirteen places.
export function readShelf(saved) {
  if (!Array.isArray(saved) || saved.length !== PLACES) return homeShelf();
  const books = saved.filter(id => id !== null);
  return books.length === BOOK_IDS.length && new Set(books).size === BOOK_IDS.length && books.every(id => BOOK_IDS.includes(id)) ? [...saved] : homeShelf();
}
export function moveBook(shelf, from, to) {
  if (from === to || !shelf[from] || to < 0 || to >= PLACES) return shelf;
  const next = [...shelf]; [next[from], next[to]] = [shelf[to], shelf[from]]; return next;
}
export const spelled = shelf => GAPS.map(place => shelf[place] ? letterOf(shelf[place]) : '·').join('');
export const solved = shelf => spelled(shelf) === 'MORE';
// Santa goes out to the reindeer once the visitor has used two different things in the room (one, for someone who has
// seen him go before), and only while he is at home and the shelf is not yet open.
export const santaGoes = ({ used, left, home, opened }) => home && !opened && used >= (left ? 1 : 2);
// In the little room behind the bookcase: the name tags, the shift log and the duty rules (the booklet's first page). The
// secret is known the moment the log is put right (below: snow melted on it and the ink ran); the tags and the rules are
// what it takes to put it right. Then Santa comes home from the reindeer (or, already in, speaks from his chair).
export const CLUES = ['tags', 'log', 'rules'];
export const knowsSantas = seen => seen.includes('log');
export const santaReturns = ({ home, opened, seen }) => !home && opened && knowsSantas(seen);
// The shift log: four nights before Christmas, each flown in two halves (who started, who took over). The visitor writes
// the ink back in, a substitute's initial in each cell, from what they have seen around the village; one cell still reads.
export const NIGHTS = [['12/21', 'E', 'O'], ['12/22', 'N', 'K'], ['12/23', 'H', 'N'], ['12/24', 'K', 'H']];
export const LOG_ANSWER = NIGHTS.flatMap(([, first, second]) => [first, second]), LOG_GIVEN = 2;
export const SUBSTITUTES = ['N', 'K', 'H', 'E', 'O'];
export const readLog = saved => LOG_ANSWER.map((mark, i) => i === LOG_GIVEN ? mark : Array.isArray(saved) && SUBSTITUTES.includes(saved[i]) ? saved[i] : '');
export const logWrong = log => log.filter((mark, i) => mark !== LOG_ANSWER[i]).length;
export const logSolved = log => logWrong(log) === 0;
// The sorting rack, where the letters job starts: a letter goes to whoever was flying when it was postmarked, by the shift
// log. The village's day turns at six in the morning, when the night shift hands over (data/cabin-secret.js DUTY), so a
// postmark's date is its night: 18:00 to midnight is that night's first half, midnight to 06:00 its second (the rack prints
// which half beside each postmark, `half`). Three letters from those nights, and the two for the new substitute.
export const MAIL = [['m1', '12/21', '20:10'], ['m4', '12/22', '01:15'], ['m5', '12/23', '19:50']];
export const half = time => Number(time.split(':')[0]) < 6 ? 1 : 0;
export function flyer(date, time) {
  const night = NIGHTS.find(([day]) => day === date);
  return night ? night[half(time) + 1] : null;
}
// Which cell of the shift log a postmark falls in (for the little copy of the log beside the rack), -1 for none.
export const cellOf = (date, time) => { const night = NIGHTS.findIndex(([day]) => day === date); return night < 0 ? -1 : night * 2 + half(time); };
export const mailFor = id => { const letter = MAIL.find(([each]) => each === id); return letter ? flyer(letter[1], letter[2]) : 'you'; };
export const sortWrong = placed => Object.entries(placed).filter(([id, box]) => box !== mailFor(id)).length;
// One letter put in a pigeonhole: right or not, there and then (a wrong one comes straight back out).
export const sortsTo = (id, box) => mailFor(id) === box;
// The music box's hidden drawer opens to its comb played in the order the substitutes first flew that season, as the
// shift log has it (E, O, N, K, H).
export const FLIGHT_ORDER = [...new Set(LOG_ANSWER)];
export const playsOpen = notes => Array.isArray(notes) && notes.join('') === FLIGHT_ORDER.join('');
// The welcome gifts: an ornament from each substitute, hidden somewhere for whoever comes to help next
// (cabin-ornaments.js); found, each is kept by its maker's initial.
export const GIFTS = SUBSTITUTES;
// Once the secret is known, the visitor may sign the register with an initial of their own (not one already on a name
// tag, nor Santa's S) and help: four jobs around the village, each earning a wish point the first time it is done while
// signed up. Leaving is always allowed and keeps the points earned (they come back on signing again).
export const TASKS = ['lichen', 'hay', 'letters', 'wheel'];
// Two of the jobs, as rules. Looking after the reindeer: the feeding table on the barn wall gives his Christmas-morning
// meals by the clock, written out of order; he takes them only in the order of their times. Loading the sleigh: its rack
// is narrow, so the sacks stand one on another and at each stop only the top one can be got at; the first stop of the
// route (the desk's route note) goes on last, the last stop first (`stack` is from the bottom up). The ids stay as they
// were (`lichen`, `hay`) so stamps already earned keep counting.
export const FEED_TABLE = [['07:30', 'carrot'], ['06:00', 'oats'], ['09:00', 'lichen']];
export const FEED_ORDER = [...FEED_TABLE].sort(([a], [b]) => a.localeCompare(b)).map(([, food]) => food);
export const feedsNext = (fed, food) => FEED_ORDER[fed.length] === food;
export const ROUTE = ['台北', '東京', '雷克雅維克', '多倫多'];
export const loadedRight = stack => Array.isArray(stack) && stack.join() === [...ROUTE].reverse().join();
export const TAKEN = ['N', 'K', 'H', 'E', 'O', 'S'];
export const canSign = mark => typeof mark === 'string' && /^[A-Z]$/.test(mark) && !TAKEN.includes(mark);
export const signedUp = volunteer => canSign(volunteer.mark);
export const points = volunteer => TASKS.filter(task => volunteer.tasks.includes(task)).length;
export const pending = (volunteer, task) => signedUp(volunteer) && TASKS.includes(task) && !volunteer.tasks.includes(task);
// A job done: it counts once, and only while signed up. Returns whether it counted.
export function record(volunteer, task) { if (!pending(volunteer, task)) return false; volunteer.tasks.push(task); return true; }
// The end of the story. The old record book opens to its code whenever it is found (`finale.unlocked`): Holly's wish,
// granted long ago, and her on the night shift every year since. Understood (`finale.twist`, the second twist) once it has
// been read with the secret known, in either order. Two moments decide the story, both asked by Santa to your face
// (docs/SANTA-POLISH-1212.md 7-1, the user 12/12): once the secret is told, help or go home; all four jobs done, take a
// wish home or stay on (one or the other, once: `decided`). Endings: A, going home (told him so: any time before the
// last choice, signed up or not); B, a wish granted; C, staying on. B and C have a truer telling (`finale.truth`) for
// whoever understood what Holly knew (the second twist); understood only after choosing, it is there to watch.
export const WISH_COST = 4;
// The cord's little lock: four dials, opened by the year Holly's wish came true (the snow globe's base, H. · 2003).
export const LOCK = '2003';
export const opens = dials => Array.isArray(dials) && dials.join('') === LOCK;
// The blank slip under the cord: still there, in the visitor's pocket, or held to the fire and read.
export const SLIP = ['none', 'taken', 'read'];
export const decided = finale => Boolean(finale.wish || finale.stayed);
export const canChoose = (volunteer, finale) => signedUp(volunteer) && points(volunteer) === TASKS.length && !decided(finale);
export const canWish = canChoose, canStay = canChoose;
export const trueMiracle = finale => finale.twist && decided(finale);
export const canGoHome = ({ finale }) => finale.invited && !decided(finale);
// The ending not chosen, watched as "what if" (Santa tells it when asked): the other of B and C.
export const otherEnding = finale => finale.wish ? 'C' : finale.stayed ? 'B' : null;
export const ENDING_KINDS = ['A', 'B', 'C'];
export const allEndings = finale => ENDING_KINDS.every(kind => finale.endings.includes(kind)) && finale.truth === true;
// Once any ending has been reached, all three can be watched (from the register or the clue book), as an ending seen is
// watched again: nothing is reached by watching, and there is no postcard. The truer telling only once it was reached.
export const canWatch = (finale, kind) => kind === 'truth' ? finale.truth === true : ENDING_KINDS.includes(kind) && finale.endings.length > 0;
// The yard, where the story starts: four things to find there, each shown the way by something else (the mailbox's
// parcel, the trough, the snowman's drift, the barn's drawer). The house needs the last two (the hearth, the desk).
export const YARD = ['lichen', 'key', 'handle', 'matches'];
export const yardDone = bag => YARD.every(id => ever(bag, id));
// What the story is waiting on now, for the clue book's hints (data/cabin-clues.js): the first thing not yet done.
export function goal({ story, volunteer, finale, bag }) {
  if (!story.opened) return !yardDone(bag) ? 'yard' : story.left ? 'bookcase' : 'room';
  if (!knowsSantas(story.seen)) return 'log';
  if (!story.told) return 'secret';
  if (!signedUp(volunteer)) return allEndings(finale) ? 'done' : finale.endings.length ? 'endings' : 'join';
  // The jobs, then the last choice (Santa asks it, on a card of its own).
  if (!decided(finale)) return points(volunteer) === TASKS.length ? 'choose' : 'jobs';
  return allEndings(finale) ? 'done' : 'endings';
}
// Beside the jobs, never in their way: the old record book on the little room's desk, for the truer ending (`finale.twist`).
// Not found open yet, its code to find (`cord`); opened before the shift log was put right, to be read again (`reread`).
export const sideGoal = ({ story, volunteer, finale }) => !story.told || !signedUp(volunteer) || finale.twist ? null : finale.unlocked ? 'reread' : 'cord';
// When the visitor seems stuck (cabin-play.js: a minute with nothing new and no card open), the one thing that shows the
// way gives a little move of its own, never a word: in the place they are in (`place`: 'yard', 'room', or 'little', the
// room behind the bookcase), or else the way there (the front door, the bookcase standing open). `used`: what has been
// used in the room on this visit; `calling`: the mailbox still calls by itself, its flag up; `home`: Santa is in his chair
// (the books are not to be touched while he is: the room's things send him out again first); `turn`: how many moves there
// have been, to take the gold books in turn. The letters job starts at the rack: the register beside it lists the jobs.
const GOLD = BOOK_IDS.filter((id, i) => 'MORE'.includes(LETTERS[i])), ROOM_THINGS = ['hearth', 'desk', 'musicbox', 'globe'];
const BECKONS = { log: ['little', 'secret-log'], secret: ['room', 'chair'], join: ['little', 'register'], choose: ['room', 'chair'], endings: ['little', 'register'] };
export function beckon(state, place, { used = new Set(), calling = false, home = false, turn = 0 } = {}) {
  const { story, volunteer, bag } = state, now = goal(state);
  const at = ([where, id]) => where === place ? id : place === 'little' ? null : place === 'room' && where === 'little' ? 'bookcase' : 'door';
  if (now === 'yard') return at(['yard', { lichen: calling ? null : 'mailbox', key: holds(bag, 'lichen') ? 'reindeer' : 'trough', handle: 'snow-pile', matches: 'hoist-tag' }[YARD.find(id => !ever(bag, id))]]);
  if (now === 'room' || now === 'bookcase' && home) { const next = ROOM_THINGS.find(id => !used.has(id)); return at(['room', !next || used.size >= (story.left ? 1 : 2) ? 'chair' : next]); }
  if (now === 'bookcase') { const loose = GOLD.filter(id => !GAPS.includes(story.shelf.indexOf(id))); return at(['room', loose[turn % loose.length]]); }
  if (now === 'jobs') {
    const jobs = TASKS.filter(task => !volunteer.tasks.includes(task)).map(task => ({ lichen: ['yard', 'reindeer'], hay: ['yard', 'sleigh'], letters: ['little', 'register'], wheel: ['yard', 'wheel'] })[task]);
    return at(jobs.find(([where]) => where === place) ?? jobs[0]);
  }
  return BECKONS[now] ? at(BECKONS[now]) : null;
}
// Where the story has got to, for telling when something done has moved it on (the clue book's note of what comes next,
// cabin-notebook.js): the goal, the yard's things found, the jobs done, the endings seen, and Santa's question asked.
export const milestone = state => [goal(state), YARD.filter(id => ever(state.bag, id)).length, points(state.volunteer), state.finale.endings.length, Boolean(state.finale.asked)].join();
// The clue book's five chapters, a stamp on its cover for each the story is past: the yard's things found, the bookcase
// opened, the secret told, the substitute's work done far enough (stamps enough for a wish), and a choice made at the end. Someone who leaves without joining has the last without the fourth.
export const CHAPTERS = ['yard', 'house', 'room', 'jobs', 'choice'];
export const chaptersDone = ({ story, volunteer, finale, bag }) => CHAPTERS.filter(id => ({
  yard: yardDone(bag) || story.opened, house: story.opened, room: story.told,
  jobs: signedUp(volunteer) && points(volunteer) >= WISH_COST, choice: finale.endings.length > 0,
})[id]);
