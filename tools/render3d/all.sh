set -e
cd "$(dirname "$0")"
while read id yaw pitch; do OUT=../../assets/figures3d node render.mjs $id $yaw $pitch 1440 1080 2>&1 | grep -E "frames,|error" ; rm -rf out/$id; done <<'L'
pike_pushup 35 10
elevated_pike_pushup 35 10
dead_hang 35 5
wall_sit 40 8
dead_bug 30 22
hollow_hold 30 18
bear_crawl 35 10
crab_walk 35 12
frog_jump 35 8
arm_circles 65 8
open_book 10 70
archer_pushup 65 15
band_lat_pulldown 35 10
L
ls -la ../../assets/figures3d/*.mp4 | awk '{print $5,$9}'
