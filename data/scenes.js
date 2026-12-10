// Cutscenes (see js/scene.js). A beat: { who, zh, en, show:{id:slot}, off:[id], fx, hole, bg, pause, choice }.
// Slots: left | center | right. "you" is the player's avatar. {好} marks a character that can show as a hole (hole:true) or filled in.
// Text is teaching material: keep the Chinese at the chapter's HSK level (narration included) and put the translation in `en`.
window.CAST = {
  afu:        { zh: "阿福", en: "A-Fu", look: { sprite: "afu", skin: "#e2a877", hair: "#1a1210", hairStyle: "short", outfit: "#1f7f86", trim: "#f2c14e", pants: "#2b2f3a" } },
  zhou:       { zh: "老周", en: "Old Zhou", look: { sprite: "zhou", skin: "#c68a5a", hair: "#8a8a90", hairStyle: "short", outfit: "#4f6b3a", trim: "#c9a45a", pants: "#3a2a1a", beard: true, build: 1.12 } },
  smith:      { zh: "铁匠", en: "Smith Tie", look: { sprite: "smith", skin: "#c68a5a", hair: "#1a1210", hairStyle: "short", outfit: "#4a3a34", trim: "#e8873a", pants: "#2b2f3a", build: 1.35, beard: true } },
  forgemaster:{ zh: "炉师", en: "Forge Master", look: { sprite: "forgemaster", skin: "#d9ad85", hair: "#8a8a90", hairStyle: "topknot", outfit: "#a8261a", trim: "#f2c14e", pants: "#3a2a1a", beard: true, build: 1.15 } },
  stonebeast: { zh: "石兽", en: "Stone Beast", creature: "stonebeast" },
  firedragon: { zh: "火龙", en: "Fire Dragon", creature: "firedragon" },
  scribe:     { zh: "墨无", en: "Mo Wu, the Blank Scribe", creature: "scribe" },
};

