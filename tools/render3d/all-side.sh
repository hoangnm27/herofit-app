set -e
cd "$(dirname "$0")"
# second angle: straight from the side (or front / above), the view that shows the form best
while read id yaw pitch; do SUFFIX=_side OUT=../../assets/figures3d node render.mjs $id $yaw $pitch 1440 1080 2>&1 | grep -E "frames,|error" ; rm -rf out/${id}_side; done <<'L'
pike_pushup 2 4
elevated_pike_pushup 2 4
dead_hang 2 2
wall_sit 2 4
dead_bug 2 6
hollow_hold 2 6
bear_crawl 2 4
crab_walk 2 4
frog_jump 2 3
arm_circles 90 4
open_book 0 86
archer_pushup 90 8
band_lat_pulldown 2 4
L
