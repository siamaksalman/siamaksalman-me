import type { Post } from "@/lib/types"

export const retryPost: Post = {
  id: "when-coding-agents-should-stop",
  slug: "when-coding-agents-should-stop",
  title: "Make the Agent Earn Its Next Retry",
  excerpt: "When the same test fails twice, ask what the next run could prove. A ticket scanner shows where to draw the line.",
  created_at: "2026-12-26T16:50:00Z",
  updated_at: "2026-12-26T16:50:00Z",
  published: true,
  content: `A ticket gets scanned at 8:03. Someone scans it again at 8:07. What time did the customer enter?

In [Taylor Luttrell-Williams’s CI workshop](https://www.youtube.com/watch?v=d9EXwn1Eshs), a second scan can overwrite the first admission time. The interesting part is how easily a coding agent could “fix” the resulting test failure. Change the expected time to 8:07. Green build. Wrong answer for a venue that promises to keep the first admission time.

Now imagine the agent has already tried two fixes. Both failed the same assertion. Would you pay for a third?

## Ask for the experiment

I’d give the agent one rule. **Before retrying, name the observation that would change your next move.**

“Try a different update query” tells me nothing. Here’s a retry I’d approve.

> Read the stored admission time immediately after the second scan, then compare it with the API response. If storage still says 8:03 and the API says 8:07, inspect the response mapping. If both say 8:07, trace the write.

That’s a useful run even if it changes zero lines. It eliminates one of two plausible causes. And if nobody knows whether the field means first admission or most recent scan, send that question to the person who owns the door policy. Another database trace can’t answer it.

## Put the rule in the loop

The [Hacker News discussion of gated agent loops](https://news.ycombinator.com/item?id=49478619) describes setting success and failure criteria for each stage. Here’s how I’d apply that idea to one flaky corner of a build.

1. **Record the failure.** Keep the test name, expected and actual values, and the smallest command that reproduces it.
2. **Pause on a repeat.** Require a new hypothesis and a check that distinguishes it from the last one. Keep the original acceptance test intact.
3. **Hand back a decision.** If the agent runs out of useful checks or hits its spending cap, attach the last observation and the smallest unanswered question to the pull request.

[Martin Keen’s breakdown of agent costs](https://www.youtube.com/watch?v=TDVSP1ragTA&t=385s) makes the case for measuring cost per completed task. I’d take that down to a single decision in CI. For a week, log every time you allow a third attempt. How many produced a fix a reviewer accepted without another round of work? Divide the cost of **all** those third attempts, including the failures, by that count.

If none succeeded, you’ve found a good place to stop earlier. And the next engineer gets to start with “the database still says 8:03.” That’s a much better handoff than “I tried three times.”`,
}

export const gitPosts = [retryPost]
