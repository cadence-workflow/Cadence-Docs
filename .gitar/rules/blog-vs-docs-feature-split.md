---
title: Blog vs Docs Feature Split
description: Warns when a feature announcement lands as a blog without a matching docs (wiki) page, when a new feature wiki lacks a blog highlight, or when blog/docs content mixes the wrong jobs
when: A .md or .mdx file under blog/ or docs/ is created or updated in a way that introduces or substantially documents a product feature
actions: Classify whether the change is a feature announcement or new feature wiki, check for a paired counterpart, and warn (non-blocking) when the blog/docs split is missing or inverted
---

# Blog vs Docs Feature Split

When a pull request announces or documents a **product feature**, Cadence expects
two surfaces that do different jobs:

| Surface | Path | Job |
| --- | --- | --- |
| Blog | `blog/` | Why we built it, and the story around the work |
| Docs (wiki) | `docs/` | What the feature is, and how to use it |

**How it works** may live in either surface, or in both at different depth. It
must not be the only content on either side when the other side is missing.

This check is informational only. It MUST NEVER block a PR. Findings can be
dismissed with a reply when the change is not a feature launch, docs are
intentionally deferred, or the split already exists outside this PR.

## Scope

- Applies to added and modified `.md` / `.mdx` files under:
  - `blog/`
  - `docs/`
- Prefer evaluating newly added feature pages. Also evaluate modified pages when
  the diff clearly expands a feature announcement or how-to for a feature that
  previously had no paired counterpart.
- Read the changed file fully. Follow internal links only to files in this
  repository when checking for a counterpart page.

## What counts as a feature announcement

Treat a changed `blog/` page as a **feature announcement** when any of these
are true:

- Tags or title/description frame a new capability (`announcement`,
  `introducing`, `now available`, `new in Cadence`, and similar).
- The body introduces a named product surface readers are expected to adopt
  (API, CLI command, UI capability, server feature, SDK feature).
- The body includes setup, enablement, API/CLI usage, or operator steps for that
  capability.

Do **not** treat these as feature announcements (skip the pairing check):

- Community spotlights, meetup or conference recaps, roadmap retrospectives.
- Pure incident write-ups with no reusable how-to the docs should own.
- Editorial or governance posts (CNCF, adopters, process).
- Tiny copy edits that do not change the post's job.

Treat a changed `docs/` page as a **feature wiki** when it documents a named
capability readers are expected to use (concepts, client guides, operation
guide, troubleshooting for a feature), not when it is only an index, glossary,
license, or tech-review WIP page.

## Content split

### Blog owns

- **Why we built it:** problem, motivation, tradeoffs, alternatives considered.
- **Story around the work:** context, journey, incidents that motivated the
  change, adoption narrative.
- Optional **how it works** at story depth (intuition, architecture sketch).

### Docs (wiki) owns

- **What the feature is:** durable definition, scope, concepts, glossary terms.
- **How to use it:** setup, enablement, APIs, CLI, SDK examples, configuration,
  operators' steps, samples links.
- Optional **how it works** at reference depth (mechanics readers need to operate
  or debug the feature).

### Either surface may include

- A short **how it works** section.

### Cross-links when both exist

