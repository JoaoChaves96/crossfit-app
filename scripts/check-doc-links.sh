#!/usr/bin/env bash
# Fails on any cited markdown path that does not exist.
#
# Usage: scripts/check-doc-links.sh [repo-root]     (prints one line per problem)
#   BROKEN <path> (cited in <file>:<line>)          exit 1 if any, else 0
#
# Scans every tracked text file (git ls-files; binaries, lock files and generated
# types are skipped), so node_modules, dist and untracked local settings are never
# read. A citation is a maximal run of path characters that ends in `.md`, so two
# citations a single character apart are both seen. Outside the history zone:
#   (a) a path starting docs/ epics/ context/ explore/ frontend/ backend/ scripts/
#       .claude/ designs/ must exist (a leading ./ is ignored);
#   (b) a ../ path, or a markdown link target `](x.md ...)` (titles allowed), is
#       resolved against the citing file;
#   (c) a bare NAME.md (upper case, digits, underscore) must match the basename of
#       some tracked file;
#   (d) a mention of a retired folder (context/ epics/ explore/) is flagged.
# Inside the history zone (docs/log/, docs/superpowers/) only (a) runs, and only
# for the doc-tree prefixes docs/ epics/ context/ explore/: history may mention
# long-deleted files by name, but it must not point into the doc tree wrongly.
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
files="$(git ls-files | grep -vE '\.(png|jpe?g|gif|ico|svg|woff2?|ttf|otf|pdf|zip|lock|map|pen|mp4|mov)$|(^|/)package-lock\.json$|(^|/)api\.gen\.ts$|^scripts/check-doc-links(\.test)?\.sh$')"

report() { # path file line [note]
  case "$ignored_paths" in *"|$1|"*) return ;; esac
  if [ -n "${4:-}" ]; then echo "BROKEN $1 ($4, cited in $2:$3)"; else echo "BROKEN $1 (cited in $2:$3)"; fi
}

doc_tree='docs/*|epics/*|context/*|explore/*'
code_tree='frontend/*|backend/*|scripts/*|.claude/*|designs/*'

scan() {
  while IFS= read -r f; do
    case "$ignored_files" in *"|$f|"*) continue ;; esac
    history=0
    case "$f" in docs/log/*|docs/superpowers/*) history=1 ;; esac

    # Path-like tokens ending in .md. The optional tail lets `x.mdx` match whole,
    # so it can be dropped below instead of being truncated into a false `x.md`.
    grep -noIE '[A-Za-z0-9_./-]+\.md[A-Za-z0-9_]*' "$f" 2>/dev/null |
      while IFS=: read -r ln tok; do
        case "$tok" in *.md) ;; *) continue ;; esac
        case "$tok" in /*) continue ;; esac            # absolute paths and URL remnants
        rel="${tok#./}"
        case "$rel" in
          ../*)
            [ "$history" = 1 ] && continue
            [ -f "$(dirname "$f")/$rel" ] || report "$tok" "$f" "$ln" ;;
          docs/*|epics/*|context/*|explore/*)
            [ -f "$rel" ] || report "$rel" "$f" "$ln" ;;
          frontend/*|backend/*|scripts/*|.claude/*|designs/*)
            [ "$history" = 1 ] && continue
            [ -f "$rel" ] || report "$rel" "$f" "$ln" ;;
          */*) ;;                                      # other relative paths: links only, below
          *)
            [ "$history" = 1 ] && continue
            # All-caps only: `Space.md` in TypeScript is a design token, not a document.
            if [[ "$rel" =~ ^[A-Z][A-Z0-9_]*\.md$ ]]; then
              printf '%s\n' "$tracked_basenames" | grep -qxF "$rel" || report "$rel" "$f" "$ln"
            fi ;;
        esac
      done

    [ "$history" = 1 ] && continue

    # (b) markdown link targets that the token rules above do not already cover
    grep -noIE '\]\([^)#[:space:]]+\.md' "$f" 2>/dev/null |
      while IFS=: read -r ln m; do
        t="${m#\](}"
        case "$t" in http*|/*|mailto:*) continue ;; esac
        case "${t#./}" in ../*|docs/*|epics/*|context/*|explore/*|frontend/*|backend/*|scripts/*|.claude/*|designs/*) continue ;; esac
        [ -f "$(dirname "$f")/${t#./}" ] || report "$t" "$f" "$ln"
      done

    # (d) retired folders
    grep -noIE '(^|[^A-Za-z0-9_./-])(context|epics|explore)/' "$f" 2>/dev/null |
      while IFS=: read -r ln m; do
        case "${m:0:1}" in [a-z]) ;; *) m="${m:1}" ;; esac
        report "$m" "$f" "$ln" "retired folder"
      done
  done <<< "$files"
}

out="$(scan | sort -u)"
if [ -n "$out" ]; then
  printf '%s\n' "$out"
  exit 1
fi
exit 0
