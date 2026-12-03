// The little room behind the bookcase: who the substitutes are and what they left there. All made up. The initials match
// the ones on the desk's letters, the music box and the snow globe; the night of 12/24 matches the note in the barn.
export const NAMES = { N: '尼爾斯', K: '克莉絲', H: '荷莉', E: '艾洛', O: '歐拉' };
// The shift log since the snow got to it (who flew is in cabin-story.js `NIGHTS`): each cell, first and second half of
// each night in turn, is a blot still in its writer's colour, washed out altogether, washed out but for the little work
// mark its writer draws by their initial, or still clear. It is wet through until the desk drawer's blotter has taken the
// water off (`story.blotted`), and the marks are too small to make out without the magnifier (`story.magnified`). Two ways
// to put it right (docs/SANTA-SIMPLIFY.md): looked at (a colour, a mark, the clear cell), and matched with notes found
// elsewhere, clipped on beside it (the care log, the barn note). The colours are the name tags' (cabin-art.js
// SUBSTITUTES), and their names are said too, for anyone who cannot tell them apart.
export const INK = ['blot', 'washed', 'clear', 'mark', 'blot', 'mark', 'washed', 'washed'];
// The washed-out cells, and the note clipped beside the log that tells each (data/cabin-clues.js ids).
export const LOG_NOTES = { 1: 'care-log', 6: 'barn-note', 7: 'barn-note' };
export const COLOUR_NAMES = { N: '深紅', K: '藍', H: '綠', E: '紫', O: '金' };
// Each substitute's work mark, drawn on their name tag and by their initial in the log: a spanner (mends the sleigh), the
// sleigh (drives it), a star (the route), a snowflake (the village's snow), an envelope (the letters).
export const MARKS = { N: ['spanner', '扳手'], K: ['sleigh', '雪橇'], H: ['star', '星星'], E: ['snowflake', '雪花'], O: ['envelope', '信封'] };
// The booklet on the desk: its first page, the duty rules, can be read from the start; the pages after are stuck together
// with snowmelt until Santa opens them for you (the rules for substitutes, below). Neither page says who they are for.
export const DUTY = { title: '值班須知', lines: ['一、每一晚從晚上 6 點飛到隔天早上 6 點，兩個人接力：前半夜 18:00～24:00，後半夜 00:00～06:00。', '二、過了 24:00 還算同一晚：郵戳「12/21 02:40」是 12/21 那一晚的後半夜。', '三、交班時，在交接表上簽自己的縮寫。'], stuck: '後面幾頁被雪水黏在一起，翻不開。' };
export const LOG = {
  title: '夜班交接表', halves: ['前半夜', '後半夜'],
  // Under each half, when it is flown (the village's day turns at six in the morning, so both halves keep the row's date).
  spans: ['18:00～24:00', '00:00～06:00'],
  how: '點一格，再點下面的名牌。寫對了，墨水馬上就乾。',
  // Wet through, and the marks too small: what each needs, from the desk drawer (dragged from the pocket, or tapped there).
  wet: '交接表濕答答的，墨水還在暈開。', blot: '用吸墨器把水吸乾', blotFrom: '書桌抽屜裡的吸墨器', blotted: '吸墨器輕輕壓過，水吸乾了。暈開的墨水停住了，格子裡的顏色和記號都露了出來。',
  small: '有兩格只剩一個小小的記號，看不清楚。', lens: '用放大鏡看記號', lensFrom: '書桌抽屜裡的放大鏡', magnified: '放大鏡下，兩個小記號清清楚楚。',
  // The notes it needs, clipped on beside it (LOG_FILES); one not found yet.
  files: '夾在旁邊的紀錄', missing: place => `還沒讀到・${place}`,
  wrong: mark => `寫上 ${mark}.，墨水又暈開了……不是這個人。`, right: mark => `${mark}.——墨水乾了！`,
  // After two that would not dry: a hint for the chosen cell, only when asked for.
  ask: '需要提示嗎？',
  help: { blot: colour => `這一格暈開的是${colour}色的墨水：對照名牌的顏色。`, mark: mark => `這一格的記號是${mark}：對照名牌旁邊的記號。`, washed: name => `這一格整個洗掉了：讀讀旁邊夾著的「${name}」。` },
  solved: '最後一格補上，墨水乾了，字一行一行回來：每一晚，都是兩個人接力飛完的。',
  erase: '擦掉',
  // Santa's slip, stuck at the top: asking for a hand (and, while he is out, saying when he will be back); then thanks.
  pin: { away: '弄濕了……誰來幫我補好？補好我就回來。', home: '弄濕了……誰來幫我補好？', thanks: '謝謝你幫我補好！', sign: '—— S.' },
};
// The note left on Santa's chair, hidden while he sat on it: one line in English in his hand (the clue book adds it in
// Chinese). With what the room shows, it points the bookcase's way. On its back, where he has gone (and nothing more).
export const CHAIR = { title: '搖椅上的紙條', lines: ["There's always room for more."], sign: '—— S.', back: ['麋鹿那邊要忙一陣子。'] };
// Out of the window, before he goes: the reindeer's bells; and what he says going out (back in the middle of the room).
export const BELLS = '窗外傳來一陣叮叮噹噹的麋鹿鈴鐺聲。';
export const GOING = '聖誕老人站起來，往窗外看了看：「哎呀，麋鹿好像又把飼料弄翻了！我出去看看。」';
// The sorting rack, once signed up: the rule on its sign, and what is said as the letters go in (cabin-story.js decides).
export const RACK = {
  title: '分揀架', sign: '照郵戳，把信分給當時值班的人。',
  how: '點一封信，再點要放的格子。旁邊的交接表會標出郵戳是哪一格。',
  wrong: (mark, fresh) => fresh ? `這封不是 ${mark}. 的。寫著「新替身收」的信，是給你的。` : `這封不是 ${mark}. 的。對照旁邊交接表亮起來的那一格。`, right: mark => `放進 ${mark}. 的格子了。`,
  // Beside each postmark, which half of which night it is (the day turns at six in the morning).
  night: (date, half) => `${date} 晚・${half ? '後半夜' : '前半夜'}`,
  done: '分好了！最下面兩封是寫給新替身的，挑一封回信吧。',
  gift: '最舊的那個信封裡，夾著一個金色的紙愛心吊飾，綁著一張小卡片——是歐拉留給新替身的見面禮。',
  sorted: '信都分好了，每一格都整整齊齊。',
  places: { m1: '台北', m4: '多倫多', m5: '奧斯陸', tomas: '北極', aya: '北極' },
  fresh: '新替身收', log: '交接表',
  // Answering one of the two right there: which, what to say, and off it goes (the desk can answer them too).
  reply: '回一封信', pick: '想回哪一封？', say: name => `想跟${name}說什麼？選一句。`, send: '封好寄出 ✉', sent: name => `寄出去了！${name}過幾天就會收到你寫的回信。`, again: '再回一封',
};
// Under the four nights, next season's night shift: this season's presents are all delivered, so whoever stays on signs
// for next Christmas (nobody yet, unless the snowman has been dressed as Santa).
export const NEXT_SEASON = { date: '2027 年聖誕季', shift: '夜班', empty: '（還沒有人簽名）', snowman: '雪人？（實習）' };
export const RULES = { title: '聖誕老人替身守則', lines: ['一、自願加入，隨時都可以離開。', '二、每替別人傳遞一個願望，就在登記簿上蓋一個章。', '三、集到三個章，就能許一個願望，帶著它回家。'], margin: '（最下面有人用鉛筆加了一行小字，太淡了，看不清楚。）' };
export const NOTES = {
  tags: '名牌板上掛著五個名牌，每個人的字是自己的顏色，旁邊畫著一個小記號。最右邊還有一個空掛勾。',
  stamps: '桌上排著四顆郵戳章，印面各刻著一個字母：N、K、H、E。歐拉的那顆，好像被誰帶出門了。',
  pin: '章盤邊上別著一根細細的黃銅撥針，尖端可以伸進很小的孔裡。', pinTake: '拿起黃銅撥針',
  hats: '帽架上六個掛鉤，五個各掛著一頂聖誕帽，第六個空著。荷莉那一鉤掛的是最小的一頂，只有小孩子戴得下。',
  hatsMine: '帽架上六個掛鉤都掛著聖誕帽了。荷莉那一鉤是最小的一頂；第六個掛鉤上，是你的帽子。',
  // Turned over, the smallest hat has something stitched inside, too small to read without the magnifier; read, it is the
  // year Holly's wish came true. (Kept as `hatsKnown` for the clue book's wording once read.)
  hatInside: '帽子內側用紅線繡著一行小字，太小了，看不清楚。', hatsKnown: '最小的那頂聖誕帽內側，用紅線繡著「H. 2003」。',
  rack: '分揀架上塞滿了信，每一格的郵戳都不一樣。',
  polaroid: '帽架上夾著一張舊拍立得：一個打扮好的雪人。翻到背面，有人寫著：「照這樣打扮，它會想起來。」',
  // The polaroid itself, read out to screen readers (on the hat rack, and taped into the clue book under its sticker).
  photo: '舊拍立得：雪人戴著耳罩、格紋圍巾、圓框眼鏡，手裡提著燈',
  hatLook: '把最小的那頂帽子翻過來看看', hatGift: '帽子裡藏著一個綠色的紙鈴鐺吊飾，綁著一張小卡片。',
  known: '最後一格補上，墨水一行一行乾回來……每一晚，都是兩個人接力飛完的。原來，聖誕老人不只一位。',
  // Heard in the little room once the log is put right: Santa on his way home; you step out to meet him (what he says
  // then: data/cabin-talk.js).
  coming: '門外傳來麋鹿的鈴鐺聲……聖誕老人回來了！',
};
// The register's newest page, once the secret is known: how many stamps each substitute has this season (four fill a row;
// Holly's is full, and she is still on the shift log), then a blank row the visitor may sign.
// The register's newest page: the season at the top, then each one's initial, the year they joined and their stamps this
// season (four fill a row; Holly's is full, and she joined long before anyone else), then a blank row.
export const REGISTER = {
  title: '登記簿　最新的一頁', season: '2026 年聖誕季', year: 2026, full: 4, joined: '加入',
  // Stamped by the year of anyone still in the first five years (the duty rules' learners).
  learner: '見習',
  rows: [['N', 3, 2015], ['K', 2, 2016], ['H', 4, 2003], ['E', 1, 2022], ['O', 2, 2023]],
  blank: '（空白）',
  invite: '最下面還空著一格。想一起幫忙，把願望送到大家手上嗎？選一個字母當你的縮寫，蓋上章就加入了。不加入也沒關係。',
  taken: '已經有人用了', sign: '蓋章加入',
  jobs: '今天的收尾工作', you: '（你）',
  welcome: mark => `蓋好了。從今天起，你是見習的替身：${mark}.。今年的禮物都送完了，登記簿上寫著今天的收尾工作。你那一列夾著的空白紙條，也收進口袋了。`,
  leave: '離開替身工作', sure: '確定要離開嗎？蓋過的章會留著，想回來隨時可以。', left: '你把縮寫輕輕劃掉了。蓋過的章，還留在登記簿上。',
  hint: '登記簿最新的一頁，最下面好像還空著一格。',
};
// Christmas Day's four closing jobs for a new substitute, each with where to go. Done while signed up, each earns a stamp
// (a wish point) once (cabin-story.js).
export const JOBS = {
  lichen: ['照顧麋鹿', '麋鹿昨晚飛了一整夜：照穀倉門上餵食表的時間，一樣一樣餵牠補充體力。'],
  hay: ['整理雪橇', '麋鹿旁的雪橇：昨晚沒用上的四袋備用禮物，照書桌上的平安夜路線疊回貨架收好。'],
  letters: ['整理信件', '小房間的分揀架：照郵戳把信分給當時值班的人，再挑一封寫給新替身的信回覆。'],
  wheel: ['修摩天輪', '遊樂場的摩天輪停了：修好它，讓大家好好過聖誕節。'],
};
export const DONE = (job, count, of) => `收尾工作完成：${job}。登記簿上多了一個章（${count}／${of}）。`;
// The notes the shift log's washed-out cells need (LOG_NOTES), clipped on beside it once found (clue ids, data/cabin-clues.js): each as
// it looks, line by line, in the hand that wrote it, so the ink says whose it is (an initial: that substitute's colour,
// named too; none: plain ink).
export const LOG_FILES = [
  ['care-log', '照顧紀錄', [['麋鹿的照顧紀錄，往前翻的一行：', ''], ['12/21 後半夜，地衣餵過了。—— O.', 'O']]],
  ['barn-note', '穀倉紙條', [['12/24 夜班：禮物已分類。壁爐記得添柴。下一位辛苦了！', 'K'], ['收到 ✓', 'H']]],
];
