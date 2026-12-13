// Talking to Santa in the room, with no AI: tap him (or his portrait in the corner) and a paper card opens with his
// line and a few questions to ask (components/cabin-chat.js shows it; components/cabin-play.js picks the line). For each
// goal (data/cabin-clues.js GOALS) two lines in his own words that point the way and never give the answer, then a
// third sending you to the clue book's hints; after that the question is put away until the goal moves on, and each other
// question is asked once a talk. Before he has told you the secret, nothing here says "substitute". All made up.
export const TALK = {
  hello: { guest: '外面很冷吧？在火爐邊暖暖身子。', told: '又見面了。想好了嗎？不急。', partner: '辛苦了，夥伴。', after: '今天真的謝謝你。這個聖誕節，有你在真好。' },
  asks: { now: '我現在該做什麼？', place: '這是什麼地方？', where: '你剛剛去哪了？' },
  place: { guest: '這是我的小屋。一年到頭，我大多待在這裡。', told: '這間小屋，是所有替身的家。' },
  where: '麋鹿又把飼料弄翻了，我出去收拾了一下。',
  // All four jobs done while out in the yard: his portrait calls you back in for the last choice.
  four: '聖誕老人笑著招招手：「四件工作都做完了！回小屋來，我有件事想問你。」',
  // Back after going home (A or B, for real): a line in the yard as the page opens, and his welcome when you go in to him;
  // with welcome gifts still to find (once the secret is known), a word about them.
  back: {
    yard: '你又回到聖誕村了。小屋的門口亮著燈——聖誕老人好像在等你。',
    A: '你又回來啦！登記簿最下面那一格，還替你留著。想逛逛也好，想幫忙也好。',
    partner: '你又回來啦！收尾工作還等著你，慢慢來。',
    B: '你又回來啦！願望還好嗎？村子還在這裡，想逛多久都可以。',
    gifts: left => `對了，替身們藏的見面禮還有 ${left} 個沒找到，再去找找看吧？`,
  },
  book: '要是卡住了，翻翻線索本，按「給我一點提示」，那裡都記著呢。',
  again: '慢慢來，不急。',
  now: {
    yard: ['院子裡好幾樣東西，都少了點什麼。郵筒的旗子不是豎著嗎？', '給麋鹿的點心、雪人腳邊的雪堆、穀倉的絞盤……慢慢找。'],
    room: ['屋裡的東西都可以碰，別客氣。', '壁爐的火快熄了，書桌的抽屜也鎖著。你在院子裡撿到的東西，說不定用得上。'],
    bookcase: ['我那個書櫃啊，挑書挑得很。', '搖椅上那張紙條，你讀過了嗎？'],
    log: ['小房間那張交接表，被雪水弄濕了，我正頭痛呢。', '牆上名牌的顏色和記號，還有你一路撿到的紙條，都看看。'],
    join: ['登記簿最下面那一格，還空著。', '不想加入也沒關係，想回家就跟我說一聲。'],
    jobs: ['今年的禮物都送完了，今天只剩收尾的工作。登記簿上都寫著，先做哪一件都行。', '餵食表在穀倉門上，路線在書桌上，信在小房間，摩天輪在遊樂場。'],
    choose: ['今天的工作都做完了。想好了，就跟我說。', '許一個願望，或留下來，都很好。'],
    endings: ['登記簿下方記著你看過的結局，點一下就能再看一次。', '想知道當初選另一個會怎樣，問我「如果當初選另一個呢？」就好。'],
    done: ['謝謝你陪我過了這個聖誕節。', '想再從頭來一次，線索本最下面可以重新開始。'],
  },
};

// Santa home once the shift log is put right: the secret told one line at a time, each moved on by your reply, then
// the empty row in the register. The line about the old record only for someone who opened it before knowing.
export const RETURN = {
  door: '門開了，聖誕老人拍掉身上的雪走進來：「看來，你已經發現我們的小秘密了。」',
  chair: '聖誕老人從搖椅上看著你，笑了：「看來，你已經發現我們的小秘密了。」',
  first: '你們是……？',
  steps: [
    ['「一個晚上要飛遍全世界，我一個人可來不及。」', '那是誰幫你飛的？'],
    ['「名牌板上那五位，是輪流替我飛的夥伴，我們叫他們『替身』。交接表上記的，就是誰飛哪一段。」', '所以交接表上的縮寫，都是他們！'],
    ['「小冊後面黏住的那幾頁，我幫你翻開了，替身的規矩都寫在上面。」', '我會去看看的。'],
  ],
  record: ['「……那本舊紀錄，你也翻開過了啊。現在再讀一次，說不定會讀出不一樣的東西。」', '我再去讀一次。'],
  ask: '「登記簿最下面那一格，一直空著。想留下來幫忙嗎？」',
  join: ['我想幫忙', '「太好了！來，登記簿在這裡，在最下面那格簽上你的縮寫。今年的禮物已經送完了，今天先從收尾的工作學起。」'],
  wait: ['我再想想', '「不急。想好了再跟我說；想回家的話，跟我說一聲就好。」'],
  home: ['我想回家', '「好。謝謝你幫我補好交接表，這一路辛苦了。」'],
  // under each choice on the story card (cabin-story-card.js)
  joinSub: '在登記簿簽上縮寫，今天先做四件收尾工作。', homeSub: '帶著村子的小秘密，踏上回家的路。',
};
