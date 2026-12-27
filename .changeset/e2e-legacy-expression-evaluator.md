---
'@n8n-probe/e2e': patch
---

`runWorkflow` registers n8n's legacy expression evaluator before it runs a workflow. `n8n-workflow` 2.50.11 and 3.7 stopped building it themselves, so every `={{ }}` parameter failed with "The legacy expression evaluator is not registered". The `@n8n/tournament` class comes from `n8n-workflow`'s own dependency, so nothing extra needs installing; older versions are unaffected.