window.SCENES = {
  // ---------- prologue: the world is fading (plays before the first blank) ----------
  prologue_world: { bg: "night", video: "shadow", gloss: "每信近", title: ["字村", "Hanzi Village"], beats: [
    { zh: "字村，是一个有很多字的村子。", en: "Hanzi Village is a village full of characters." },
    { zh: "村里的人，每天用字说话，用字写信。", en: "Every day the villagers talk and write letters with characters." },
    { zh: "可是，最近，字一个一个不见了。", en: "But lately the characters are vanishing, one by one.", fx: "blank" },
    { zh: "字不见了，话也不见了。", en: "When a character goes, the words go with it.", fx: "blank" },
    { zh: "字不见了，路也不见了，人也不见了。", en: "Then the roads go, and then the people.", fx: "rumble" },
    { zh: "只有字炉，还有火。字炉可以做出新的字。", en: "Only the Forge still has fire. The Forge can make new characters." },
    { zh: "这时，有一个人走进了村子。那个人，就是你。", en: "Then someone walks into the village. That someone is you." },
  ] },
  // ---------- prologue: the first blank ----------
  prologue_blank: { bg: "village", title: ["序章", "Prologue: The first blank"], beats: [
    { zh: "早上，字村很安静。", en: "Morning. Hanzi Village is quiet." },
    { show: { afu: "left", you: "right" } },
    { who: "afu", zh: "你{好}！我是阿福。", hole: true, fx: "blank", en: "Hello! I'm A-Fu." },
    { who: "afu", zh: "咦？我的话里，不见了一个字。", en: "Huh? A character is missing from what I said." },
    { who: "afu", zh: "最近，村子里的字，一个一个不见了。", en: "Lately the characters in the village are disappearing, one by one." },
    { who: "afu", zh: "字炉可以做出新的字。你能帮我吗？", en: "The Forge can make new characters. Can you help me?" },
    { who: "afu", zh: "把“女”和“子”放在一起，就是“好”。去字炉试一试。", en: "Put 女 and 子 together and you get 好. Go and try it in the Forge." },
  ] },
  prologue_fill: { bg: "village", title: ["好回来了", "The character is back"], beats: [
    { show: { afu: "left", you: "right" } },
    { who: "afu", zh: "你{好}！我是阿福。", fx: "flash", en: "Hello! I'm A-Fu. (The character is back!)" },
    { who: "afu", zh: "太好了！“好”回来了！谢谢你！", en: "Wonderful! 好 is back! Thank you!" },
    { who: "afu", zh: "现在，跟我说一说话吧。", en: "Now, talk with me." },
  ] },

  // ---------- chapter 1 ends: the shadow ----------
  ch1_shadow: { bg: "night", video: "shadow", title: ["暗影", "A shadow on the hill"], beats: [
    { zh: "晚上，村里的灯很亮。", en: "At night the lanterns of the village are bright." },
    { show: { afu: "left", you: "center" } },
    { who: "afu", zh: "你今天学了很多字。", en: "You learned a lot of characters today." },
    { zh: "山上，有一个高高的影子。", en: "On the hill stands a tall shadow.", show: { scribe: "right" }, fx: "rumble" },
    { who: "afu", zh: "那是……墨无？", en: "That is... Mo Wu?" },
    { who: "scribe", zh: "我要把所有的字，都擦掉。", en: "I will erase every character." },
    { off: ["scribe"], fx: "blank" },
    { who: "afu", zh: "他走了。我们要小心。", en: "He is gone. We must be careful." },
  ] },

  // ---------- chapter 2: the forest ----------
  ch2_intro: { bg: "forest", title: ["第二章", "Chapter 2: The river and the forest"], beats: [
    { zh: "森林在村子的北边。树很高，晚上很黑。", en: "The forest is north of the village. The trees are tall and the nights are dark." },
    { show: { zhou: "right", you: "left" } },
    { who: "zhou", zh: "我是老周。我在这儿砍树。", en: "I'm Old Zhou. I cut wood here." },
    { who: "zhou", zh: "晚上，我听见很大的声音。", en: "At night I hear a very loud sound." },
    { who: "zhou", zh: "一只石头做的大狗，坐在一棵树下面。", en: "A big dog made of stone sits under a tree." },
    { who: "zhou", zh: "它不让别人过去。你想去看看吗？", en: "It lets no one pass. Do you want to go and see?" },
  ] },
  ch2_beast: { bg: "forest", title: ["石兽", "The Stone Beast"], beats: [
    { zh: "一只石兽坐在大树下。", en: "A stone beast sits under the great tree.", show: { stonebeast: "right", you: "left" } },
    { who: "stonebeast", zh: "谁……动了我的树根？", en: "Who... touched my root?", fx: "rumble" },
    { who: "you", zh: "这个树根是“木”的一部分。我要拿回来。", en: "This root is a part of the character 木. I am taking it back." },
    { who: "stonebeast", zh: "不行。有人对我说：不要让别人过去。", en: "No. Someone told me: let no one pass." },
    { who: "stonebeast", zh: "来吧。", en: "Come, then.", fx: "shake" },
  ] },
  ch2_beast_win: { bg: "forest", title: ["石兽之后", "After the Stone Beast"], beats: [
    { zh: "石兽碎了。树根发出绿色的光。", en: "The stone beast breaks. The root glows green.", show: { you: "center" }, fx: "flash" },
    { who: "you", zh: "石头上有墨……是谁做的？", en: "There is ink on the stone... Who did this?" },
    { zh: "远处，一个声音说：“空白，才是最好的。”", en: "From far away a voice says: 'Blank is best.'", fx: "blank" },
  ] },

  // ---------- chapter 3: the volcano ----------
  ch3_intro: { bg: "volcano", title: ["第三章", "Chapter 3: Fire mountain"], beats: [
    { zh: "火山很热，空气很干。", en: "The volcano is hot and the air is dry." },
    { show: { smith: "right", you: "left" } },
    { who: "smith", zh: "我是铁匠。山里有一条龙。", en: "I'm the smith. There is a dragon in the mountain." },
    { who: "smith", zh: "它很老，很大，也很难过。", en: "It is old, very big, and very sad." },
    { who: "smith", zh: "它不是坏龙。有人用墨，把它关在里面。", en: "It is not a bad dragon. Someone locked it in there with ink." },
    { who: "smith", zh: "去吧。用你的字。", en: "Go. Use your characters." },
  ] },
  ch3_dragon: { bg: "volcano", title: ["火龙", "The Fire Dragon"], beats: [
    { zh: "火龙躺在红色的石头上。", en: "The fire dragon lies on the red rocks.", show: { firedragon: "right", you: "left" } },
    { who: "firedragon", zh: "谁来了？我的火很热。", en: "Who comes? My fire burns hot." },
    { who: "you", zh: "我是来帮你的。", en: "I came to help you." },
    { who: "firedragon", zh: "帮我？没有人能帮我。墨关着我。", en: "Help me? No one can. The ink holds me." },
    { who: "firedragon", zh: "我的火越来越大。我不想伤你。", en: "My fire grows bigger and bigger. I do not want to hurt you.", fx: "rumble" },
  ] },
  ch3_dragon_win: { bg: "volcano", title: ["火龙之后", "After the Fire Dragon"], beats: [
    { zh: "火慢慢地凉了。墨从龙的身上掉下来。", en: "The fire slowly cools. The ink falls from the dragon.", show: { firedragon: "right", you: "left" }, fx: "flash" },
    { who: "firedragon", zh: "谢谢你，小朋友。", en: "Thank you, little one." },
    { who: "firedragon", zh: "他叫墨无。他要去炉殿。", en: "His name is Mo Wu. He is going to the Great Forge." },
    { who: "firedragon", zh: "你要快一点。字炉在山的后面。", en: "Hurry. The Forge is behind the mountain." },
  ] },

  // ---------- chapter 9: the Great Forge ----------
  ch9_choice: { bg: "forge", title: ["炉殿", "The Great Forge"], beats: [
    { zh: "炉殿里很热。炉师在等你。", en: "It is hot in the Great Forge. The Forge Master is waiting.", show: { forgemaster: "right", you: "left" } },
    { who: "forgemaster", zh: "墨无，是我的第一个学生。", en: "Mo Wu was my first student." },
    { who: "forgemaster", zh: "他想写一个最好的字。写不出来，他就把别的字都擦掉了。", en: "He wanted to write the best character. When he could not, he began erasing all the others." },
    { who: "forgemaster", zh: "我想让他回来。可是，你来决定。", en: "I want him back. But you decide." },
    { choice: { key: "ending", zh: "你想怎么做？", en: "What will you do?", options: [
      { zh: "打败他，擦掉他的墨。", en: "Beat him and wipe his ink away.", value: "erase" },
      { zh: "打败他，给他一个字。", en: "Beat him, then give him a character.", value: "restore" },
    ] } },
    { who: "forgemaster", zh: "好。去吧。", en: "Good. Go." },
  ] },
  ch9_scribe: { bg: "ink", video: "ink", title: ["墨无", "The Blank Scribe"], beats: [
    { zh: "炉殿的后面，什么字也没有。", en: "Behind the Great Forge there is not a single character.", show: { scribe: "right", you: "left" }, fx: "blank" },
    { who: "scribe", zh: "你来了。你的字，也不好。", en: "You came. Your characters are not good either." },
    { who: "you", zh: "字不用最好。字是用来说话的。", en: "Characters do not have to be the best. They are for talking." },
    { who: "scribe", zh: "……那我就把你的话，也擦掉。", en: "...Then I will erase your words as well.", fx: "rumble" },
  ] },
  ending_erase: { bg: "ink", title: ["结局", "Ending: Blank"], beats: [
    { zh: "墨无的墨，一点一点地不见了。", en: "Mo Wu's ink disappears bit by bit.", show: { scribe: "right", you: "left" }, fx: "flash" },
    { who: "scribe", zh: "我……写不出来……", en: "I... cannot write it..." },
    { off: ["scribe"] },
    { zh: "字村又有字了。可是，炉里很安静。", en: "The village has its characters again. But it is quiet in the forge.", bg: "village" },
  ] },
  ending_restore: { bg: "forge", video: "forge", title: ["结局", "Ending: Have"], beats: [
    { zh: "墨无坐在地上。他的墨很少了。", en: "Mo Wu sits on the ground. He has little ink left.", show: { scribe: "right", you: "left", forgemaster: "center" } },
    { who: "scribe", zh: "我的名字，是什么字？", en: "What character is my name?" },
    { who: "you", zh: "“无”不是空的。我给你一个新的字：“有”。", en: "无 is not empty. I give you a new character: 有 (to have)." },
    { who: "scribe", zh: "有……我有一个字了。", en: "有... I have a character.", fx: "flash" },
    { who: "forgemaster", zh: "欢迎回来，我的学生。", en: "Welcome back, my student." },
    { zh: "字炉里，又有了火。", en: "In the Forge, there is fire again." },
  ] },
};
