---
root: false
targets: ["*"]
description: "Data analysis and notebooks: reproducibility, provenance, and honest statistics"
globs: ["**/*.ipynb", "**/*.py", "**/*.sql", "**/*.csv", "**/*.parquet"]
---
# Data analysis

- Every result is reproducible from code: no manual spreadsheet steps, no hand-edited data. Pin random seeds.
- Record data provenance: source, extraction date, filters applied, row counts at each step.
- Check the obvious before modelling: nulls, duplicates, ranges, units, timezones, joins that multiply rows.
- Report uncertainty and sample sizes with every number. Do not present exploratory findings as conclusions.
- Notebooks: restart-and-run-all must succeed before committing; strip outputs containing large or sensitive data; move reusable code into modules.
- Plots have titles, labelled axes with units, and a one-line takeaway.
