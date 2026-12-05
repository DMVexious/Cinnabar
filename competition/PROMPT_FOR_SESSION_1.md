# Prompt to paste into yesterday's session (2 December)

Open the Claude Code session (or chat) where the game was first built, paste everything inside the box below as a new message, and send the reply back to me (or paste it straight into `AI_COLLABORATION_LOG.md` under a heading "Session 1 · 2 Dec").

```text
I am entering this project in a student competition that requires an honest "AI collaboration log". I need you to reconstruct yesterday's work from THIS conversation only. Rules:

- Use only what is actually visible in this conversation. Do NOT invent, guess, smooth over or add anything. If something is not visible to you (for example because the conversation was compacted or summarised), write "NOT VISIBLE" instead.
- Quote my messages WORD FOR WORD, including typos and slang. Do not clean them up.
- Do not flatter me or the project. Keep it plain and factual.

Produce this, in Markdown, in this order:

1. TOOLS. Which AI tools, models and platforms were used in this session (name the exact model if you know it), and which outside tools or data sources the project uses (datasets, libraries, fonts, services).

2. MY MESSAGES. A numbered list of every message I sent in this session, verbatim, in order. If there are too many, include all messages that gave a requirement, a decision, a correction, a bug report or an approval, and say how many short messages you left out.

3. ROUNDS OF IMPROVEMENT. Group the work into at least 3 and at most 8 rounds. For each round give:
   - Round title
   - Key prompt (my words, verbatim)
   - What you changed (the main files and features)
   - Problems or bugs that came up, and how they were found and fixed
   - Decision I made (what I chose, rejected, approved or asked you to redo) and why, if I said why

4. WHAT THE AI DID vs. WHAT I DID. Two short lists. For my side, list only things I demonstrably did in this conversation (for example: set direction, chose features, tested something and reported results, pasted something, approved something). Do not credit me with anything not visible here.

5. THINGS A JUDGE MIGHT QUESTION. Anything in the project that came from outside this conversation or before it (an existing template, copied code, downloaded data, a previous project), and anything you are not sure was written fresh in this session.

6. GAPS. What you could not see or cannot verify.

Finish with the date and time range of the session if you can see it, otherwise write "dates NOT VISIBLE".
```

**What to do with the answer**
- Paste it into `docs/competition/AI_COLLABORATION_LOG.md` as "Session 1 · 2 Dec", above Round 1, and keep its wording. Delete nothing it says is "NOT VISIBLE"; fill those gaps yourself.
- Check every "Decision I made" line is really yours. If it isn't, fix it.
- If the earlier session has been compacted and the old messages are gone, say so in the log. A shorter, honest log is better than a complete invented one.
