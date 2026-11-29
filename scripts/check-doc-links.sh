#!/usr/bin/env bash
# Fails on any cited markdown path that does not exist.
#
# Usage: scripts/check-doc-links.sh [repo-root]     (prints one line per problem)
#   BROKEN <path> (cited in <file>:<line>)          exit 1 if any, else 0
#
# Scans tracked files only (git ls-files), so node_modules, dist and untracked
# local settings are never read. Three checks, outside the history zone:
#   (a) a path starting docs/ epics/ context/ explore/ frontend/ backend/ scripts/
#       and ending .md
#   (b) a relative markdown link  ](x.md)  resolved against the citing file
#   (c) a bare NAME.md token (upper case, digits, underscore) that matches the
#       basename of no tracked file
# Inside the history zone (docs/log/, docs/superpowers/) only (a) runs, and only
# for the doc-tree prefixes: history may mention long-deleted files by name, but
# it must not point into the doc tree wrongly.
#
# scripts/doc-links.ignore: one exact path per line, or `file:<path>` to skip every
# citation made BY that file. Trailing `# reason` comments are stripped.
set -u
export LC_ALL=C
root="${1:-$(git rev-parse --show-toplevel)}"
cd "$root" || exit 2

ignored_paths="|"
ignored_files="|"
if [ -f scripts/doc-links.ignore ]; then
  while IFS= read -r line; do
    line="${line%%#*}"
    line="$(printf '%s' "$line" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//')"
    [ -z "$line" ] && continue
    case "$line" in
      file:*) ignored_files="${ignored_files}${line#file:}|" ;;
      *) ignored_paths="${ignored_paths}${line}|" ;;
    esac
  done < scripts/doc-links.ignore
fi

tracked_basenames="$(git ls-files | awk -F/ '{print $NF}' | sort -u)"
files="$(git ls-files | grep -E '\.(md|ts|tsx|js|json|yml|yaml|sh|sql|toml)$' \
  | grep -vE '(^|/)package-lock\.json$|(^|/)api\.gen\.ts$|^scripts/check-doc-links(\.test)?\.sh$')"

report() { # path file line
  case "$ignored_paths" in *"|$1|"*) return ;; esac
  echo "BROKEN $1 (cited in $2:$3)"
}

# Strip the one delimiter character the regexes allow on either side of a match.
strip_ends() {
  local m="$1"
  case "${m:0:1}" in [A-Za-z]) ;; *) m="${m:1}" ;; esac
  case "${m: -1}" in d) ;; *) m="${m%?}" ;; esac
  printf '%s' "$m"
}

scan() {
  while IFS= read -r f; do
    case "$ignored_files" in *"|$f|"*) continue ;; esac
    prefixes='docs|epics|context|explore|frontend|backend|scripts'
    history=0
    case "$f" in docs/log/*|docs/superpowers/*) history=1; prefixes='docs|epics|context|explore' ;; esac

    # (a) path citations
    grep -noE "(^|[^A-Za-z0-9_./-])($prefixes)/[A-Za-z0-9_./-]+\.md([^A-Za-z0-9_]|\$)" "$f" 2>/dev/null |
      while IFS=: read -r ln m; do
        p="$(strip_ends "$m")"
        [ -f "$p" ] || report "$p" "$f" "$ln"
      done

    [ "$history" = 1 ] && continue

    # (b) relative links
    grep -noE '\]\([^)#[:space:]]+\.md(#[^)]*)?\)' "$f" 2>/dev/null |
      while IFS=: read -r ln m; do
        t="${m#\](}"; t="${t%\)}"; t="${t%%#*}"
        case "$t" in http*|/*|mailto:*) continue ;; esac
        [ -f "$(dirname "$f")/$t" ] || report "$t" "$f" "$ln"
      done

    # (c) bare NAME.md tokens
    grep -noE '(^|[^A-Za-z0-9_./-])[A-Z][A-Z0-9_]*\.md([^A-Za-z0-9_]|$)' "$f" 2>/dev/null |
      while IFS=: read -r ln m; do
        tok="$(strip_ends "$m")"
        printf '%s\n' "$tracked_basenames" | grep -qxF "$tok" || report "$tok" "$f" "$ln"
      done
  done <<< "$files"
}

out="$(scan | sort -u)"
if [ -n "$out" ]; then
  printf '%s\n' "$out"
  exit 1
fi
exit 0
