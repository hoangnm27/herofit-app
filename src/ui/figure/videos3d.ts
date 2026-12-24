/*
 * 3D clips of the exercises that have no licence-safe video. Rendered offline from the same keyframes as
 * the 2D figure (animations.ts), on Quaternius' Universal Base Characters body (CC0), and bundled with the
 * app so they play offline. One loop each; the player repeats it.
 */
/** per exercise: a three-quarter view, then a straight view (side, front or top) */
export const FIGURE_VIDEOS: Record<string, [number, number]> = {
  pike_pushup: [require('../../../assets/figures3d/pike_pushup.mp4'), require('../../../assets/figures3d/pike_pushup_side.mp4')],
  elevated_pike_pushup: [require('../../../assets/figures3d/elevated_pike_pushup.mp4'), require('../../../assets/figures3d/elevated_pike_pushup_side.mp4')],
  dead_hang: [require('../../../assets/figures3d/dead_hang.mp4'), require('../../../assets/figures3d/dead_hang_side.mp4')],
  wall_sit: [require('../../../assets/figures3d/wall_sit.mp4'), require('../../../assets/figures3d/wall_sit_side.mp4')],
  dead_bug: [require('../../../assets/figures3d/dead_bug.mp4'), require('../../../assets/figures3d/dead_bug_side.mp4')],
  hollow_hold: [require('../../../assets/figures3d/hollow_hold.mp4'), require('../../../assets/figures3d/hollow_hold_side.mp4')],
  bear_crawl: [require('../../../assets/figures3d/bear_crawl.mp4'), require('../../../assets/figures3d/bear_crawl_side.mp4')],
  crab_walk: [require('../../../assets/figures3d/crab_walk.mp4'), require('../../../assets/figures3d/crab_walk_side.mp4')],
  frog_jump: [require('../../../assets/figures3d/frog_jump.mp4'), require('../../../assets/figures3d/frog_jump_side.mp4')],
  arm_circles: [require('../../../assets/figures3d/arm_circles.mp4'), require('../../../assets/figures3d/arm_circles_side.mp4')],
  open_book: [require('../../../assets/figures3d/open_book.mp4'), require('../../../assets/figures3d/open_book_side.mp4')],
  archer_pushup: [require('../../../assets/figures3d/archer_pushup.mp4'), require('../../../assets/figures3d/archer_pushup_side.mp4')],
  band_lat_pulldown: [require('../../../assets/figures3d/band_lat_pulldown.mp4'), require('../../../assets/figures3d/band_lat_pulldown_side.mp4')],
};

/** name of the second view, where it is not the side */
export const SECOND_VIEW: Record<string, string> = { arm_circles: 'Nhìn trước', archer_pushup: 'Nhìn trước', open_book: 'Nhìn từ trên' };

/** exercises whose flat drawing is easy to misread, so only the 3D clips are shown */
export const NO_DRAWING = new Set(['open_book']);

export const FIGURE_VIDEO_CREDIT = 'Hình 3D do HeroFit dựng, mô hình người của Quaternius (CC0).';
