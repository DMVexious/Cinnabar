// Story quests, part 2: every chapter gets its own mechanic (see js/steps.js) and a creature or a duel, tied to the Blank Scribe arc.
// This file runs after data/world.js and replaces or extends what is there. Quest ids are kept, so older saves still load.
(() => {
  const Q = window.QUESTS, N = window.NPCS;
  const npc = (id) => N.find(n => n.id === id);

  // ---- chapter 1: the monk's blanks (cloze) come before saying hello ----
  Q.monk1.steps.unshift({ type: "cloze",
    items: [
      { en: "Hello!", zh: "你__！", ans: "好", opts: ["好", "大", "小", "水"] },
      { en: "I love you.", zh: "我__你。", ans: "爱", opts: ["爱", "吃", "看", "说"] },
      { en: "Thank you!", zh: "__谢！", ans: "谢", opts: ["谢", "学", "写", "字"] },
    ],
    prompt: ["字不见了！请你把它们补上。", "Characters are missing! Please fill them back in."],
    hint: "Pick the character that makes the sentence work." });

  // ---- chapter 2: follow the footprints (track) to the Stone Beast ----
  Q.track1 = { chapter: 2, npc: "woodcutter", requires: ["forest"], title: "Footprints in the forest", zh: "森林里的脚印",
    steps: [{ type: "track", routes: [[["up", 2], ["right", 1]], [["up", 2], ["right", 3], ["up", 1]]],
      prompt: ["地上有脚印。跟着它们走。", "There are footprints on the ground. Follow them."], hint: "Use the arrow buttons. 前 means up, 后 down, 左 left, 右 right." }],
    done: ["脚印到这里就没有了。前面有一只石兽。", "The footprints stop here. A stone beast is ahead."], reward: { xp: 60, incense: 2 } };
  npc("woodcutter").quests.unshift("track1");
  Q.boss1.requires = ["forest", "track1"];

  // ---- chapter 3: the hermit asks three riddles, answered by forging ----
  Q.hermit1.steps.push(
    { type: "give", accept: ["雨", "下雨", "雨水", "大雨", "小雨"], meanings: ["rain"], prompt: ["第二个：天上来的水，农人很喜欢。是什么？", "Second riddle: water from the sky that farmers love. What is it?"], hint: "Give a word that means rain." },
    { type: "give", accept: ["火山"], meanings: ["volcano"], prompt: ["第三个：山上有火，很高，很热。是什么？", "Third riddle: a mountain with fire in it, tall and hot. What is it?"], hint: "Forge 火山: 火 + 山." });
  Q.hermit1.reward = { xp: 150, incense: 5 };

  // ---- chapter 4: the graduation exam (word order), then Teacher Wang ----
  Q.scholar1 = { chapter: 4, npc: "scholar", title: "The graduation exam", zh: "毕业考试",
    steps: [
      { type: "exam", items: [
        { en: "I like drinking tea.", words: ["我", "喜欢", "喝", "茶"] },
        { en: "He studies at school.", words: ["他", "在", "学校", "学习"] },
        { en: "Tomorrow we are going to the park.", words: ["明天", "我们", "去", "公园"] }],
        prompt: ["先考试。把词放在对的地方。", "First, the exam. Put the words in the right order."], hint: "Subject first, then the verb. Time words come early." },
      { type: "boss", boss: "teacher", scene: "ch4_exam", winScene: "ch4_exam_win", name: "王老师", en: "Teacher Wang", level: 2, rounds: 4, hearts: 3,
        prompt: ["考试以后，王老师想和你比一比。", "After the exam, Teacher Wang wants a contest."], hint: "Answer fast: you only have 10 seconds a question." }],
    done: ["你毕业了！", "You've graduated!"], reward: { xp: 140, incense: 4 } };

  // ---- chapter 5: the still heart (listen), then the Cloud Lion ----
  Q.riddle1 = { chapter: 5, npc: "oldmonk", title: "The still heart", zh: "静心",
    steps: [
      { type: "listen", allow: 2, items: [
        { say: "茶", opts: ["茶", "花", "药", "灯"] }, { say: "花", opts: ["花", "茶", "鱼", "药"] },
        { say: "药", opts: ["药", "灯", "茶", "花"] }, { say: "灯", opts: ["灯", "药", "花", "鱼"] }],
        prompt: ["静下来，听一听。", "Be still, and listen."], hint: "Press 🔊 to hear the word. No sound? Use the pinyin button." },
      { type: "boss", boss: "cloudlion", scene: "ch5_lion", winScene: "ch5_lion_win", name: "云狮", en: "Cloud Lion", level: 2, rounds: 5, hearts: 3,
        prompt: ["台阶上的石狮子，想看看你的心。", "The stone lion on the steps wants to see your heart."], hint: "Do not force it. Praise, poems and gifts work." }],
    done: ["你的心，是静的。", "Your heart is still."], reward: { xp: 160, incense: 5 } };

  // ---- chapter 6: haggling (numbers and measure words); the Night Fox Thief ----
  Q.market1 = { chapter: 6, npc: "vendor", title: "Haggling at night", zh: "夜市讲价",
    steps: [{ type: "haggle", allow: 2, rounds: [
      { npc: ["这双鞋三十块。", "These shoes are 30 yuan."], opts: [{ zh: "太贵了！二十五块，可以吗？", en: "Too expensive! Would 25 do?", ok: true }, { zh: "我要三十个。", en: "I want thirty of them." }, { zh: "鞋很好吃。", en: "The shoes taste good." }] },
      { npc: ["你要几个苹果？", "How many apples do you want?"], opts: [{ zh: "我要三个苹果。", en: "I want three apples.", ok: true }, { zh: "我要三苹果。", en: "(no measure word)" }, { zh: "我三个要苹果。", en: "(wrong word order)" }] },
      { npc: ["一共四十五块。", "That's 45 yuan altogether."], opts: [{ zh: "好的。给你钱，谢谢！", en: "OK. Here's the money, thanks!", ok: true }, { zh: "你是小狗吗？", en: "Are you a puppy?" }, { zh: "我不是钱。", en: "I am not money." }] }],
      prompt: ["夜市里，数字和量词很有用。来讲讲价！", "At the market, numbers and measure words matter. Time to haggle!"], hint: "Use 个 after a number, and put the number before the noun." }],
    done: ["夜市的人都喜欢你！", "Everyone at the night market likes you!"], reward: { xp: 130, incense: 4 } };
  Object.assign(Q.boss3.steps[0], { boss: "fox", scene: "ch6_fox", winScene: "ch6_fox_win", name: "夜狐", en: "Night Fox Thief", glyph: "狐",
    prompt: ["有一只狐狸，在夜里偷东西。", "A fox is stealing things at night."], hint: "Lure him out with a Gift or a Taunt, then strike." });
  Q.boss3.title = "The Night Fox"; Q.boss3.zh = "夜狐";

  // ---- chapter 7: finding the way (navigate); the letter; the River Dragon ----
  Q.city1.steps = [{ type: "navigate", routes: [[["right", 2], ["up", 1]], [["up", 3], ["right", 2], ["up", 1]]],
    prompt: ["河城很大。跟着我说的路走。", "The city is big. Follow the way I tell you."], hint: "上 up, 下 down, 左 left, 右 right. Count the steps." }];
  Q.city1.title = "Finding the way"; Q.city1.zh = "问路"; Q.city1.done = ["河城欢迎你！", "The river city welcomes you!"];
  Q.boss5 = { chapter: 7, npc: "boatman", requires: ["city1"], title: "The river's anger", zh: "河的怒气",
    steps: [
      { type: "scene", scene: "ch7_reveal", prompt: ["船夫有一封信给你看。", "The boatman has a letter to show you."] },
      { type: "boss", boss: "riverdragon", scene: "ch7_river", winScene: "ch7_river_win", name: "河龙", en: "River Dragon", glyph: "河", level: 3, rounds: 6, hearts: 3,
        prompt: ["河水越来越大。河龙在等你。", "The river keeps rising. The River Dragon is waiting."], hint: "Land a heavy hit (3 or more) to dam the tide." }],
    done: ["河水又静了。", "The river is calm again."], reward: { xp: 200, incense: 6 } };
  npc("boatman").quests.push("boss5");

  // ---- chapter 8: seasons and tea (ritual); the Frost Beast ----
  Q.shrine1 = { chapter: 8, npc: "taoist", title: "Seasons and tea", zh: "四季和茶",
    steps: [{ type: "ritual", items: [
      { title: ["四季的顺序", "Put the four seasons in order"], cards: [{ zh: "春天", en: "spring" }, { zh: "夏天", en: "summer" }, { zh: "秋天", en: "autumn" }, { zh: "冬天", en: "winter" }] },
      { title: ["泡茶", "Making tea"], cards: [{ zh: "烧水", en: "boil the water" }, { zh: "放茶", en: "put in the tea" }, { zh: "倒水", en: "pour in the water" }, { zh: "喝茶", en: "drink the tea" }] }],
      prompt: ["山上很冷。先做两件小事。", "It's cold on the mountain. Two small things first."], hint: "Tap the cards in the order they happen." }],
    done: ["山上有你，真好。", "It is good to have you on the mountain."], reward: { xp: 160, incense: 5 } };
  Q.boss6 = { chapter: 8, npc: "taoist", requires: ["shrine1"], title: "Ice on the mountain", zh: "山上的冰",
    steps: [{ type: "boss", boss: "frostbeast", scene: "ch8_frost", winScene: "ch8_frost_win", name: "霜兽", en: "Frost Beast", glyph: "霜", level: 3, rounds: 7, hearts: 3,
      prompt: ["山后有一只冰做的兽。", "Behind the mountain is a beast made of ice."], hint: "Only fire melts its shell: Fireball or Dragon Flame." }],
    done: ["冰化了。春天要来了。", "The ice has melted. Spring is coming."], reward: { xp: 220, incense: 6 } };
  npc("taoist").quests.push("boss6");
})();
