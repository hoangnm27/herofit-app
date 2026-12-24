# final renders: all.sh [id...]   both views of every exercise, 4 at a time -> out/<id>.mp4 and out/<id>_side.mp4
# view 1 is a three-quarter view, view 2 the straight one (side, front or top)
cd "$(dirname "$0")"
while read id y1 p1 y2 p2; do
  [ $# -gt 0 ] && case " $* " in *" $id "*) ;; *) continue ;; esac
  echo "$id $y1 $p1 -"; echo "$id $y2 $p2 _side"
done <<'L' | xargs -P 4 -L1 sh -c 's=$3; [ "$s" = - ] && s=; SUFFIX=$s node render.mjs $0 $1 $2 1440 1080 2>&1 | grep -E "frames,|rror"; rm -rf "out/$0$s"'
pike_pushup 35 10 2 4
elevated_pike_pushup 35 10 2 4
dead_hang 35 5 2 2
wall_sit 40 8 2 4
dead_bug 30 22 2 6
hollow_hold 30 18 2 6
bear_crawl 30 8 2 4
crab_walk 35 12 2 4
frog_jump 35 8 2 3
arm_circles 65 8 90 4
open_book 20 32 0 84
archer_pushup 65 15 90 8
band_lat_pulldown -28 8 0 4
L
