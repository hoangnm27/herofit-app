# floor and smoothness check of every clip, 4 at a time
cd "$(dirname "$0")"
echo ${*:-pike_pushup elevated_pike_pushup dead_hang wall_sit dead_bug hollow_hold bear_crawl crab_walk frog_jump arm_circles open_book archer_pushup band_lat_pulldown} | tr ' ' '\n' | xargs -P 4 -I{} node probe.mjs "hf.audit(${STEP:-10})" {}
