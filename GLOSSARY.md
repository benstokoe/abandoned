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
Observed facts used to derive a **Project**'s status: last push date, archived flag, star count, live **Site** check (including TLS), and **Last alive** date. Recorded as observed, never interpreted.
_Avoid_: Signal, metric, heuristic

**Abandoned**:
The derived status of a **Project**: its repo is archived, or no push for 6 months or more, or its **Site** is down. Computed from **Evidence**, never a human verdict.
_Avoid_: Dead, inactive, stale

**Last alive**:
The date a **Project**'s **Site** last responded successfully.
_Avoid_: Uptime, last seen, last check

**Category**:
One of a fixed list of five assigned to each **Project**: Browsers, Agents, Games, Tools, Sites. Browsers anchors the collection.
_Avoid_: Tag, topic, label

**Vibe-coded**:
A curator's subjective call on whether a **Project** was vibe-coded. Markers such as README wording, a `CLAUDE.md` or `.cursor` file, and tool commit trailers are recorded as **Evidence** supporting the call, never as the call itself.
_Avoid_: AI-generated, AI-built
