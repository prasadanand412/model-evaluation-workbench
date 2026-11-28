# Product scope

Help students, instructors and researchers inspect saved binary classification outputs in a desktop browser. First value is identifying a specific fixed or newly wrong example. Repeat value is using it again after another training run.

Planned MVP: built-in synthetic demo, local CSV mapping and validation, one-run confusion counts and accuracy, separate cutoffs, shared-ID comparison, four selectable groups, unmatched records, row inspection and filtered exports.

Out of scope: training, object detection, pixel masks, multiclass evaluation, automatic causal diagnosis, servers and databases. Labels-only input, linked cutoff controls, additional metrics and a notebook entry point remain proposals. Change the authoritative contract before implementing extensions.

Pilot questions: do students have stable IDs, saved scores and time to export them? Can they distinguish a threshold change from a difference between runs? Does someone return with their own predictions?
