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

rm -rf "$r" "$c"
exit $fail
