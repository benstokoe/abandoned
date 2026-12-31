# Abandoned

A curated museum of projects whose owners stopped pushing them. This glossary fixes the vocabulary shared by the record, the refresh job, and the site.

## Language

**Project**:
One GitHub repo — the unit listed on the site. A **Project** may have one **Site**.
_Avoid_: Entry, item, repo, listing

**Site**:
A **Project**'s live URL, not the **Project** record itself. A **Project** can lack a **Site**.
_Avoid_: Link, homepage, deployment

**Evidence**:
Observed facts used to derive a **Project**'s status and **Freshness**: last push date, **Last commit** date, last update date, archived flag, star count, contributor count, commits in the last day, week, month and year, live **Site** check (including TLS), **First seen alive** and **Last seen alive by Wayback** dates, and **Last alive** date. Recorded as observed, never interpreted.
_Avoid_: Signal, metric, heuristic

**Last commit**:
The date of the most recent commit on a **Project** repository's default branch. Shown beside **Last push**.
_Avoid_: Last change, commit time

**First seen alive**:
The earliest Wayback Machine capture of a **Project**'s **Site**.
_Avoid_: First archive, birth date

**Last seen alive by Wayback**:
The latest Wayback Machine capture of a **Project**'s **Site**.
_Avoid_: Last archive, archive date

**Revived**:
A **Project** that was previously **Stale** and later received a new push. Recorded with the date of that push.
_Avoid_: Back from the dead, returned

**Last activity**:
The most recent of a **Project**'s last push and last update. **Freshness** is read from this date; when there is none, the project is **Unobserved**.
_Avoid_: Last commit, last seen

**Freshness**:
The derived band of a **Project** from its **Last activity**: **Very fresh**, **Fresh**, **Getting on**, **Cooling**, **Stale**, or **Unobserved**. Separate from **Abandoned**: a fresh project can still be abandoned by an archived repo or a down site.
_Avoid_: Health, score, activity level

**Very fresh**:
**Freshness** band: **Last activity** 7 days ago or less.
_Avoid_: New, hot

**Fresh**:
**Freshness** band: **Last activity** 8 to 30 days ago.
_Avoid_: Recent, active

**Getting on**:
**Freshness** band: **Last activity** 31 to 90 days ago.
_Avoid_: Aging, slowing

**Cooling**:
**Freshness** band: **Last activity** 91 to 180 days ago.
_Avoid_: Quiet, cooling off

**Stale**:
**Freshness** band: **Last activity** more than 180 days ago. A fixed band, separate from the **Abandonment window**; **Abandoned** is also true if the repo is archived or the **Site** is down.
_Avoid_: Dead, abandoned, inactive

**Abandonment window**:
The threshold for the stale signal: 1 week, 2 weeks, 1 month, 3 months (default), 6 months, or 1 year since **Last activity**. A visitor setting on the collection, persisted in the URL (`abandoned`) and localStorage; archived repos and down sites stay **Abandoned** regardless of the window.
_Avoid_: Stale window, timeout, cutoff

**Unobserved**:
No **Evidence** recorded yet, so no **Abandoned** status and no **Freshness** band are derived.
_Avoid_: Unknown, unchecked

**Abandoned**:
The derived status of a **Project**: its repo is archived, or no activity for longer than the **Abandonment window** (3 months by default), or its **Site** is down. Computed from **Evidence**, never a human verdict.
_Avoid_: Dead, inactive

**Window**:
A rolling period used by the **Leaderboard**: day (24 hours), week (7 days), month (30 days), or year (365 days).
_Avoid_: Period, timescale, timeframe

**Commits**:
The count of own commits on a **Project** repository's default branch within a **Window** or calendar year. History predating repository creation counts when its authors are the project's own and is excluded when imported upstream; a GitHub fork, or a mixed pre-creation history, is not measured because its commits cannot be separated. Repo-less projects have no commits and are not ranked.
_Avoid_: Pushes, changes

**Last alive**:
The date a **Project**'s **Site** last responded successfully.
_Avoid_: Uptime, last seen, last check

**Category**:
One of a fixed list of five assigned to each **Project**: Browsers, Agents, Games, Tools, Sites. Browsers anchors the collection.
_Avoid_: Tag, topic, label

**Successor**:
A **Project** that people moved to when another stopped. Recorded on the stopped **Project** as `successors` and shown as "Replaced by →"; a curator's note, never derived from **Evidence**.
_Avoid_: Replacement, heir, fork

**Up for adoption**:
A **Project** whose owner has publicly said it is done and is looking for a maintainer. Recorded on the entry as `upForAdoption` with the owner's wording in `adoptionNote` and a link in `adoptionSource`; a curator's record from the owner's own words, never derived from **Evidence**.
_Avoid_: Orphaned, unowned, abandoned-but-free

**Adopted**:
A **Project** that a new maintainer has taken on. Recorded on the entry as `adopted` with `adoptionNote` and `adoptionSource`; a curator's record, never derived from **Evidence**.
_Avoid_: Rescued, revived, reclaimed

**Still alive report**:
A correction filed from a **Project** page through the "Still alive — update this" form, reporting the **Project** is still active, up for adoption, adopted, or that a field is wrong. Parsed by the same intake workflow as a submission; the curator opens or merges the resulting pull request.
_Avoid_: Appeal, dispute, challenge

**Vibe-coded**:
A curator's subjective call on whether a **Project** was vibe-coded. Markers such as README wording, a `CLAUDE.md` or `.cursor` file, and tool commit trailers are recorded as **Evidence** supporting the call, never as the call itself.
_Avoid_: AI-generated, AI-built
