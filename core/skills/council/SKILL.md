---
name: council
description: "Convene several specialist reviewers with conflicting mandates on one decision, then synthesise where they actually disagree. Use for architecture choices, contested plans, build-vs-buy, or any decision that is expensive to reverse."
targets: ["*"]
---

# The council

A panel is only worth its cost when the members are pulling in different directions. A council that agrees produced nothing a single reviewer would not have. So: give each seat a mandate that conflicts with the others', and make the synthesis name the split rather than average it.

## When to convene
- A design choice that is expensive to reverse (data model, boundary, dependency, hosting).
- A plan the developer is uneasy about, or one you produced and cannot find fault with.
- Build vs. buy, framework choice, migration strategy.

**When not to:** anything reversible in an afternoon, anything with one obvious answer, or as a substitute for reading the code. A council on a trivial question is theatre and burns the developer's budget.

## Seats

Convene three to five. The first two are the backbone; add the rest by relevance.

| Seat | Mandate | Pulls toward |
|---|---|---|
| architect | structure, boundaries, how it evolves | the design that survives change |
| skeptic | attack it - assumptions, failure modes, simpler alternative | not building it, or building less |
| product-shaper | the person with the problem | solving the real need sooner |
| operator | running it at 3am: deploy, rollback, observe, cost | the boring, debuggable option |
| domain specialist | the specific area - data, interface, contract, performance | correctness in their area |

Run them **in parallel**, each with the same brief and no knowledge of the others' answers. Independence is the point; a seat that sees another's verdict first will anchor on it.

## Brief each seat with
1. The decision, in one sentence, as a question with at least two answers.
2. The context they need - the design document section, the relevant code paths, the constraints.
3. The output contract below. Nothing about what the other seats think.

## Each seat returns
```
POSITION   <one sentence - what they would do>
BECAUSE    <2-4 bullets, each a reason grounded in evidence they can point at>
COST       <what their recommendation gives up>
BREAKS IF  <the condition that would make them wrong>
CONFIDENCE high | medium | low
```
A seat that cannot find a real objection says so explicitly rather than inventing one.

## Synthesis

Do not average. Produce:

```
## Council on: <the decision>

### Where they agree
<only the substantive agreement - "all four want it tested" is noise>

### Where they split
| Seat | Position | Core reason |
<the actual disagreement, stated fairly from each side>

### What the disagreement is really about
<name the underlying trade-off: speed vs. reversibility, coupling vs.
duplication, cost now vs. cost later. This is the sentence the developer
is paying for.>

### What would settle it
<the evidence, spike, or measurement that turns this from opinion into fact>

### Recommendation
<one option, the reason it wins given the stated constraints, and the
condition under which the other option becomes right>
```

If the seats agree, say so plainly and note that the council added confidence but no new options - that is a useful result and should not be dressed up.

## Mechanics
Run the seats as parallel subagents of the current session. Where other agent command-line tools are installed and logged in, a seat may instead be delegated to one of them for a genuinely different model's view - the brief and the output contract are unchanged, so seats can be mixed. Record the outcome in the feature document's **Alternatives considered** table and, if it changes direction, in the project's decision log.
