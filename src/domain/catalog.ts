import type { Exercise, Media } from './types';

// Media licences were read from the source APIs on 2026-12-11:
// - wger.de exercise videos: CC BY-SA 4.0, author "Goulart" (https://wger.de/api/v2/video/)
// - Wikimedia Commons, Category:Fitness_animations: per-file licence shown below
// - Wikimedia Commons yoga and stretch photos (read 2026-12-12): per-file licence shown below; CDC
//   "strength training for older adults" drawings are US government works in the public domain
// Clips marked `approximate` show a close variant (for example a two-arm version of a one-arm move).

const wger = (path: string, approximate = false): Media => ({
  kind: 'video',
  uri: `https://wger.de/media/exercise-video/${path}`,
  credit: { author: 'Goulart / wger.de', license: 'CC BY-SA 4.0', source: 'https://wger.de' },
  approximate,
});

const commons = (path: string, author: string, license: string, approximate = false): Media => ({
  kind: 'gif',
  uri: `https://upload.wikimedia.org/wikipedia/commons/${path}`,
  credit: {
    author,
    license,
    source: `https://commons.wikimedia.org/wiki/File:${decodeURIComponent(path.split('/').pop() ?? '')}`,
  },
  approximate,
});

/** Still photo from Commons, served as a ~960 px thumbnail when the original is larger. */
const photo = (path: string, author: string, license: string, width: number, approximate = false): Media => {
  const file = path.split('/').pop() ?? '';
  return {
    kind: 'image',
    uri:
      width > 960
        ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/960px-${file}`
        : `https://upload.wikimedia.org/wikipedia/commons/${path}`,
    credit: { author, license, source: `https://commons.wikimedia.org/wiki/File:${decodeURIComponent(file)}` },
    approximate,
  };
};

/** Commons video served as its MPEG-4 transcode, which both iOS and Android play (the original is WebM). */
const commonsClip = (path: string, transcode: string, author: string, license: string, approximate = false): Media => {
  const file = path.split('/').pop() ?? '';
  return {
    kind: 'video',
    uri: `https://upload.wikimedia.org/wikipedia/commons/transcoded/${path}/${file}.${transcode}`,
    credit: { author, license, source: `https://commons.wikimedia.org/wiki/File:${decodeURIComponent(file)}` },
    approximate,
  };
};
/** Still image from wger.de with its own per-image licence (read from the wger API). */
const wgerImage = (path: string, author: string, license: string, exerciseId: number, approximate = false): Media => ({
  kind: 'image',
  uri: `https://wger.de/media/exercise-images/${path}`,
  credit: { author: `${author} / wger.de`, license, source: `https://wger.de/en/exercise/${exerciseId}/view/` },
  approximate,
});

/** Commons GIF served as a smaller animated thumbnail (Wikimedia allows only some widths, 330 px is one). */
const commonsGifThumb = (path: string, width: number, author: string, license: string, approximate = false): Media => {
  const file = path.split('/').pop() ?? '';
  return {
    kind: 'gif',
    uri: `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/${width}px-${file}`,
    credit: { author, license, source: `https://commons.wikimedia.org/wiki/File:${decodeURIComponent(file)}` },
    approximate,
  };
};
const CDC = 'CDC (US government)';
const EK = 'Everkinetic';
const W = 'Wensceslao';
const M = {
  pushups: commons('8/8f/Pushups.gif', W, 'CC BY-SA 4.0'),
  squats: commons('e/e6/Squats.gif', W, 'CC BY-SA 4.0'),
  burpees: commons('a/ac/Burpees.gif', W, 'CC BY-SA 4.0'),
  highKnees: commons('4/4e/High_knees.gif', W, 'CC BY-SA 4.0'),
  legRaises: commons('5/50/Legraises.gif', W, 'CC BY-SA 4.0'),
  situps: commons('a/a0/Situps.gif', W, 'CC BY-SA 4.0', true),
  jumpRope: commons('6/6c/Jumpingrope.gif', W, 'CC BY-SA 4.0'),
  skierJacks: commons('2/23/Skierjacks.gif', W, 'CC BY-SA 4.0'),
  jumpingJacks: commons('a/ac/Jumpingjacks.gif', W, 'CC BY-SA 4.0'),
  touchAnkles: commons('d/d2/Touchankles.gif', W, 'CC BY-SA 4.0'),
  pullupGif: commons('4/40/Pullup.gif', 'Extremistpullup (en.wikipedia)', 'CC BY-SA 3.0'),
  pushupPhoto: commons('b/b8/Liegestuetz02_ani_fcm.gif', 'Frank C. Muller', 'CC BY-SA 4.0'),
  dbRowSingle: wger('81/e77555c7-8165-44c9-904d-2007471d8232.mp4'),
  dbRowPair: wger('2669/812acc12-bc73-4fed-b00f-732c43dcf369.mp4'),
  pullover: wger('161/3d9b72f6-22da-49f1-93eb-3d09ba7070e4.mp4', true),
  lateralRaise: wger('348/db747ec0-6f38-4735-a0e4-5e5048a7536c.mp4', true),
  shoulderPress: wger('567/ba7c85db-40f6-4dde-87f2-c44bc4ff2616.mp4', true),
  bulgarian: wger('1706/b49070e3-e460-4ad5-be17-fbcaa13ba6e9.mp4', true),
  lunge: wger('205/8b5acf7e-0e22-46d8-b5a9-6f7b4b94cfc5.mp4', true),
  hammerCurl: wger('272/90caa959-13da-4620-94cb-d99212158bb8.mp4'),
  altCurl: wger('1192/83e33344-7543-4e0f-81b4-43990d38e7f3.mp4'),
  kickback: wger('655/e5cf126f-aec4-46af-9dc7-045a60c22def.mp4'),
  ohTriceps: wger('211/12fa59a1-5578-4b5c-bb23-f71bc98afa09.MP4'),
  pullups: wger('475/11ab2a25-ca6b-481f-9161-1043c17e2534.mp4'),
  dips: wger('194/d039ec90-474d-47a9-a3ad-bf0b00828c82.MP4'),
  rearDelt: wger('82/47041d26-85e6-427c-93c0-2c8991aa32c1.mp4', true),
  calfRaise: wger('622/53776e4d-a2f3-4042-b3c1-b0f2be2d99af.mp4', true),
  dbFly: wger('238/8b5935a2-0cfb-4579-9e8f-40b6218d1d25.MP4'),
  dbBench: wger('75/80b9ff28-2c65-4c3d-8dfd-ed573ed60d2c.MP4'),
  inclineDb: wger('537/e8987644-a057-43e4-a404-b9794dfe23ad.mp4'),
  rdl: wger('507/b683ff23-5eb7-4631-bd82-12ca7cd61165.mp4', true),
  bridge: photo('8/8c/Dvipada_pitham.jpg', 'Joseph RENGER', 'CC BY-SA 3.0', 645),
  bridgeApprox: photo('8/8c/Dvipada_pitham.jpg', 'Joseph RENGER', 'CC BY-SA 3.0', 645, true),
  cobra: photo('a/ae/Bhujangasana_Yoga-Asana_Nina-Mel.jpg', 'Kennguru', 'CC BY 3.0', 979),
  forwardFold: photo('d/dc/Paschimottanasana.jpg', 'Joseph RENGER', 'CC BY-SA 3.0', 884),
  lowLunge: photo('d/d3/Low_Lunge.jpg', 'BameSanah88', 'CC BY-SA 4.0', 1124),
  downDog: photo('5/57/Downward-Facing-Dog.JPG', 'Iveto', 'CC BY 3.0', 2793),
  warrior2: photo('1/1d/Virabhadrasana_II_-_Warrior_II_Pose.jpg', 'lululemon athletica', 'CC BY 2.0', 2000),
  tree: photo('4/4d/Kavya_-_Vrikshasan.jpg', 'LYUkavyat3008', 'CC BY 4.0', 2448),
  catCow: photo('4/48/Yoga_at_Your_Park_-_Bidalasana.jpg', "Mary O'Neill", 'Public domain', 2074),
  child: photo('0/0b/Balasana.JPG', 'Iveto', 'CC BY-SA 4.0', 1737),
  mountain: photo('6/6f/Tadasana_Yoga-Asana_Nina-Mel.jpg', 'Kennguru', 'CC BY 3.0', 800),
  chestStretch: commons('4/41/Chest_stretch-CDC_strength_training_for_older_adults.gif', CDC, 'Public domain', true),
  // Read from the Commons API on 2026-12-12 (licence in extmetadata).
  marchApprox: commons('4/4e/High_knees.gif', W, 'CC BY-SA 4.0', true),
  supineTwist: photo('5/55/Waist_Rotating_Pose.jpg', 'Satheesan.vn', 'CC BY-SA 3.0', 1024),
  lowLungeReach: photo('d/d3/Low_Lunge.jpg', 'BameSanah88', 'CC BY-SA 4.0', 1124, true),
  suitcaseCarry: commonsClip('1/1c/Kettlebell_Farmer_Walks.webm', '360p.mpeg4.mov', 'Taco fleur', 'CC BY-SA 4.0'),
  // Read from the Commons and wger APIs on 2026-12-13 (licence in extmetadata / per-image licence fields);
  // every file was opened and checked by eye for the right move, one clear person and no watermark.
  mountainClimber: photo('1/14/Airmen_perform_%22mountain_climbers%22.jpg', 'US Air Force', 'Public domain', 2100),
  jab: photo('1/1c/Jab3.jpg', 'Alain Delmas', 'CC BY-SA 3.0', 905, true),
  powerJump: commonsClip('1/17/Conditioning_Drill_1-_Power_Jump.webm', '360p.mpeg4.mov', 'US Army', 'Public domain', true),
  bandPress: photo('8/80/Woman_exercising_with_resistance_band_in_a_gym_setting.jpg', 'Shixart1985', 'CC BY 2.0', 4912),
  bandRow: commonsGifThumb('5/5e/Bent_over_rows_with_resistance_bands_01.gif', 330, 'GyorgyGajdos', 'CC BY-SA 4.0'),
  bandLateral: photo('a/a6/Girl_doing_lateral_raises_with_bands.jpg', 'Tyler Read', 'CC BY 2.0', 6000),
  bandFly: photo('7/72/Back-flyes-with-resistance-bands-1.png', EK, 'CC BY-SA 3.0', 715, true),
  curlCdc: commons('6/66/Biceps_curl-CDC_strength_training_for_older_adults.gif', CDC, 'Public domain', true),
  benchDip: photo('9/95/Bench-dips-2.png', EK, 'CC BY-SA 3.0', 284),
  chairSquat: commons('a/a9/Squat-CDC_strength_training_for_older_adults.gif', CDC, 'Public domain'),
  goodMorning: photo('a/a1/Good-mornings-1.png', EK, 'CC BY-SA 3.0', 832, true),
  singleLegRdl: wgerImage('1641/68d9488d-2596-420f-be0f-52aa70732c83.webp', 'AlucardEvil40', 'CC BY-SA 4.0', 1641, true),
  kbSwing: photo('3/3b/Kettlebell_swing_with_arms_fully_extended.jpg', 'Taco fleur', 'CC BY-SA 4.0', 1280),
  plank: wgerImage('458/e13f92a4-69ae-4043-ae1f-70f155a53024.png', 'utkb', 'CC BY-SA 4.0', 458),
  birdDog: wgerImage('957/0fd94587-6021-4763-856e-7227f5fcba2a.png', 'utkb', 'CC BY-SA 4.0', 957),
  sidePlank: photo('f/f0/Side-plank-1.png', EK, 'CC BY-SA 3.0', 900),
  hangingCrunch: commonsClip('5/5e/Hanging_crunches_-_exercise_demonstration_video.webm', '360p.mpeg4.mov', 'FitnessScape', 'CC BY 3.0'),
  pallofCable: wgerImage('1194/074e1766-4208-4a67-a211-9721772d99b0.png', 'prevail90', 'CC BY-SA 4.0', 1194, true),
  chairPose: photo('5/5b/A_style_of_Utkatasana.JPG', 'Thamizhpparithi Maari', 'CC BY-SA 3.0', 3648),
  singleLegStand: photo('d/db/Single_leg_stand.jpg', 'Bao Bao Leung 0218', 'CC BY-SA 4.0', 7395),
  tandemWalk: photo('7/7a/Tandem_walk.jpg', 'Vivian Evans', 'CC BY-SA 2.0', 2448, true),
  kidsDancing: photo('f/fd/Children_dancing.jpg', 'Yann', 'CC BY-SA 4.0', 2732),
  proneExt: commons('2/2f/Floor_back_extensions-CDC_strength_training_for_older_adults.gif', CDC, 'Public domain', true),
};

