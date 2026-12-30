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

export const bottleneckPost: Post = {
  id: "measure-agent-work-at-the-bottleneck",
  slug: "measure-agent-work-at-the-bottleneck",
  title: "Measure Agent Work at the Bottleneck",
  excerpt: "A two-week experiment to find out whether coding agents are speeding up delivery or moving work into the review queue.",
  created_at: "2026-12-30T19:38:42Z",
  updated_at: "2026-12-30T19:38:42Z",
  published: true,
  content: `An agent can finish a change overnight. That does not mean the team delivered it overnight. If the pull request waits two days for someone who understands the billing system, the bottleneck is still sitting in that review queue.

In [Beyond Coding’s conversation with Picnic CTO Daniel Gebler](https://www.youtube.com/watch?v=qUNCUpouHV8), the discussion turns from claims about individual coding speed to systems thinking, cognitive load and the work agents can do while engineers are offline. That distinction matters: a faster draft is useful only if the rest of the system can absorb it.

## Try one queue for two weeks

Take a recurring task, such as adding a field to an invoice export. Give an agent a short brief: the field’s meaning, a sample input and output, the files it may change, and the tests that must stay intact. Ask it to open a small pull request with the commands run and any unresolved assumptions.

Then track four timestamps: when the task was ready, when the first pull request appeared, when review began, and when the change reached production. Record review and rework time too. Compare with similar recent changes, noting differences in scope and risk. If the agent halves drafting time but doubles review time, that is a useful finding—not evidence that the team is twice as fast.

The [IBM Technology comparison of BMAD and GSD](https://www.youtube.com/watch?v=-Mip_TAht3M) frames a related choice around planning, specifications and focused context. You do not need to adopt either framework to run this experiment. Start with enough written intent for a reviewer to check the result, then add structure only where ambiguity repeatedly causes rework.

## Change the constraint, not the dashboard

At the end of the trial, look at where work waited. If reviewers struggled with missing business rules, improve the brief. If integration failures dominated, make the relevant checks easy to run before review. If changes were too large to understand, split the task at a stable interface and land smaller increments.

The [Hacker News discussion about agent-generated code and review](https://news.ycombinator.com/item?id=50059523) shows why this is not settled: practitioners disagree about how much automated review can safely replace human attention. Treat those comments as experiences, not a controlled productivity study.

This measurement has limits. Similar tasks are never identical, small samples are noisy, and faster delivery says nothing by itself about defects that surface later. Watch escaped defects and support burden alongside lead time. The aim is not a universal multiplier. It is to find the next constraint your own team can remove.`,
}

export const gitPosts = [retryPost, bottleneckPost]
