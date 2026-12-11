import { Image } from 'expo-image';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import type { Exercise, Media } from '@/domain/types';
import { Icon, Row, Text } from './kit';
import { C, R, S } from './theme';

function Video({ media }: { media: Media }) {
  // useCaching keeps the clip on the device after the first play, so it works offline later
  const player = useVideoPlayer({ uri: media.uri, useCaching: true }, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  // First play streams a 1080p clip (about 10 s on mobile data, measured 2026-12-11): show progress,
  // not a black box.
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  return (
    <View style={{ flex: 1 }}>
      <VideoView player={player} style={{ width: '100%', height: '100%' }} contentFit="contain" nativeControls={false} />
      {status !== 'readyToPlay' && (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: S.sm }}>
          {status === 'error' ? (
            <Text v="small" color={C.muted}>
              Không tải được video. Kiểm tra mạng rồi thử lại.
            </Text>
          ) : (
            <>
              <ActivityIndicator color={C.accent} />
              <Text v="small" color={C.muted}>
                Đang tải video...
              </Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}

/** Looping demo of an exercise, with its licence credit. */
export function ExerciseMedia({ exercise, height = 230 }: { exercise: Exercise; height?: number }) {
  const list = exercise.media ?? [];
  const [i, setI] = useState(0);
  const m = list[i];

  if (!m)
    return (
      <View style={{ height: height * 0.6, borderRadius: R.lg, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', gap: S.sm, padding: S.lg }}>
        <Icon name="library" size={40} color={C.faint} />
        <Text v="small" color={C.muted} style={{ textAlign: 'center' }}>
          Chưa có video miễn phí đạt chuẩn cho bài này. Làm theo các bước bên dưới. Mô hình 3D sẽ có ở bản sau.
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
