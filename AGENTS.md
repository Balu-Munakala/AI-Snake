# AI-Snake — Agent instructions

## Mission
Evolve the existing vanilla JavaScript Canvas Snake game into a maintainable LLD portfolio project and autonomous livestream application. Preserve working behavior and existing algorithms.

## Workflow
- Read docs/REQUIREMENTS.md, CODE_REVIEW.md, ARCHITECTURE.md, LLD.md and ROADMAP.md before implementation.
- Inspect actual files before changing them; documentation is a proposed design, not proof of current behavior.
- Work on one roadmap task at a time. Explain affected files, design tradeoffs and tests before broad changes. Do not commit, push, install dependencies or rewrite unrelated code without approval.
- Add regression tests before changing behavior where practical. Report commands run, results and untested cases. Update roadmap only for verified work.
- Keep vanilla JavaScript, HTML and CSS; prefer ES modules and Node's built-in test runner when migration is approved. Keep static hosting compatible.
- Prefer small cohesive modules over unnecessary classes or patterns. Remove dead code only after checking references.

## Invariants
- SnakeEnvironment is the authoritative board state. Strategies receive snapshots, never mutate live state.
- Switching strategies must preserve snake, food, score, run identity, elapsed active time and lifecycle state. Apply at a tick boundary; reject incompatible switches without changing active strategy.
- Hamiltonian activation requires cycle/body compatibility, not just a legal first move.
- All actual and simulated moves use the same rules. Invalid decisions, exceptions and no-path outcomes must be explicit.
- One active loop and at most one restart timer. Pause excludes active play time. Finalize each run once.
- Keep raw algorithm benchmarks separate from assisted/fallback runs.
- Do not add algorithm-specific branches to the core engine or renderer when a generic contract suffices.

## Definition of done
Tests pass, browser smoke checks are documented, existing gameplay remains usable, relevant docs are updated, and limitations are reported.
