import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';

import type { Exercise, Media } from '@/domain/types';
import { localVideoUri, mediaQueue, useMediaStatus } from '@/state/offline-media';
import { FIGURES } from './figure/animations';
import { FigureView } from './figure/FigureView';
import { FIGURE_VIDEO_CREDIT, FIGURE_VIDEOS, NO_DRAWING, SECOND_VIEW } from './figure/videos3d';
import { Icon, Row, Text } from './kit';
import { C, R, S } from './theme';

function LocalVideo({ uri }: { uri: string | number }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={{ width: '100%', height: '100%' }} contentFit="contain" nativeControls={false} />;
}

/**
 * Plays a clip from the device. The first time, it downloads the clip in full (this clip first, ahead
 * of any background prefetch) and shows the progress; after that it plays offline.
 */
function Video({ media }: { media: Media }) {
  const { state, percent } = useMediaStatus(media.uri);
  useEffect(() => {
    mediaQueue.request([media.uri], { front: true });
  }, [media.uri]);
  const local = state === 'local' ? localVideoUri(media.uri) : undefined;
  if (local) return <LocalVideo uri={local} />;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.sm, padding: S.lg }}>
      {state === 'error' ? (
        <>
          <Text v="small" color={C.muted} style={{ textAlign: 'center' }}>
            Không tải được video. Kiểm tra mạng rồi thử lại.
          </Text>
          <Pressable onPress={() => mediaQueue.request([media.uri], { front: true })} hitSlop={8} accessibilityRole="button">
            <Text v="small" color={C.accent}>
              Thử lại
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={C.accent} />
          <Text v="small" color={C.muted}>
            {state === 'downloading' && percent > 0 ? `Đang tải video... ${percent}%` : 'Đang tải video...'}
          </Text>
        </>
      )}
    </View>
  );
}

/** Looping demo of an exercise, with its licence credit. */
export function ExerciseMedia({ exercise, height = 230 }: { exercise: Exercise; height?: number }) {
  const list = exercise.media ?? [];
  const [i, setI] = useState(0);
  const [view, setView] = useState(0);
  const [boxW, setBoxW] = useState(0);
  const m = list[i];

  const figure = FIGURES[exercise.id];
  const clips = FIGURE_VIDEOS[exercise.id] ?? [];
  if (!m && figure) {
    // the 3D clips first, the simple drawing last
    const views: { clip?: number; name: string }[] = clips.map((c, k) => ({ clip: c, name: k === 0 ? '3D' : `3D, ${SECOND_VIEW[exercise.id] ?? 'Nhìn ngang'}` }));
    if (!clips.length || !NO_DRAWING.has(exercise.id)) views.push({ name: 'Hình vẽ' });
    const cur = views[view % views.length];
    // a caption may open with the angle of the drawing ("Nhìn từ ..."); the 3D clips have their own angles
    const caption = cur.clip ? figure.caption?.replace(/^Nhìn từ [^.]+\.\s*/, '') : figure.caption;
    // the clips are 4:3: size the card to them so no bars show; same height as other media on a phone,
    // a little bigger on a tablet where the card is wide
    const clipH = Math.min((boxW * 3) / 4, Platform.OS === 'ios' && Platform.isPad ? height * 1.6 : height);
    return (
      <View style={{ gap: S.xs }} onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}>
        <View
          style={{
            height: cur.clip && boxW ? clipH : height,
            ...(cur.clip && boxW ? { width: (clipH * 4) / 3, alignSelf: 'center' } : null),
            borderRadius: R.lg,
            overflow: 'hidden',
            backgroundColor: C.surface2,
            padding: cur.clip ? 0 : S.md,
          }}
          accessible
          accessibilityLabel={`${cur.clip ? 'Hình 3D' : 'Hình minh họa'} động tác: ${caption ?? exercise.name.vi}`}>
          {cur.clip ? <LocalVideo key={cur.clip} uri={cur.clip} /> : <FigureView anim={figure} />}
          {views.length > 1 && (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Xem động tác ở góc khác"
              onPress={() => setView((view + 1) % views.length)}
              style={{ position: 'absolute', right: S.sm, top: S.sm, backgroundColor: '#000a', borderRadius: R.pill, paddingHorizontal: S.md, paddingVertical: 6 }}>
              <Text v="small">{`${cur.name} ${(view % views.length) + 1}/${views.length}`}</Text>
            </Pressable>
          )}
        </View>
        {caption && (
          <Text v="small" color={C.muted}>
            {caption}
          </Text>
        )}
        <Text v="small" color={C.faint}>
          {cur.clip ? FIGURE_VIDEO_CREDIT : 'Hình minh họa do HeroFit vẽ, chưa có video miễn phí đạt chuẩn cho bài này.'}
        </Text>
      </View>
    );
  }

  if (!m)
    return (
      <View style={{ height: height * 0.6, borderRadius: R.lg, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', gap: S.sm, padding: S.lg }}>
        <Icon name="library" size={40} color={C.faint} />
        <Text v="small" color={C.muted} style={{ textAlign: 'center' }}>
          Chưa có video miễn phí đạt chuẩn cho bài này. Làm theo các bước bên dưới.
        </Text>
      </View>
    );

  return (
    <View style={{ gap: S.xs }}>
      <View style={{ height, borderRadius: R.lg, overflow: 'hidden', backgroundColor: '#000' }}>
        {m.kind === 'video' ? (
          <Video key={m.uri} media={m} />
        ) : (
          <Image source={{ uri: m.uri }} style={{ width: '100%', height: '100%', backgroundColor: '#fff' }} contentFit="contain" autoplay cachePolicy="disk" />
        )}
        {list.length > 1 && (
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Xem ảnh hoặc video ở góc khác"
            onPress={() => setI((i + 1) % list.length)}
            style={{ position: 'absolute', right: S.sm, top: S.sm, backgroundColor: '#000a', borderRadius: R.pill, paddingHorizontal: S.md, paddingVertical: 6 }}>
            <Text v="small">{`Góc khác ${i + 1}/${list.length}`}</Text>
          </Pressable>
        )}
      </View>
      <Row>
        {m.approximate && (
          <Text v="small" color={C.warn}>
            Biến thể gần đúng.
          </Text>
        )}
        <Text v="small" color={C.faint} style={{ flex: 1 }} numberOfLines={1}>
          {`${m.credit.author}, ${m.credit.license}`}
        </Text>
      </Row>
    </View>
  );
}
