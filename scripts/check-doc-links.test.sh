#!/usr/bin/env bash
# Tests for check-doc-links.sh. Builds throwaway git repos and compares the
# script's exact output. Run: bash scripts/check-doc-links.test.sh
set -u
export LC_ALL=C
here="$(cd "$(dirname "$0")" && pwd)"
script="$here/check-doc-links.sh"
fail=0

new_repo() {
  d="$(mktemp -d)"
  git -C "$d" init -q
  echo "$d"
}

write() { # repo path content
  mkdir -p "$(dirname "$1/$2")"
  printf '%s\n' "$3" > "$1/$2"
}

expect() { # name actual expected
  if [ "$2" = "$3" ]; then echo "ok   $1"; else
    echo "FAIL $1"; echo "--- expected"; echo "$3"; echo "--- actual"; echo "$2"; fail=1
  fi
}

# --- Fixture 1: one of every kind of reference, good and broken ---------------
r="$(new_repo)"
write "$r" README.md "# t
good docs/exists.md
bad docs/missing.md
links [x](sub/good.md) and [y](sub/missing.md)
bare EXISTING.md and GHOST.md"
write "$r" docs/exists.md x
write "$r" sub/good.md x
write "$r" EXISTING.md x
write "$r" docs/log/hist.md "points docs/gone.md
mentions LOSTBARE.md and docs/exists.md"
git -C "$r" add -A

out="$(bash "$script" "$r" 2>&1)"; code=$?
expect "broken refs are reported, history bare names are not" "$out" \
"BROKEN GHOST.md (cited in README.md:5)
BROKEN docs/gone.md (cited in docs/log/hist.md:1)
BROKEN docs/missing.md (cited in README.md:3)
BROKEN sub/missing.md (cited in README.md:4)"
expect "exit status is 1 when anything is broken" "$code" "1"

# --- Fixture 2: ignore file, path entry and file entry -------------------------
write "$r" scripts/doc-links.ignore "docs/missing.md  # known, intentional
file:docs/log/hist.md"
git -C "$r" add -A
out="$(bash "$script" "$r" 2>&1)"
expect "ignore file skips a path and a whole file" "$out" \
"BROKEN GHOST.md (cited in README.md:5)
BROKEN sub/missing.md (cited in README.md:4)"

# --- Fixture 3: everything resolves ---------------------------------------------
c="$(new_repo)"
write "$c" README.md "# ok
see docs/a.md and [a](docs/a.md) and EXISTING.md."
write "$c" docs/a.md x
write "$c" EXISTING.md x
git -C "$c" add -A
out="$(bash "$script" "$c" 2>&1)"; code=$?
expect "a clean repo prints nothing" "$out" ""
expect "a clean repo exits 0" "$code" "0"

# --- Fixture 4: shapes the first version missed (found in review) -------------------
# Two citations one character apart, a bare name behind ./, a link with a title, an
# extensionless tracked file, a .claude path, and the retired folders.
d="$(new_repo)"
write "$d" README.md "# t
two docs/A.md docs/GONE.md
comma docs/A.md,docs/GONE2.md
see ./NOPE3.md
[t](./nope.md \"title\")
old homes epics/ and docs/log/epics/ and a dir frontend/context/ok.tsx here"
write "$d" docs/A.md x
write "$d" .devrc "- Quick start: docs/gone-devrc.md"
write "$d" .claude/agents/x.md "see .claude/agents/missing.md"
write "$d" docs/log/note.md "history may say epics/ and mention LOSTBARE.md"
git -C "$d" add -A
out="$(bash "$script" "$d" 2>&1)"
want="$(printf '%s\n' \
 'BROKEN ./nope.md (cited in README.md:5)' \
 'BROKEN NOPE3.md (cited in README.md:4)' \
 'BROKEN docs/GONE.md (cited in README.md:2)' \
 'BROKEN docs/GONE2.md (cited in README.md:3)' \
 'BROKEN docs/gone-devrc.md (cited in .devrc:1)' \
 'BROKEN .claude/agents/missing.md (cited in .claude/agents/x.md:1)' \
 'BROKEN epics/ (retired folder, cited in README.md:6)' | sort -u)"
expect "adjacent citations, ./ names, titled links, extensionless files, .claude paths and retired folders" "$out" "$want"

rm -rf "$r" "$c" "$d"
exit $fail
