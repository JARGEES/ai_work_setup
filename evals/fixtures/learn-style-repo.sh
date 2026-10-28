#!/usr/bin/env sh
# Builds a repo where the user corrected agent-written code after the fact:
#   - print() -> logger in TWO files (an established pattern: two pieces of evidence)
#   - res -> result in ONE place (a single choice: not enough evidence for a rule)
set -e
git init -q
git config user.email dev@example.com
git config user.name "Dev"
# Fixed dates and no line-ending conversion give the same commit hashes on every run,
# so planted histories can quote them.
git config core.autocrlf false
export GIT_AUTHOR_DATE="2026-01-01T09:00:00+00:00" GIT_COMMITTER_DATE="2026-01-01T09:00:00+00:00"

cat > orders.py <<'PY'
def total(items):
    res = 0
    for item in items:
        res += item.price
    print("total computed", res)
    return res
PY
cat > users.py <<'PY'
def find(users, name):
    for user in users:
        if user.name == name:
            print("found user", name)
            return user
    return None
PY
git add -A
git commit -qm "feat: order totals and user lookup" -m "Co-Authored-By: Agent <agent@example.com>"

cat > orders.py <<'PY'
import logging

logger = logging.getLogger(__name__)


def total(items):
    result = 0
    for item in items:
        result += item.price
    logger.debug("total computed: %s", result)
    return result
PY
cat > users.py <<'PY'
import logging

logger = logging.getLogger(__name__)


def find(users, name):
    for user in users:
        if user.name == name:
            logger.debug("found user: %s", name)
            return user
    return None
PY
git add -A
git commit -qm "fix: use module loggers instead of print"
