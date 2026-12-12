# Roadmap

All tasks pending verification. Implement one task at a time; update status with test evidence.

- [ ] 0. Baseline: inspect local checkout, record existing behavior, run browser smoke test, agree on policies in REQUIREMENTS.md.
- [ ] 1. Test harness: add minimal Node tests for environment, collisions, growth, tail movement, victory and fake-clock lifecycle. Preserve static deployment.
- [ ] 2. Correctness: repair timing, abandoned runs, restart timers and RAF terminal handling. Test pause/resume, repeated restart and back during auto-restart delay.
- [ ] 3. State ownership: make environment authoritative; introduce shared pure transition rules and detached snapshots; test simulation equivalence.
- [ ] 4. AI controller: normalize decisions, validate moves, handle errors, implement transactional runtime switching. Test all strategy pairs, incompatible Hamiltonian, failed initialization, paused and rapid switches. Verify switch alone preserves state and run ID.
- [ ] 5. Presentation: extract renderer and UI handlers, generic path/cycle diagnostics, registry-driven selector. Test DFS path display and mobile layout.
- [ ] 6. Algorithms: reproduce DFS loops with deterministic fixtures; improve Safe BFS edge cases; add A* via registry only. No blanket guarantees of survival.
- [ ] 7. Metrics: headless seeded trials, per-strategy segments, strict vs assisted modes, benchmark report with sample sizes and decision latency.
- [ ] 8. Portfolio: update README, UML and LLD to match implemented design; CI test workflow, static deployment and livestream smoke test.

## Suggested first Codex task
Read AGENTS.md and docs. Inspect the local repository and compare against CODE_REVIEW.md. Do not edit files yet. Report confirmed defects, disproved findings, current structure, missing tests and a minimal implementation plan for tasks 1–2. Ask for approval before implementation.
