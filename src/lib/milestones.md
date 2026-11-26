# Milestones

The milestone chart on the home page is drawn from the Mermaid block at the end of this file. It is
a valid Mermaid flowchart, so GitHub renders it, but the site parses it itself and lays it out on
its own: one icon per milestone, in project boxes, with arrows for dependencies. There are no
dates; left-to-right order comes only from the arrows. Mermaid may arrange the nodes differently
from the site.

## Conventions

The site reads only this subset of Mermaid, and any other line fails the build with an error
naming its line number.

- The block starts with `flowchart LR` (or `graph LR`). `%%` comments, `classDef` and `direction`
  lines are ignored.
- A milestone is a node on its own line: `<id>["<Title>"]`. The title is always in double quotes
  and cannot contain `"`.
- The id is `<kind>-<name>`, for example `spec-gp-0-8-1`: letters and digits, with single `-`
  between them. The first part cannot be a Mermaid keyword (`end`, `style`, `class`, `classDef`,
  `graph`, `flowchart`, `subgraph`, `linkStyle`, `interpolate`, `click` or `direction`), and an id
  cannot be the same as a subgraph id. The kind is the part before the first `-` and picks the icon
  (see the table below); any other kind is drawn as a plain circle.
- The id is also the anchor of the matching checklist item on the project page. Mark that item by
  ending its first line with `<!-- #spec-gp-0-8-1 -->` (invisible on GitHub). The build fails if a
  milestone links to a project page that has no such item.
- Classes mark a milestone's state: `done` means it has been achieved (its icon is filled in), and
  `labelled` shows its title next to the icon. Add one to a node with `:::done` after it, or to
  several with `class <id>,<id> done`. A node takes only one `:::` class; use a `class` line for a
  second one.
- `subgraph <slug> [<Project name>]` ... `end` is a project, drawn as a box around the milestones
  declared inside it. Quote a name that has any of `( ) [ ] { } |`, as in
  `subgraph <slug> ["<Project name>"]`. The subgraph id is the project slug: when a project page
  with that slug exists, the box and its milestones link to it. Subgraphs cannot be nested.
- Milestones declared outside any subgraph belong to no project and have no box.
- Dependencies come after all nodes and subgraphs, outside any subgraph: `a --> b --> c` and
  `a & b --> c`, with whitespace around `-->` and `&`. Declaring them last keeps Mermaid from moving
  nodes into the wrong box. Every id must be a declared milestone, and there must be no cycles.
- `click <id> href "<url>"` links that milestone to `<url>` instead, used exactly as written.

| Kind          | Meaning           |
| ------------- | ----------------- |
| `spec`        | Spec release      |
| `poc`         | Proof of concept  |
| `demo`        | Demo              |
| `performance` | Performance       |
| `perftest`    | Performance test  |
| `reliability` | Reliability       |
| `weights`     | Final gas weights |
| `conformance` | Conformance test  |
| `audited`     | Audited           |
| `sdk`         | SDK release       |
| `migration`   | Migration         |
| `launch`      | Launch            |

## Milestones

```mermaid
flowchart LR
    classDef done fill:#95daf3,stroke:#95daf3,color:#131313
    classDef labelled font-weight:bold

    sdk-jam["SDK 1.0 released"]:::labelled
    launch-public-testnet["JAM public testnet launched"]:::labelled
    launch-jam["JAM 1.0 launched"]:::labelled

    subgraph graypaper [GrayPaper]
        spec-gp-0-8["GP 0.8 released"]:::done
        audited-gp-0-8["External GP 0.8 audit complete"]:::done
        spec-gp-0-8-1["GP 0.8.1 released"]
        spec-gp-0-9["GP 0.9 released"]
        audited-gp-1-0["GP 1.0 external audit complete"]
        spec-gp-1-0["GP 1.0 released"]:::labelled
    end

    subgraph polkajam [PolkaJAM]
        conformance-gp-0-7-2["PolkaJAM implements GP 0.7.2"]:::done
        conformance-gp-0-8["PolkaJAM implements GP 0.8"]:::done
        conformance-gp-0-8-1["PolkaJAM implements GP 0.8.1"]
        weights-gp-0-9["Final PVM gas model"]
        conformance-gp-1-0["PolkaJAM implements GP 1.0"]
        audited-JAM-external["PolkaJAM external audit complete"]
        performance-full-capacity["Full capacity stress test performant over 2 days"]
        reliability-byzantine["Byzantine stress test stable over 2 days"]
    end

    subgraph parachain-service [Parachain Service]
        spec-parachain-service["Parachain Service and Cumulus specs approved"]:::done
        poc-parachain-service["Working proof of concept"]:::done
        demo-parachain-testnet["Running on a testnet"]
        demo-xcmp["Messages between two parachains"]
        audited-parachain-service["Parachain Service audit complete"]
        perftest-parachain-migration["Switchover to Parachain Service stress tested"]
    end

    subgraph ahmv2 [AHM v2]
        conformance-ahmv2["Code complete"]
        perftest-ahmv2["Migration stress tested"]
        migration-ahmv2["Functionality migrated off the Relay Chain"]
    end

    spec-gp-0-8 --> audited-gp-0-8 & conformance-gp-0-8 --> spec-gp-0-8-1 --> conformance-gp-0-8-1 --> spec-gp-0-9 --> audited-gp-1-0 --> spec-gp-1-0 --> conformance-gp-1-0
    conformance-gp-0-7-2 --> conformance-gp-0-8 --> conformance-gp-0-8-1 --> conformance-gp-1-0
    conformance-gp-0-7-2 --> weights-gp-0-9 --> spec-gp-0-9
    conformance-gp-1-0 --> audited-JAM-external & reliability-byzantine & performance-full-capacity --> launch-public-testnet

    spec-parachain-service --> poc-parachain-service --> demo-parachain-testnet --> demo-xcmp --> audited-parachain-service --> perftest-parachain-migration

    audited-JAM-external --> sdk-jam

    conformance-ahmv2 --> perftest-ahmv2 --> migration-ahmv2 --> perftest-parachain-migration

    sdk-jam & launch-public-testnet & perftest-parachain-migration --> launch-jam
```