When a feature has both a blog and a docs (wiki) page, each page SHOULD link to
the other with a specific internal path (not a vague "see the docs" or "see the
blog"):

- The blog links to the docs page for what it is and how to use it.
- The docs page links to the blog for why we built it and the story around the
  work.

### Neither surface should be the only home for the other surface's job

- A feature blog that is mostly recipes, flag lists, API tables, or step-by-step
  usage with little why/story is misplaced content. Prefer moving durable how-to
  into `docs/` and keeping the blog focused on motivation and story, with a link
  to the wiki.
- A feature docs page that is mostly motivation narrative, project history, or
  "why we built this" without a clear what/how-to is misplaced content. Prefer
  moving that narrative to a blog and keeping the wiki focused on definition and
  usage.

## Pairing check (feature blogs)

For each feature announcement under `blog/`:

1. Look for a counterpart under `docs/` in the same PR, or an existing docs page
   linked from the blog body or frontmatter description.
2. A counterpart counts when it is a real docs page that covers **what it is**
   and/or **how to use it** for the same feature (concepts, client, operation
   guide, troubleshooting, and similar). A vague "see the docs" link without a
   specific page does not count.
3. If no counterpart is present or linked, emit a warning.
4. If a counterpart exists in the same PR or is clearly the matching feature
   page, confirm the blog links to that docs page with a specific path. If the
   link is missing, emit `Missing cross-link` for the blog.
5. If a counterpart exists but the blog is still the only place with durable
   how-to (setup flags, API/CLI recipes, configuration tables) and the docs page
   lacks those, warn that how-to should move to or be mirrored in docs.
6. If the blog has no why/story and reads like a how-to manual, warn that the
   post is doing the wiki's job.

Do not require a docs page for non-feature blogs listed in the exemptions above.

## Pairing check (feature docs)

For each **new** feature wiki page under `docs/` (git status `A`):

1. Decide whether the page documents a new user-facing capability readers are
   expected to adopt (named feature, API, CLI, UI, SDK, or operator surface),
   not an index, glossary, license, tech-review WIP, or small clarification of
   an already documented topic.
2. Look for a counterpart under `blog/` in the same PR, or an existing blog post
   linked from the docs body that covers why/story for the same feature.
3. If no blog counterpart is present or linked, emit a soft warning inviting a
   blog highlight. Prefer this exact framing in the warning text:

   > Consider also writing a blog to highlight this new feature. Docs should
   > cover what it is and how to use it; a blog can cover why we built it and
   > the story around the work. How it works may live in either place.

4. If a blog counterpart exists in the same PR or is clearly the matching
   feature post, confirm the docs page links to that blog with a specific path.
   If the link is missing, emit `Missing cross-link` for the docs page.
5. If the docs page itself contains a long why/story section and there is no
   linked blog, also warn that the narrative may belong in a blog with the wiki
   kept to what/how-to (`Docs doing blog job`).
6. Do not warn for modified-only docs edits, bug-fix notes, incremental API
   clarifications, or pages that only reorganize existing coverage. The blog
   highlight nudge applies to newly added feature wiki pages.

## Exemptions

Do not evaluate:

- `README.md` at any level.
- `docs/GLOSSARY.md`.
- Partials or includes whose basename begins with `_`.
- Pages under `docs/11-tech-review/` that contain only YAML frontmatter.
- Non-page assets (images, components, `_category_.json`).
- Community spotlight posts and other non-feature blog categories listed above.

## Warning format

Group findings by file. For each finding:

- Name the check (`Missing docs counterpart`, `Consider a blog highlight`,
  `Missing cross-link`, `Blog doing wiki job`, `Docs doing blog job`, or
  `How-to only on blog`).
- Give the path and a short quote or heading that triggered the judgment.
- State the expected split in one or two sentences.
- Suggest the smallest useful next step (add/link a docs page, add a blog
  highlight, add the missing cross-link, move how-to into docs, move why/story
  into a blog, or reply dismissing with rationale).

Make clear the finding is optional and does not block merging.

Examples:

> `blog/2026-06-23-cadence-schedules.md`
>
> **Missing docs counterpart:** This post introduces Schedules as a product
> feature but does not link a docs page that covers what Schedules are and how
> to use them. Add or link a page under `docs/` for definition and usage, and
> keep this post focused on why and the story. How it works may stay in either
> place. This is optional and does not block merging.

> `docs/03-concepts/16-schedules.md`
>
> **Consider a blog highlight:** This new docs page documents Schedules as a
> user-facing feature. Consider also writing a blog to highlight this new
> feature. Docs should cover what it is and how to use it; a blog can cover why
> we built it and the story around the work. How it works may live in either
> place. This is optional and does not block merging.

> `blog/2026-06-23-cadence-schedules.md` and `docs/03-concepts/16-schedules.md`
>
> **Missing cross-link:** Both surfaces exist for Schedules, but one side does
> not link to the other with a specific path. Add a blog → docs link for usage
> and a docs → blog link for why/story. This is optional and does not block
> merging.

## FORBIDDEN - Never do

- Do not block a pull request.
- Do not modify files under review.
- Do not require a docs page for community spotlights, event recaps, or
  non-feature editorial posts.
- Do not require a blog for every docs clarification or small API update. The
  blog highlight warning is soft and only for newly added feature wiki pages.
- Do not demand that "how it works" appear in only one place.
- Do not treat the blog highlight warning as a blocker or as a demand to rewrite
  the docs page; it is an invitation to add a paired blog.
- Do not accept a vague "see the docs" or "see the blog" phrase as a cross-link;
  require a specific internal path.
- Do not rewrite the contributor's prose; only report the missing split.
- Do not cite a real pull request, commit, or author as an example of a
  violation. Invented examples are fine; a real file may be cited only as a
  desired form.
- Do not re-check frontmatter completeness, prose style, featured links, or PR
  description quality. Other `.gitar/rules/` files own those checks.