type Def = Omit<Exercise, 'requires' | 'stresses' | 'impact' | 'mode' | 'minAge' | 'mistakes'> &
  Partial<Pick<Exercise, 'requires' | 'stresses' | 'impact' | 'mode' | 'minAge' | 'mistakes'>>;

const ex = (d: Def): Exercise => ({
  requires: [],
  stresses: [],
  impact: 'none',
  mode: 'reps',
  minAge: 13,
  mistakes: [],
  ...d,
});

export const EXERCISES: Exercise[] = [
  // ---------- Warm-up and mobility ----------
  ex({
    id: 'arm_circles', name: { vi: 'Xoay tay', en: 'Arm circles' }, disciplines: ['mobility', 'kids'],
    pattern: 'mobility', primary: ['mobility'], difficulty: 1, minAge: 5, mode: 'time',
    cues: ['Duỗi thẳng tay sang hai bên', 'Xoay vòng nhỏ rồi lớn dần', 'Đổi chiều sau nửa thời gian'],
  }),
  ex({
    id: 'cat_cow', media: [M.catCow], name: { vi: 'Mèo - bò', en: 'Cat-cow' }, disciplines: ['mobility', 'yoga', 'kids'],
    pattern: 'mobility', primary: ['mobility'], secondary: ['lower_back'], difficulty: 1, minAge: 5, mode: 'time',
    cues: ['Chống tay dưới vai, gối dưới hông', 'Hít vào: võng lưng xuống, ngẩng đầu', 'Thở ra: cong lưng lên, cúi đầu'],
  }),
  ex({
    id: 'worlds_greatest_stretch', media: [M.lowLungeReach], name: { vi: 'Giãn cơ tổng hợp', en: "World's greatest stretch" },
    disciplines: ['mobility'], pattern: 'mobility', primary: ['mobility'], unilateral: true, difficulty: 2, minAge: 10, mode: 'time',
    stresses: ['hip'],
    cues: ['Bước dài về trước thành tư thế lunge', 'Khuỷu tay cùng bên hạ xuống sát bàn chân', 'Mở ngực, xoay tay lên trần'],
  }),
  ex({
    id: 'open_book', name: { vi: 'Xoay lưng ngực (open book)', en: 'Open book rotation' }, disciplines: ['mobility'],
    pattern: 'mobility', primary: ['mobility', 'upper_back'], unilateral: true, difficulty: 1, minAge: 8, mode: 'time',
    cues: ['Nằm nghiêng, gối gập 90 độ', 'Mở tay trên ra sau, mắt nhìn theo tay', 'Giữ gối dính sát sàn'],
  }),
  ex({
    id: 'march_in_place', media: [M.marchApprox], name: { vi: 'Đi bộ tại chỗ', en: 'March in place' }, disciplines: ['hiit', 'mobility', 'kids'],
    pattern: 'conditioning', primary: ['cardio'], difficulty: 1, minAge: 5, mode: 'time', impact: 'low',
    cues: ['Nâng gối ngang hông', 'Đánh tay theo nhịp', 'Thở đều'],
  }),
  ex({
    id: 'jumping_jacks', name: { vi: 'Bật nhảy dang chân', en: 'Jumping jacks' }, disciplines: ['hiit', 'kids'],
    pattern: 'conditioning', primary: ['cardio'], difficulty: 1, minAge: 5, mode: 'time', impact: 'high',
    stresses: ['knee', 'ankle'], media: [M.jumpingJacks],
    cues: ['Tiếp đất bằng mũi bàn chân, gối hơi chùng', 'Tay và chân mở ra cùng lúc'], easier: 'march_in_place',
  }),
  ex({
    id: 'high_knees', name: { vi: 'Chạy nâng cao đùi', en: 'High knees' }, disciplines: ['hiit', 'kids'],
    pattern: 'conditioning', primary: ['cardio'], secondary: ['abs'], difficulty: 2, minAge: 6, mode: 'time',
    impact: 'high', stresses: ['knee', 'ankle'], media: [M.highKnees],
    cues: ['Thân thẳng, gối lên ngang hông', 'Tiếp đất nhẹ bằng mũi chân'], easier: 'march_in_place',
  }),
  ex({
    id: 'skier_jacks', name: { vi: 'Bật nhảy trượt tuyết', en: 'Skier jacks' }, disciplines: ['hiit'],
    pattern: 'conditioning', primary: ['cardio'], difficulty: 2, minAge: 8, mode: 'time', impact: 'high',
    stresses: ['knee', 'ankle'], media: [M.skierJacks], cues: ['Đổi chân trước sau nhịp nhàng', 'Tay ngược chiều chân'],
    easier: 'march_in_place',
  }),
  ex({
    id: 'mountain_climber', media: [M.mountainClimber], name: { vi: 'Leo núi', en: 'Mountain climber' }, disciplines: ['hiit', 'calisthenics'],
    pattern: 'conditioning', primary: ['cardio', 'abs'], difficulty: 2, minAge: 8, mode: 'time', impact: 'low',
    stresses: ['wrist', 'shoulder'],
    cues: ['Tư thế plank cao, vai trên cổ tay', 'Kéo gối về ngực luân phiên', 'Hông không nhô lên'],
  }),
  ex({
    id: 'burpee', name: { vi: 'Burpee', en: 'Burpee' }, disciplines: ['hiit', 'calisthenics'], pattern: 'conditioning',
    primary: ['cardio'], secondary: ['chest', 'quads'], difficulty: 3, minAge: 10, mode: 'time', impact: 'high',
    stresses: ['wrist', 'shoulder', 'knee', 'lower_back'], media: [M.burpees],
    cues: ['Ngồi xuống, đặt tay, bật chân ra sau', 'Thu chân về, đứng dậy và bật nhẹ'],
    mistakes: ['Võng lưng khi bật chân ra', 'Tiếp đất bằng gót'], easier: 'mountain_climber',
  }),
  ex({
    id: 'jump_rope', name: { vi: 'Nhảy dây', en: 'Jump rope' }, disciplines: ['hiit', 'kids'], pattern: 'conditioning',
    primary: ['cardio', 'calves'], requires: ['jump_rope'], difficulty: 2, minAge: 6, mode: 'time', impact: 'high',
    stresses: ['ankle', 'knee'], media: [M.jumpRope],
    cues: ['Nhảy thấp, chỉ vừa qua dây', 'Quay dây bằng cổ tay, khuỷu tay sát sườn'],
  }),
  ex({
    id: 'shadow_boxing', media: [M.jab], name: { vi: 'Đấm bốc bóng', en: 'Shadow boxing' }, disciplines: ['hiit'], pattern: 'conditioning',
    primary: ['cardio'], secondary: ['front_delts', 'obliques'], difficulty: 1, minAge: 8, mode: 'time', impact: 'low',
    cues: ['Thủ tay bảo vệ mặt', 'Xoay hông theo cú đấm', 'Không duỗi khóa khuỷu tay'],
  }),
  ex({
    id: 'squat_jump', media: [M.powerJump], name: { vi: 'Squat bật nhảy', en: 'Squat jump' }, disciplines: ['hiit', 'calisthenics'],
    pattern: 'conditioning', primary: ['quads', 'glutes', 'cardio'], difficulty: 3, minAge: 12, mode: 'time',
    impact: 'high', stresses: ['knee', 'ankle'],
    cues: ['Ngồi vừa phải rồi bật lên', 'Tiếp đất êm, gối theo hướng mũi chân'], easier: 'bodyweight_squat',
  }),

  // ---------- Horizontal push ----------
  ex({
    id: 'wall_pushup', name: { vi: 'Hít đất vào tường', en: 'Wall push-up' }, disciplines: ['strength', 'calisthenics', 'kids'],
    pattern: 'h_push', primary: ['chest'], secondary: ['triceps', 'front_delts'], difficulty: 1, minAge: 5,
    stresses: ['wrist'], media: [{ ...M.pushups, approximate: true }],
    cues: ['Tay rộng hơn vai, đặt ngang ngực trên tường', 'Thân thẳng từ đầu đến gót', 'Hạ ngực sát tường rồi đẩy ra'],
    harder: 'incline_pushup',
  }),
  ex({
    id: 'incline_pushup', name: { vi: 'Hít đất tay cao', en: 'Incline push-up' },
    disciplines: ['strength', 'calisthenics', 'kids'], pattern: 'h_push', primary: ['chest'],
    secondary: ['triceps', 'front_delts'], requires: ['bench'], difficulty: 1, minAge: 7, stresses: ['wrist', 'shoulder'],
    media: [{ ...M.pushups, approximate: true }],
    cues: ['Đặt tay lên ghế chắc chắn hoặc mép bàn', 'Siết bụng, mông, thân thành một đường thẳng', 'Khuỷu tay chếch 45 độ so với thân'],
    easier: 'wall_pushup', harder: 'pushup',
  }),
  ex({
    id: 'knee_pushup', name: { vi: 'Hít đất chống gối', en: 'Knee push-up' }, disciplines: ['strength', 'calisthenics'],
    pattern: 'h_push', primary: ['chest'], secondary: ['triceps', 'front_delts'], difficulty: 1, minAge: 8,
    stresses: ['wrist', 'shoulder'], media: [{ ...M.pushups, approximate: true }],
    cues: ['Gối chống trên thảm, thân thẳng từ gối đến vai', 'Hạ ngực gần sàn'], easier: 'wall_pushup', harder: 'pushup',
  }),
  ex({
    id: 'pushup', name: { vi: 'Hít đất', en: 'Push-up' }, disciplines: ['strength', 'calisthenics', 'hiit'], pattern: 'h_push',
    primary: ['chest'], secondary: ['triceps', 'front_delts', 'abs'], difficulty: 2, minAge: 10,
    stresses: ['wrist', 'shoulder'], media: [M.pushups, M.pushupPhoto],
    cues: ['Tay rộng hơn vai một chút', 'Siết bụng và mông, thân thẳng', 'Hạ ngực cách sàn một nắm tay, khuỷu tay 45 độ'],
    mistakes: ['Võng hông hoặc đội hông', 'Khuỷu tay banh 90 độ ra ngang'], easier: 'knee_pushup', harder: 'decline_pushup',
  }),
  ex({
    id: 'decline_pushup', name: { vi: 'Hít đất chân cao', en: 'Decline push-up' }, disciplines: ['strength', 'calisthenics'],
    pattern: 'h_push', primary: ['chest', 'front_delts'], secondary: ['triceps'], requires: ['bench'], difficulty: 3,
    stresses: ['wrist', 'shoulder'], media: [{ ...M.pushups, approximate: true }],
    cues: ['Đặt chân lên ghế, tay dưới sàn', 'Tập trung vào ngực trên', 'Giữ thân thẳng, không võng lưng'],
    easier: 'pushup', harder: 'archer_pushup',
  }),
  ex({
    id: 'archer_pushup', name: { vi: 'Hít đất cung thủ', en: 'Archer push-up' }, disciplines: ['calisthenics'], pattern: 'h_push',
    primary: ['chest'], secondary: ['triceps', 'front_delts'], unilateral: true, difficulty: 4, minAge: 14,
    stresses: ['wrist', 'shoulder', 'elbow'],
    cues: ['Tay đặt rất rộng', 'Hạ người về một bên, tay kia duỗi thẳng', 'Đổi bên mỗi rep'], easier: 'decline_pushup',
  }),
  ex({
    id: 'db_floor_press', name: { vi: 'Đẩy tạ nằm sàn 1 tay', en: 'Single-arm dumbbell floor press' },
    disciplines: ['strength'], pattern: 'h_push', primary: ['chest'], secondary: ['triceps', 'front_delts'],
    requires: ['dumbbell'], unilateral: true, difficulty: 2, supine: true, stresses: ['shoulder', 'elbow'],
    media: [{ ...M.dbBench, approximate: true }],
    cues: ['Nằm ngửa, gối co, tạ trên ngực', 'Đẩy thẳng lên, hạ chậm đến khi khuỷu chạm sàn', 'Tay kia đặt ngang để giữ thân không xoay'],
  }),
  ex({
    id: 'db_bench_press', name: { vi: 'Đẩy tạ ghế', en: 'Dumbbell bench press' }, disciplines: ['strength'], pattern: 'h_push',
    primary: ['chest'], secondary: ['triceps', 'front_delts'], requires: ['dumbbell_pair', 'bench'], difficulty: 2,
    supine: true, stresses: ['shoulder', 'elbow'], media: [M.dbBench],
    cues: ['Ép bả vai xuống ghế', 'Hạ tạ ngang giữa ngực', 'Đẩy lên, hai tạ gần nhau'],
  }),
  ex({
    id: 'db_incline_press', name: { vi: 'Đẩy tạ ghế dốc', en: 'Incline dumbbell press' }, disciplines: ['strength'],
    pattern: 'h_push', primary: ['chest', 'front_delts'], secondary: ['triceps'], requires: ['dumbbell_pair', 'bench'],
    difficulty: 3, stresses: ['shoulder'], media: [M.inclineDb],
    cues: ['Ghế dốc khoảng 30 độ', 'Hạ tạ ngang ngực trên', 'Không nảy tạ'],
  }),
  ex({
    id: 'db_fly', name: { vi: 'Ép ngực tạ đơn', en: 'Dumbbell fly' }, disciplines: ['strength'], pattern: 'h_push',
    primary: ['chest'], requires: ['dumbbell_pair', 'bench'], difficulty: 3, supine: true, stresses: ['shoulder'],
    media: [M.dbFly],
    cues: ['Khuỷu hơi cong và cố định', 'Mở tay rộng đến khi thấy căng ngực vừa phải', 'Khép lại như ôm thùng'],
  }),

  // ---------- Vertical push ----------
  ex({
    id: 'pike_pushup', name: { vi: 'Hít đất chữ V ngược (pike)', en: 'Pike push-up' },
    disciplines: ['calisthenics', 'strength'], pattern: 'v_push', primary: ['front_delts', 'side_delts'],
    secondary: ['triceps'], difficulty: 3, minAge: 12, stresses: ['wrist', 'shoulder', 'neck'],
    cues: ['Hông cao thành chữ V ngược', 'Hạ đầu xuống trước tay, tạo hình tam giác', 'Đẩy lên bằng vai'],
    mistakes: ['Đập đầu xuống sàn', 'Khuỷu tay banh rộng'], easier: 'incline_pushup', harder: 'elevated_pike_pushup',
  }),
  ex({
    id: 'elevated_pike_pushup', name: { vi: 'Pike chân cao', en: 'Elevated pike push-up' }, disciplines: ['calisthenics'],
    pattern: 'v_push', primary: ['front_delts', 'side_delts'], secondary: ['triceps'], requires: ['bench'], difficulty: 4,
    minAge: 14, stresses: ['wrist', 'shoulder', 'neck'],
    cues: ['Chân trên ghế, hông gần thẳng trên vai', 'Hạ đầu chậm'], easier: 'pike_pushup',
  }),
  ex({
    id: 'db_single_press', name: { vi: 'Đẩy vai 1 tay đứng', en: 'Single-arm standing dumbbell press' },
    disciplines: ['strength'], pattern: 'v_push', primary: ['front_delts', 'side_delts'], secondary: ['triceps', 'obliques'],
    requires: ['dumbbell'], unilateral: true, difficulty: 2, stresses: ['shoulder', 'elbow', 'lower_back'],
    media: [M.shoulderPress],
    cues: ['Đứng vững, siết bụng và mông', 'Tạ ngang tai, cẳng tay thẳng đứng', 'Đẩy lên hơi ra trước đầu, không ngả lưng'],
    mistakes: ['Ngửa lưng để đẩy', 'Nhún vai lên tai'],
  }),
  ex({
    id: 'band_overhead_press', media: [M.bandPress], name: { vi: 'Đẩy vai dây kháng lực', en: 'Band overhead press' }, disciplines: ['strength'],
    pattern: 'v_push', primary: ['front_delts', 'side_delts'], secondary: ['triceps'], requires: ['band'], difficulty: 1,
    minAge: 10, stresses: ['shoulder'], cues: ['Đạp dây dưới chân', 'Đẩy thẳng lên trên đầu', 'Hạ chậm, có kiểm soát'],
  }),

  // ---------- Horizontal pull ----------
  ex({
    id: 'db_row_single', name: { vi: 'Kéo tạ 1 tay (one-arm row)', en: 'Single-arm dumbbell row' },
    disciplines: ['strength'], pattern: 'h_pull', primary: ['lats', 'upper_back'], secondary: ['biceps', 'rear_delts'],
    requires: ['dumbbell'], unilateral: true, difficulty: 1, stresses: ['lower_back'], media: [M.dbRowSingle],
    cues: ['Tay kia chống lên ghế hoặc đùi, lưng phẳng', 'Kéo khuỷu tay về phía hông, không kéo lên vai', 'Hạ tạ duỗi thẳng để giãn xô'],
    mistakes: ['Giật tạ bằng cách xoay thân', 'Võng hoặc gù lưng'],
  }),
  ex({
    id: 'db_row_pair', name: { vi: 'Kéo tạ hai tay cúi người', en: 'Bent-over dumbbell row' }, disciplines: ['strength'],
    pattern: 'h_pull', primary: ['lats', 'upper_back'], secondary: ['biceps', 'rear_delts'], requires: ['dumbbell_pair'],
    difficulty: 2, stresses: ['lower_back'], media: [M.dbRowPair],
    cues: ['Gập hông, lưng phẳng', 'Kéo hai khuỷu về sau', 'Siết bả vai ở đỉnh'],
  }),
  ex({
    id: 'band_row', media: [M.bandRow], name: { vi: 'Kéo dây kháng lực ngang', en: 'Band row' }, disciplines: ['strength', 'kids'],
    pattern: 'h_pull', primary: ['upper_back', 'lats'], secondary: ['biceps'], requires: ['band'], difficulty: 1, minAge: 8,
    cues: ['Móc dây ngang ngực hoặc vòng qua bàn chân', 'Kéo khuỷu về sau, ép bả vai'],
  }),
  ex({
    id: 'prone_ytw', prone: true, media: [M.proneExt], name: { vi: 'Nằm sấp Y-T-W', en: 'Prone Y-T-W raise' }, disciplines: ['strength', 'mobility', 'kids'],
    pattern: 'rear_delt', primary: ['rear_delts', 'upper_back'], difficulty: 1, minAge: 7,
    cues: ['Nằm sấp, trán chạm khăn', 'Nâng tay thành chữ Y, rồi T, rồi W', 'Ép bả vai, không nhún vai'],
  }),

  // ---------- Vertical pull (lats: the width of the V) ----------
  ex({
    id: 'prone_lat_pull', prone: true, media: [M.proneExt], name: { vi: 'Kéo xô nằm sấp', en: 'Prone lat pull (floor)' },
    disciplines: ['calisthenics', 'strength'], pattern: 'v_pull', primary: ['lats', 'upper_back'], difficulty: 1, minAge: 8,
    cues: ['Nằm sấp, duỗi tay qua đầu', 'Nhấc tay khỏi sàn, kéo khuỷu xuống sườn như kéo xà', 'Giữ 1-2 giây ở cuối'],
  }),
  ex({
    id: 'db_pullover', name: { vi: 'Pullover tạ đơn', en: 'Dumbbell pullover' }, disciplines: ['strength'], pattern: 'v_pull',
    primary: ['lats'], secondary: ['chest', 'triceps'], requires: ['dumbbell'], difficulty: 2, supine: true,
    stresses: ['shoulder'], media: [M.pullover],
    cues: ['Nằm ngửa trên sàn hoặc ghế, hai tay giữ một đầu tạ', 'Hạ tạ qua đầu, khuỷu hơi cong và cố định', 'Kéo tạ về trên ngực bằng xô'],
    mistakes: ['Gập duỗi khuỷu tay liên tục (thành bài tay sau)', 'Hạ quá sâu khi vai đau'],
  }),
  ex({
    id: 'band_lat_pulldown', name: { vi: 'Kéo xô dây kháng lực', en: 'Band lat pulldown' }, disciplines: ['strength'],
    pattern: 'v_pull', primary: ['lats'], secondary: ['biceps'], requires: ['band'], difficulty: 1, minAge: 10,
    cues: ['Móc dây cao trên cửa', 'Kéo khuỷu xuống sườn', 'Ngực hướng lên, không ngả người quá nhiều'],
  }),
  ex({
    id: 'dead_hang', name: { vi: 'Treo xà', en: 'Dead hang' }, disciplines: ['calisthenics', 'kids'], pattern: 'v_pull',
    primary: ['forearms', 'lats'], requires: ['pullup_bar'], difficulty: 1, minAge: 6, mode: 'time', stresses: ['shoulder'],
    cues: ['Nắm xà rộng hơn vai', 'Vai kéo nhẹ xuống, không buông lỏng hoàn toàn'], harder: 'negative_pullup',
  }),
  ex({
    id: 'negative_pullup', name: { vi: 'Hạ chậm hít xà (negative)', en: 'Negative pull-up' }, disciplines: ['calisthenics'],
    pattern: 'v_pull', primary: ['lats'], secondary: ['biceps', 'upper_back'], requires: ['pullup_bar'], difficulty: 3,
    minAge: 12, stresses: ['shoulder', 'elbow'], media: [{ ...M.pullups, approximate: true }],
    cues: ['Bật lên hoặc đứng ghế để cằm ở trên xà', 'Hạ xuống chậm 3-5 giây', 'Kiểm soát đến khi tay duỗi thẳng'],
    easier: 'dead_hang', harder: 'pullup',
  }),
  ex({
    id: 'chinup', name: { vi: 'Hít xà tay ngửa (chin-up)', en: 'Chin-up' }, disciplines: ['calisthenics', 'strength'],
    pattern: 'v_pull', primary: ['lats', 'biceps'], secondary: ['upper_back'], requires: ['pullup_bar'], difficulty: 3,
    minAge: 12, stresses: ['shoulder', 'elbow'], media: [{ ...M.pullups, approximate: true }],
    cues: ['Tay ngửa, rộng bằng vai', 'Kéo ngực lên xà', 'Hạ hết tầm'], easier: 'negative_pullup', harder: 'pullup',
  }),
  ex({
    id: 'pullup', name: { vi: 'Hít xà (pull-up)', en: 'Pull-up' }, disciplines: ['calisthenics', 'strength'], pattern: 'v_pull',
    primary: ['lats'], secondary: ['biceps', 'upper_back', 'rear_delts'], requires: ['pullup_bar'], difficulty: 4,
    minAge: 12, stresses: ['shoulder', 'elbow'], media: [M.pullups, M.pullupGif],
    cues: ['Tay sấp, rộng hơn vai một chút', 'Kéo bả vai xuống rồi kéo khuỷu về sườn', 'Cằm vượt xà, hạ hết tầm có kiểm soát'],
    mistakes: ['Đong đưa lấy đà', 'Chỉ kéo nửa tầm'], easier: 'negative_pullup',
  }),

  // ---------- Side delts (the top of the V) ----------
  ex({
    id: 'db_lateral_raise', name: { vi: 'Dang tạ ngang 1 tay', en: 'Single-arm lateral raise' }, disciplines: ['strength'],
    pattern: 'lateral_raise', primary: ['side_delts'], requires: ['dumbbell'], unilateral: true, difficulty: 1,
    stresses: ['shoulder'], media: [M.lateralRaise],
    cues: ['Tay kia vịn vào tường hoặc ghế', 'Dang tay sang ngang đến ngang vai, khuỷu hơi cong', 'Hạ chậm 2-3 giây'],
    mistakes: ['Nhún vai lên tai', 'Vung tạ bằng thân'], harder: 'db_lean_lateral_raise',
  }),
  ex({
    id: 'db_lean_lateral_raise', name: { vi: 'Dang ngang nghiêng người', en: 'Lean-away lateral raise' },
    disciplines: ['strength'], pattern: 'lateral_raise', primary: ['side_delts'], requires: ['dumbbell'], unilateral: true,
    difficulty: 2, stresses: ['shoulder'], media: [M.lateralRaise],
    cues: ['Nắm khung cửa, nghiêng người ra 15-20 độ', 'Dang tạ từ sát đùi lên ngang vai', 'Giữ cơ căng suốt hành trình'],
    easier: 'db_lateral_raise',
  }),
  ex({
    id: 'band_lateral_raise', media: [M.bandLateral], name: { vi: 'Dang ngang dây kháng lực', en: 'Band lateral raise' }, disciplines: ['strength'],
    pattern: 'lateral_raise', primary: ['side_delts'], requires: ['band'], difficulty: 1, minAge: 10, stresses: ['shoulder'],
    cues: ['Đạp dây dưới chân', 'Dang tay sang ngang vai', 'Hạ chậm'],
  }),

  // ---------- Rear delts / upper back ----------
  ex({
    id: 'db_rear_delt_raise', name: { vi: 'Dang tạ cúi người 1 tay', en: 'Single-arm rear delt raise' },
    disciplines: ['strength'], pattern: 'rear_delt', primary: ['rear_delts'], secondary: ['upper_back'],
    requires: ['dumbbell'], unilateral: true, difficulty: 1, stresses: ['lower_back'], media: [M.rearDelt],
    cues: ['Cúi người gần song song sàn, tay kia chống ghế', 'Dang tay ra ngang, ngón cái hướng xuống', 'Không ép bả vai quá mạnh'],
  }),
  ex({
    id: 'band_pull_apart', media: [M.bandFly], name: { vi: 'Kéo giãn dây kháng lực', en: 'Band pull-apart' }, disciplines: ['strength', 'mobility'],
    pattern: 'rear_delt', primary: ['rear_delts', 'upper_back'], requires: ['band'], difficulty: 1, minAge: 8,
    cues: ['Cầm dây rộng bằng vai, ngang ngực', 'Kéo giãn dây ra đến ngực', 'Hạ vai xuống'],
  }),

  // ---------- Arms ----------
  ex({
    id: 'db_curl', name: { vi: 'Cuốn tạ tay trước', en: 'Dumbbell curl' }, disciplines: ['strength'], pattern: 'arm_flexion',
    primary: ['biceps'], secondary: ['forearms'], requires: ['dumbbell'], unilateral: true, difficulty: 1, stresses: ['elbow'],
    media: [M.altCurl], cues: ['Khuỷu tay sát sườn', 'Xoay ngửa cổ tay khi cuốn lên', 'Hạ hết tầm, không vung'],
  }),
  ex({
    id: 'db_hammer_curl', name: { vi: 'Cuốn búa', en: 'Hammer curl' }, disciplines: ['strength'], pattern: 'arm_flexion',
    primary: ['biceps', 'forearms'], requires: ['dumbbell'], unilateral: true, difficulty: 1, stresses: ['elbow'],
    media: [M.hammerCurl], cues: ['Lòng bàn tay hướng vào thân', 'Khuỷu cố định', 'Hạ chậm'],
  }),
  ex({
    id: 'band_curl', media: [M.curlCdc], name: { vi: 'Cuốn tay dây kháng lực', en: 'Band curl' }, disciplines: ['strength'], pattern: 'arm_flexion',
    primary: ['biceps'], requires: ['band'], difficulty: 1, minAge: 10, cues: ['Đạp dây dưới chân', 'Khuỷu sát sườn'],
  }),
  ex({
    id: 'db_overhead_triceps', name: { vi: 'Duỗi tay sau qua đầu', en: 'Overhead dumbbell triceps extension' },
    disciplines: ['strength'], pattern: 'arm_extension', primary: ['triceps'], requires: ['dumbbell'], difficulty: 2,
    stresses: ['elbow', 'shoulder'], media: [M.ohTriceps],
    cues: ['Hai tay giữ một đầu tạ sau đầu', 'Khuỷu tay chỉ lên trần, không banh rộng', 'Duỗi thẳng tay, hạ chậm'],
  }),
  ex({
    id: 'db_kickback', name: { vi: 'Đá tay sau', en: 'Dumbbell kickback' }, disciplines: ['strength'], pattern: 'arm_extension',
    primary: ['triceps'], requires: ['dumbbell'], unilateral: true, difficulty: 1, stresses: ['elbow'], media: [M.kickback],
    cues: ['Cúi người, cánh tay trên song song sàn', 'Duỗi thẳng cẳng tay ra sau', 'Giữ 1 giây ở cuối'],
  }),
  ex({
    id: 'diamond_pushup', name: { vi: 'Hít đất kim cương', en: 'Diamond push-up' }, disciplines: ['calisthenics'],
    pattern: 'arm_extension', primary: ['triceps'], secondary: ['chest'], difficulty: 3, minAge: 12,
    stresses: ['wrist', 'elbow'], media: [{ ...M.pushups, approximate: true }],
    cues: ['Hai tay tạo hình kim cương dưới ngực', 'Khuỷu tay sát thân'], easier: 'knee_pushup',
  }),
  ex({
    id: 'bench_dips', media: [M.benchDip], name: { vi: 'Chống đẩy ghế', en: 'Bench dip' }, disciplines: ['calisthenics'], pattern: 'arm_extension',
    primary: ['triceps'], secondary: ['chest', 'front_delts'], requires: ['bench'], difficulty: 2, minAge: 12,
    stresses: ['shoulder', 'wrist', 'elbow'],
    cues: ['Tay sau lưng chống lên ghế chắc', 'Hạ đến khi cánh tay song song sàn, không sâu hơn', 'Vai không đổ về trước'],
    mistakes: ['Hạ quá sâu gây đau vai trước'],
  }),
  ex({
    id: 'dips', name: { vi: 'Xà kép (dips)', en: 'Parallel bar dip' }, disciplines: ['calisthenics'], pattern: 'h_push',
    primary: ['chest', 'triceps'], secondary: ['front_delts'], requires: ['dip_bars'], difficulty: 4, minAge: 14,
    stresses: ['shoulder', 'elbow'], media: [M.dips],
    cues: ['Nghiêng người nhẹ về trước', 'Hạ đến khi vai ngang khuỷu', 'Đẩy lên thẳng tay'], easier: 'bench_dips',
  }),

  // ---------- Legs ----------
  ex({
    id: 'sit_to_stand', media: [M.chairSquat], name: { vi: 'Ngồi xuống đứng lên ghế', en: 'Sit to stand' }, disciplines: ['strength', 'mobility'],
    pattern: 'squat', primary: ['quads', 'glutes'], requires: ['bench'], difficulty: 1, minAge: 5, stresses: ['knee'],
    cues: ['Ngồi mép ghế, bàn chân rộng bằng hông', 'Nghiêng người về trước rồi đứng lên không dùng tay', 'Ngồi xuống chậm'],
    harder: 'bodyweight_squat',
  }),
  ex({
    id: 'bodyweight_squat', name: { vi: 'Squat không tạ', en: 'Bodyweight squat' },
    disciplines: ['strength', 'calisthenics', 'kids'], pattern: 'squat', primary: ['quads', 'glutes'], difficulty: 1,
    minAge: 5, stresses: ['knee'], media: [M.squats],
    cues: ['Chân rộng bằng vai, mũi chân hơi xoay ra', 'Đẩy hông ra sau như ngồi ghế', 'Gối đi theo hướng mũi chân, gót chạm sàn'],
    mistakes: ['Gối chụm vào trong', 'Nhón gót'], easier: 'sit_to_stand', harder: 'goblet_squat',
  }),
  ex({
    id: 'goblet_squat', name: { vi: 'Squat ôm tạ (goblet)', en: 'Goblet squat' }, disciplines: ['strength'], pattern: 'squat',
    primary: ['quads', 'glutes'], secondary: ['abs'], requires: ['dumbbell'], difficulty: 2, stresses: ['knee'],
    media: [{ ...M.squats, approximate: true }],
    cues: ['Ôm một đầu tạ sát ngực', 'Ngực thẳng, hạ sâu nhất có thể mà lưng vẫn thẳng', 'Đạp sàn để đứng lên'],
  }),
  ex({
    id: 'wall_sit', name: { vi: 'Ngồi dựa tường', en: 'Wall sit' }, disciplines: ['strength', 'kids'], pattern: 'squat',
    primary: ['quads'], difficulty: 1, minAge: 8, mode: 'time', stresses: ['knee'],
    cues: ['Lưng dựa tường, đùi gần song song sàn', 'Gối thẳng trên cổ chân'],
  }),
  ex({
    id: 'split_squat', name: { vi: 'Squat tách chân', en: 'Split squat' }, disciplines: ['strength', 'calisthenics'],
    pattern: 'lunge', primary: ['quads', 'glutes'], unilateral: true, difficulty: 1, minAge: 10, stresses: ['knee'],
    media: [{ ...M.lunge, approximate: true }],
    cues: ['Đứng tách chân trước sau', 'Hạ gối sau gần chạm sàn', 'Thân thẳng, lực ở chân trước'], harder: 'reverse_lunge',
  }),
  ex({
    id: 'reverse_lunge', name: { vi: 'Lunge lùi', en: 'Reverse lunge' }, disciplines: ['strength', 'calisthenics'],
    pattern: 'lunge', primary: ['quads', 'glutes'], unilateral: true, difficulty: 2, minAge: 10, stresses: ['knee'],
    media: [{ ...M.lunge, approximate: true }],
    cues: ['Bước lùi một bước dài', 'Hạ gối sau gần sàn', 'Đạp bằng gót chân trước để về'], easier: 'split_squat',
  }),
  ex({
    id: 'db_lunge', name: { vi: 'Lunge cầm tạ', en: 'Dumbbell lunge' }, disciplines: ['strength'], pattern: 'lunge',
    primary: ['quads', 'glutes'], requires: ['dumbbell'], unilateral: true, difficulty: 2, stresses: ['knee'],
    media: [M.lunge], cues: ['Cầm tạ bên chân sau hoặc ôm trước ngực', 'Hạ gối sau gần sàn', 'Thân thẳng'],
  }),
  ex({
    id: 'bulgarian_split_squat', name: { vi: 'Squat Bulgaria', en: 'Bulgarian split squat' },
    disciplines: ['strength', 'calisthenics'], pattern: 'lunge', primary: ['quads', 'glutes'], requires: ['bench'],
    unilateral: true, difficulty: 3, stresses: ['knee', 'hip'], media: [M.bulgarian],
    cues: ['Mu bàn chân sau đặt lên ghế', 'Hạ thẳng xuống, gối trước theo hướng mũi chân', 'Có thể ôm tạ để tăng độ khó'],
    easier: 'split_squat',
  }),
  ex({
    id: 'glute_bridge', media: [M.bridge], name: { vi: 'Cầu mông', en: 'Glute bridge' }, disciplines: ['strength', 'kids', 'yoga'], pattern: 'hinge',
    primary: ['glutes'], secondary: ['hamstrings'], difficulty: 1, minAge: 5, supine: true,
    cues: ['Nằm ngửa, gối co, gót gần mông', 'Đẩy hông lên đến khi vai - hông - gối thẳng hàng', 'Siết mông 1 giây'],
    harder: 'single_leg_bridge',
  }),
  ex({
    id: 'single_leg_bridge', media: [M.bridgeApprox], name: { vi: 'Cầu mông 1 chân', en: 'Single-leg glute bridge' }, disciplines: ['strength'],
    pattern: 'hinge', primary: ['glutes', 'hamstrings'], unilateral: true, difficulty: 2, minAge: 10, supine: true,
    cues: ['Một chân duỗi thẳng', 'Đẩy hông lên bằng gót chân còn lại', 'Hông không lệch'], easier: 'glute_bridge',
  }),
  ex({
    id: 'hip_hinge', media: [M.goodMorning], name: { vi: 'Gập hông (good morning)', en: 'Bodyweight hip hinge' },
    disciplines: ['strength', 'mobility'], pattern: 'hinge', primary: ['hamstrings', 'glutes'], difficulty: 1, minAge: 8,
    stresses: ['lower_back'],
    cues: ['Tay đặt trên hông', 'Đẩy hông ra sau, lưng thẳng', 'Đứng lên bằng cách đẩy hông ra trước'],
  }),
  ex({
    id: 'db_rdl', media: [M.rdl], name: { vi: 'Romanian deadlift tạ đơn', en: 'Dumbbell Romanian deadlift' }, disciplines: ['strength'],
    pattern: 'hinge', primary: ['hamstrings', 'glutes'], secondary: ['lower_back'], requires: ['dumbbell'], difficulty: 2,
    stresses: ['lower_back'],
    cues: ['Hai tay giữ tạ trước đùi', 'Đẩy hông ra sau, tạ trượt sát chân', 'Dừng khi thấy căng sau đùi, lưng luôn thẳng'],
    mistakes: ['Gù lưng dưới', 'Gập gối thành squat'],
  }),
  ex({
    id: 'single_leg_rdl', media: [M.singleLegRdl], name: { vi: 'RDL 1 chân', en: 'Single-leg Romanian deadlift' }, disciplines: ['strength'],
    pattern: 'hinge', primary: ['hamstrings', 'glutes'], secondary: ['abs'], unilateral: true, difficulty: 3, minAge: 12,
    stresses: ['lower_back', 'ankle'],
    cues: ['Đứng một chân, gối hơi chùng', 'Nghiêng thân về trước, chân kia duỗi ra sau', 'Hông vuông góc với sàn'],
  }),
  ex({
    id: 'kb_swing', media: [M.kbSwing], name: { vi: 'Vung tạ ấm', en: 'Kettlebell swing' }, disciplines: ['strength', 'hiit'], pattern: 'hinge',
    primary: ['glutes', 'hamstrings'], secondary: ['cardio'], requires: ['kettlebell'], difficulty: 3, stresses: ['lower_back'],
    cues: ['Lực đến từ hông, không phải từ tay', 'Tạ lên ngang ngực', 'Lưng thẳng suốt động tác'],
  }),
  ex({
    id: 'calf_raise', name: { vi: 'Nhón gót', en: 'Calf raise' }, disciplines: ['strength', 'kids'], pattern: 'calf',
    primary: ['calves'], difficulty: 1, minAge: 5, stresses: ['ankle'], media: [M.calfRaise],
    cues: ['Đứng mép bậc thang nếu có', 'Lên cao hết mức, giữ 1 giây', 'Hạ chậm xuống thấp'], harder: 'single_leg_calf_raise',
  }),
  ex({
    id: 'single_leg_calf_raise', name: { vi: 'Nhón gót 1 chân', en: 'Single-leg calf raise' }, disciplines: ['strength'],
    pattern: 'calf', primary: ['calves'], unilateral: true, difficulty: 2, minAge: 10, stresses: ['ankle'], media: [M.calfRaise],
    cues: ['Vịn tường giữ thăng bằng', 'Lên xuống hết tầm'], easier: 'calf_raise',
  }),

  // ---------- Core ----------
  ex({
    id: 'plank', media: [M.plank], name: { vi: 'Plank', en: 'Plank' }, disciplines: ['strength', 'calisthenics', 'kids', 'yoga'],
    pattern: 'core_anti_ext', primary: ['abs'], secondary: ['front_delts'], difficulty: 1, minAge: 6, mode: 'time',
    stresses: ['shoulder'], cues: ['Khuỷu dưới vai', 'Siết bụng và mông, thân thẳng', 'Thở đều, không nín thở'],
    mistakes: ['Võng lưng', 'Đẩy hông quá cao'], harder: 'hollow_hold',
  }),
  ex({
    id: 'dead_bug', name: { vi: 'Bọ chết (dead bug)', en: 'Dead bug' }, disciplines: ['strength', 'mobility', 'kids'],
    pattern: 'core_anti_ext', primary: ['abs'], difficulty: 1, minAge: 6, supine: true,
    cues: ['Nằm ngửa, lưng dưới ép sát sàn', 'Duỗi tay và chân đối diện thật chậm', 'Lưng không nhô lên'],
  }),
  ex({
    id: 'bird_dog', media: [M.birdDog], name: { vi: 'Chim - chó (bird dog)', en: 'Bird dog' }, disciplines: ['strength', 'mobility', 'kids'],
    pattern: 'core_anti_ext', primary: ['abs', 'lower_back'], secondary: ['glutes'], difficulty: 1, minAge: 6,
    cues: ['Chống tay và gối', 'Duỗi thẳng tay và chân đối diện', 'Hông không xoay'],
  }),
  ex({
    id: 'hollow_hold', name: { vi: 'Giữ thân hollow', en: 'Hollow body hold' }, disciplines: ['calisthenics'],
    pattern: 'core_anti_ext', primary: ['abs'], difficulty: 3, minAge: 10, mode: 'time', supine: true,
    stresses: ['lower_back'], cues: ['Lưng dưới ép sàn', 'Nâng vai và chân khỏi sàn', 'Nếu lưng cong lên thì co gối'],
    easier: 'dead_bug',
  }),
  ex({
    id: 'side_plank', media: [M.sidePlank], name: { vi: 'Plank nghiêng', en: 'Side plank' }, disciplines: ['strength', 'calisthenics', 'yoga'],
    pattern: 'core_rotation', primary: ['obliques'], secondary: ['glutes'], unilateral: true, difficulty: 2, minAge: 8,
    mode: 'time', stresses: ['shoulder'], cues: ['Khuỷu dưới vai', 'Hông nâng cao, thân thẳng', 'Dễ hơn: chống gối'],
  }),
  ex({
    id: 'suitcase_carry', media: [M.suitcaseCarry], name: { vi: 'Xách tạ đi bộ 1 bên', en: 'Suitcase carry' }, disciplines: ['strength'],
    pattern: 'core_rotation', primary: ['obliques', 'forearms'], secondary: ['upper_back'], requires: ['dumbbell'],
    unilateral: true, difficulty: 1, mode: 'time',
    cues: ['Xách tạ một bên như xách vali', 'Thân thẳng, không nghiêng về bên tạ', 'Đi chậm, đổi tay sau mỗi hiệp'],
  }),
  ex({
    id: 'leg_raise', name: { vi: 'Nâng chân nằm', en: 'Lying leg raise' }, disciplines: ['calisthenics'], pattern: 'core_flexion',
    primary: ['abs'], difficulty: 2, minAge: 10, supine: true, stresses: ['lower_back'], media: [M.legRaises],
    cues: ['Tay dưới mông, lưng dưới ép sàn', 'Nâng chân lên 90 độ', 'Hạ chậm, dừng trước khi lưng cong lên'],
  }),
  ex({
    id: 'crunch', name: { vi: 'Gập bụng', en: 'Crunch' }, disciplines: ['strength', 'kids'], pattern: 'core_flexion',
    primary: ['abs'], difficulty: 1, minAge: 8, supine: true, stresses: ['neck'], media: [M.situps],
    cues: ['Tay để nhẹ sau tai, không kéo cổ', 'Cuộn vai lên khỏi sàn', 'Thở ra khi lên'],
  }),
  ex({
    id: 'hanging_knee_raise', media: [M.hangingCrunch], name: { vi: 'Treo xà nâng gối', en: 'Hanging knee raise' }, disciplines: ['calisthenics'],
    pattern: 'core_flexion', primary: ['abs'], secondary: ['forearms'], requires: ['pullup_bar'], difficulty: 3,
    minAge: 12, stresses: ['shoulder'], cues: ['Treo xà, vai ổn định', 'Cuộn hông, kéo gối lên ngực', 'Không đong đưa'],
    easier: 'leg_raise',
  }),
  ex({
    id: 'pallof_press', media: [M.pallofCable], name: { vi: 'Pallof press', en: 'Pallof press' }, disciplines: ['strength'], pattern: 'core_rotation',
    primary: ['obliques', 'abs'], requires: ['band'], unilateral: true, difficulty: 1, minAge: 10,
    cues: ['Móc dây ngang ngực, đứng nghiêng với điểm móc', 'Đẩy tay thẳng ra trước, không để thân xoay'],
  }),

  // ---------- Yoga ----------
  ex({
    id: 'mountain_pose', media: [M.mountain], name: { vi: 'Tư thế núi', en: 'Mountain pose' }, disciplines: ['yoga', 'kids'], pattern: 'yoga_pose',
    primary: ['mobility'], difficulty: 1, minAge: 5, mode: 'time',
    cues: ['Đứng thẳng, dồn đều trọng lượng', 'Vai thả lỏng, thở chậm'],
  }),
  ex({
    id: 'child_pose', media: [M.child], name: { vi: 'Tư thế em bé', en: "Child's pose" }, disciplines: ['yoga', 'mobility', 'kids'],
    pattern: 'yoga_pose', primary: ['mobility', 'lower_back'], difficulty: 1, minAge: 5, mode: 'time', stresses: ['knee'],
    cues: ['Ngồi trên gót, trán chạm sàn', 'Duỗi tay ra trước', 'Thở sâu vào lưng'],
  }),
  ex({
    id: 'downward_dog', media: [M.downDog], name: { vi: 'Chó úp mặt', en: 'Downward dog' }, disciplines: ['yoga', 'mobility'], pattern: 'yoga_pose',
    primary: ['mobility', 'hamstrings'], secondary: ['front_delts'], difficulty: 2, minAge: 7, mode: 'time',
    stresses: ['wrist', 'shoulder'], cues: ['Hông đẩy lên cao', 'Gối có thể hơi cong', 'Đẩy sàn ra xa bằng bàn tay'],
  }),
  ex({
    id: 'cobra', prone: true, media: [M.cobra], name: { vi: 'Rắn hổ mang', en: 'Cobra' }, disciplines: ['yoga', 'mobility'], pattern: 'yoga_pose',
    primary: ['mobility', 'lower_back'], difficulty: 1, minAge: 7, mode: 'time', stresses: ['lower_back'],
    cues: ['Nằm sấp, tay dưới vai', 'Nâng ngực lên nhẹ, khuỷu vẫn cong', 'Không ép lưng dưới'],
  }),
  ex({
    id: 'warrior_two', media: [M.warrior2], name: { vi: 'Chiến binh 2', en: 'Warrior II' }, disciplines: ['yoga'], pattern: 'yoga_pose',
    primary: ['quads', 'mobility'], difficulty: 2, minAge: 7, mode: 'time', stresses: ['knee', 'hip'],
    cues: ['Chân dang rộng, gối trước gập 90 độ', 'Tay duỗi ngang vai', 'Nhìn qua tay trước'],
  }),
  ex({
    id: 'chair_pose', media: [M.chairPose], name: { vi: 'Tư thế cái ghế', en: 'Chair pose' }, disciplines: ['yoga'], pattern: 'yoga_pose',
    primary: ['quads', 'glutes'], difficulty: 2, minAge: 7, mode: 'time', stresses: ['knee'],
    cues: ['Ngồi như trên một chiếc ghế tưởng tượng', 'Tay giơ cao', 'Trọng lượng dồn về gót'],
  }),
  ex({
    id: 'tree_pose', media: [M.tree], name: { vi: 'Tư thế cái cây', en: 'Tree pose' }, disciplines: ['yoga', 'kids'], pattern: 'balance',
    primary: ['mobility'], unilateral: true, difficulty: 1, minAge: 5, mode: 'time',
    cues: ['Đặt bàn chân lên bắp chân hoặc đùi trong, không đặt lên gối', 'Tay chắp trước ngực', 'Nhìn một điểm cố định'],
  }),
  ex({
    id: 'bridge_pose', media: [M.bridge], name: { vi: 'Tư thế cây cầu', en: 'Bridge pose' }, disciplines: ['yoga'], pattern: 'yoga_pose',
    primary: ['glutes', 'mobility'], difficulty: 1, minAge: 7, mode: 'time', supine: true,
    cues: ['Nằm ngửa, đẩy hông lên', 'Đan tay dưới lưng', 'Thở đều'],
  }),
  ex({
    id: 'seated_forward_fold', media: [M.forwardFold], name: { vi: 'Ngồi gập người', en: 'Seated forward fold' }, disciplines: ['yoga', 'mobility'],
    pattern: 'yoga_pose', primary: ['hamstrings', 'mobility'], difficulty: 1, minAge: 5, mode: 'time', stresses: ['lower_back'],
    cues: ['Ngồi duỗi chân, gối có thể hơi cong', 'Gập từ hông, không gù lưng', 'Không ép quá mức đau'],
  }),
  ex({
    id: 'supine_twist', media: [M.supineTwist], name: { vi: 'Xoay vặn nằm ngửa', en: 'Supine twist' }, disciplines: ['yoga', 'mobility'],
    pattern: 'yoga_pose', primary: ['mobility', 'obliques'], unilateral: true, difficulty: 1, minAge: 7, mode: 'time', supine: true,
    cues: ['Nằm ngửa, gối gập sang một bên', 'Vai giữ trên sàn', 'Đổi bên'],
  }),
  ex({
    id: 'low_lunge_stretch', media: [M.lowLunge], name: { vi: 'Giãn cơ hông trước', en: 'Low lunge hip flexor stretch' },
    disciplines: ['yoga', 'mobility'], pattern: 'yoga_pose', primary: ['mobility'], unilateral: true, difficulty: 1, minAge: 7, mode: 'time',
    stresses: ['knee'], cues: ['Gối sau đặt trên đệm', 'Đẩy hông nhẹ về trước', 'Siết mông bên chân sau'],
  }),
  ex({
    id: 'doorway_chest_stretch', media: [M.chestStretch], name: { vi: 'Giãn ngực ở khung cửa', en: 'Doorway chest stretch' }, disciplines: ['mobility'],
    pattern: 'mobility', primary: ['mobility', 'chest'], difficulty: 1, minAge: 8, mode: 'time', stresses: ['shoulder'],
    cues: ['Cẳng tay đặt lên khung cửa ngang vai', 'Bước nhẹ về trước đến khi căng ngực', 'Không được đau'],
  }),

  // ---------- Balance ----------
  ex({
    id: 'single_leg_stand', media: [M.singleLegStand], name: { vi: 'Đứng 1 chân', en: 'Single-leg stand' }, disciplines: ['mobility', 'kids'],
    pattern: 'balance', primary: ['mobility'], unilateral: true, difficulty: 1, minAge: 5, mode: 'time',
    cues: ['Đứng gần tường để vịn khi cần', 'Nâng một chân, giữ thân thẳng', 'Khó hơn: nhắm mắt'],
  }),
  ex({
    id: 'heel_to_toe_walk', media: [M.tandemWalk], name: { vi: 'Đi gót nối mũi', en: 'Heel-to-toe walk' }, disciplines: ['mobility', 'kids'],
    pattern: 'balance', primary: ['mobility'], difficulty: 1, minAge: 5, mode: 'time',
    cues: ['Đặt gót chân trước chạm mũi chân sau', 'Nhìn thẳng', 'Đi chậm'],
  }),

  // ---------- Kids play ----------
  ex({
    id: 'bear_crawl', name: { vi: 'Bò như gấu', en: 'Bear crawl' }, disciplines: ['kids', 'calisthenics', 'hiit'], pattern: 'play',
    primary: ['abs', 'front_delts', 'quads'], difficulty: 2, minAge: 5, mode: 'time', impact: 'low', stresses: ['wrist'],
    cues: ['Chống tay và bàn chân, gối nhấc khỏi sàn', 'Bò chậm, lưng phẳng như mặt bàn'],
  }),
  ex({
    id: 'crab_walk', name: { vi: 'Đi như cua', en: 'Crab walk' }, disciplines: ['kids'], pattern: 'play',
    primary: ['triceps', 'glutes'], difficulty: 2, minAge: 5, mode: 'time', impact: 'low', stresses: ['wrist', 'shoulder'],
    cues: ['Ngồi, tay chống sau, nâng hông', 'Đi ngang hoặc đi lùi'],
  }),
  ex({
    id: 'frog_jump', name: { vi: 'Nhảy ếch', en: 'Frog jump' }, disciplines: ['kids'], pattern: 'play',
    primary: ['quads', 'glutes', 'cardio'], difficulty: 2, minAge: 6, mode: 'time', impact: 'high', stresses: ['knee', 'ankle'],
    cues: ['Ngồi xổm, tay chạm sàn', 'Bật xa về trước, tiếp đất êm'],
  }),
  ex({
    id: 'freeze_dance', media: [M.kidsDancing], name: { vi: 'Nhảy múa đứng hình', en: 'Freeze dance' }, disciplines: ['kids'], pattern: 'play',
    primary: ['cardio'], difficulty: 1, minAge: 5, mode: 'time', impact: 'low',
    cues: ['Bật nhạc, nhảy tự do', 'Nhạc tắt thì đứng yên như tượng'],
  }),
  ex({
    id: 'touch_ankles', name: { vi: 'Chạm cổ chân', en: 'Ankle touches' }, disciplines: ['kids', 'hiit'], pattern: 'core_rotation',
    primary: ['obliques'], difficulty: 1, minAge: 6, mode: 'time', supine: true, media: [M.touchAnkles],
    cues: ['Nằm ngửa, gối co', 'Nghiêng sang hai bên chạm cổ chân'],
  }),
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: string): Exercise {
  const e = EXERCISE_BY_ID[id];
  if (!e) throw new Error(`Unknown exercise: ${id}`);
  return e;
}
