---
root: false
targets: ["*"]
description: "Kubernetes conventions: declarative, namespaced, resource-limited, safe rollouts"
globs: ["**/k8s/**", "**/kubernetes/**", "**/manifests/**", "**/Chart.yaml", "**/values*.yaml", "**/kustomization.yaml"]
---
# Kubernetes

- Declarative only: change manifests/Helm/Kustomize in git, then apply via the pipeline. No imperative `kubectl edit/patch/scale` on shared clusters without explicit approval.
- Every workload sets resource requests and limits, liveness/readiness probes, a non-root security context, and a specific image tag.
- Always specify the namespace and the context. Confirm `kubectl config current-context` before any write; anything containing `prod` is read-only unless approved.
- `kubectl delete`, scaling to zero, and rolling out to production require explicit user confirmation and a rollback plan (`rollout undo` or previous revision).
- Secrets via the project's mechanism (External Secrets, sealed-secrets, cloud secret manager) - never plain `Secret` manifests with values in git.
- Verify: `kubectl apply --dry-run=server`, `helm template`/`kustomize build` diffs, and after rollout `kubectl rollout status` plus a probe of the service.
