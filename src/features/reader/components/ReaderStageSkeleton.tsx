import { memo, useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  CircularProgress,
  CircularProgressIndicator,
  CircularProgressRange,
  CircularProgressTrack,
  CircularProgressValueText,
} from '@/components/ui/CircularProgress';
import { Text } from '@/components/ui';
import { useReaderSurface } from '@/features/reader/useReaderSurface';
import { useStrings } from '@/i18n';
import { fontSize } from '@/theme/typography';

const EXIT_MS = 220;
const COMPLETE_HOLD_MS = 180;
const EASE_OUT = Easing.out(Easing.quad);
const TIMING = { reduceMotion: ReduceMotion.System } as const;

type ReaderStageSkeletonProps = {
  ready?: boolean;
  progress?: number | null;
  /** Under the ring — e.g. preparing pages after the file has arrived. */
  status?: string | null;
  onFinished?: () => void;
};

export const ReaderStageSkeleton = memo(function ReaderStageSkeleton({
  ready = false,
  progress = null,
  status = null,
  onFinished,
}: ReaderStageSkeletonProps) {
  const surface = useReaderSurface();
  const s = useStrings();
  const reduceMotion = useReducedMotion();
  const overlayOpacity = useSharedValue(1);
  const onFinishedRef = useRef(onFinished);
  const exiting = useRef(false);

  onFinishedRef.current = onFinished;

  const finish = useCallback(() => {
    onFinishedRef.current?.();
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimation(overlayOpacity);
    };
  }, [overlayOpacity]);

  useEffect(() => {
    if (!ready || exiting.current) {
      return;
    }

    const playExit = () => {
      if (exiting.current) {
        return;
      }
      exiting.current = true;

      if (reduceMotion) {
        finish();
        return;
      }

      overlayOpacity.value = withTiming(
        0,
        { duration: EXIT_MS, easing: EASE_OUT, ...TIMING },
        finished => {
          if (finished) {
            runOnJS(finish)();
          }
        },
      );
    };

    const timer = setTimeout(playExit, COMPLETE_HOLD_MS);
    const fallback = setTimeout(finish, COMPLETE_HOLD_MS + EXIT_MS + 80);

    return () => {
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }, [finish, overlayOpacity, ready, reduceMotion]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  return (
    <Animated.View
      pointerEvents={ready ? 'none' : 'auto'}
      // The book opens onto the same stage it will be read on, so there is no
      // flash of another colour between tapping a book and reading it.
      style={[styles.wrap, { backgroundColor: surface.stage }, overlayStyle]}
      accessibilityRole="progressbar"
      accessibilityLabel={status ?? s.reader.loadingBook}
      accessibilityState={{ busy: !ready }}
    >
      <View style={styles.center} pointerEvents="none">
        <CircularProgress
          value={ready ? 100 : (progress ?? 0)}
          size={60}
          thickness={4}
          trackColor={surface.muted}
          labelColor={surface.ink}
        >
          <CircularProgressIndicator>
            <CircularProgressTrack />
            <CircularProgressRange />
          </CircularProgressIndicator>
          <CircularProgressValueText />
        </CircularProgress>
        {status ? (
          <Text
            size={fontSize.caption}
            leading={1.3}
            style={[styles.status, { color: surface.ink }]}
          >
            {status}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: {
    marginTop: 14,
    opacity: 0.72,
    textAlign: 'center',
  },
});
