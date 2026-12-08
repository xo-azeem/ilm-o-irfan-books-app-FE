import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Lock } from 'lucide-react-native';

import type {
  RootStackParamList,
  RootTabParamList,
} from '@/app/navigation/types';
import {
  BookCard,
  BookRail,
  CollectionCard,
  ContinueCard,
  RailAction,
  type BookSummary,
} from '@/components/books';
import { Screen } from '@/components/layout';
import { HomeCatalogSkeleton } from '@/components/skeletons/CatalogSkeletons';
import {
  EmptyState,
  HeaderWash,
  SectionHeader,
  showDialog,
} from '@/components/ui';
import { ROUTES } from '@/constants/routes';
import { HeroCarousel } from '@/features/home/components/HeroCarousel';
import type { HeroSlide } from '@/features/home/components/HeroSlideCard';
import {
  HomeHeader,
  HomeStickyHeader,
} from '@/features/home/components/HomeHeader';
import { MembershipBand } from '@/features/home/components/MembershipBand';
import { MembershipNotice } from '@/features/home/components/MembershipNotice';
import {
  matchesMood,
  MoodPicker,
  type ReadingMood,
} from '@/features/home/components/MoodPicker';
import {
  useAvatarUrl,
  useLibrary,
  useProfile,
  useSubscription,
} from '@/hooks/useAccount';
import { useMembershipOptions } from '@/hooks/useBilling';
import { useStrings } from '@/i18n';
import { canOpenCatalogBook, useAccess } from '@/lib/access';
import { useHomeCatalog } from '@/hooks/useCatalog';
import { useRecommendations } from '@/hooks/useRecommendations';
import { reasonCopy } from '@/services/entitlements';
import type { RecommendationRail } from '@/services/recommendations';
import {
  HOME_RAIL_LIMIT,
  type CatalogBook,
  type CatalogSlide,
  type ShelfLink,
} from '@/services/catalog';
import { isUrduTitle } from '@/services/script';

type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<RootTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

/** Adapts a catalog row to the shape the shared book components expect. */
function toSummary(book: CatalogBook): BookSummary {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    coverUrl: book.coverUrl,
    coverColor: book.coverColor,
    coverColorDark: book.coverColorDark,
    isPremium: book.isPremium,
    language: book.language,
    // Home draws the same covers as Discover and Library, so it has to make the
    // same script call — without this every Urdu title falls back to DM Sans.
    isUrdu: isUrduTitle(book.title),
  };
}

/**
 * Adapts a slide for the carousel.
 *
 * The only thing added is the script call for the heading font — every string,
 * colour and image on a slide is the admin's and arrives already resolved.
 */
function toSlide(slide: CatalogSlide): HeroSlide {
  return { ...slide, isUrdu: isUrduTitle(slide.headline) };
}

/**
 * The "See all" on a rail that is page one of a collection.
 *
 * Nothing when the backend sent no page to open — an older deployment, or a
 * shelf the admin has hidden — rather than a link that would land on an empty
 * screen. The count is the whole list's, so the label says what the tap gets.
 */
function SeeAll({
  link,
  onPress,
}: {
  link: ShelfLink | null;
  onPress: (collectionId: string) => void;
}) {
  const s = useStrings();
  if (!link) {
    return null;
  }
  return (
    <RailAction
      label={s.common.seeAllCount(link.totalCount.toLocaleString('en-US'))}
      onPress={() => onPress(link.collectionId)}
    />
  );
}

export function HomeScreen() {
  const navigation = useNavigation<HomeNavigation>();
  const s = useStrings();
  const { data, isLoading, isError, error, refetch } = useHomeCatalog();
  // Fired alongside the feed, not after it: Home draws the rest of itself if
  // this one fails, and it is disabled outright for a signed-out reader.
  const { data: recommendations } = useRecommendations();
  const { data: profile } = useProfile();
  const { data: avatarUrl } = useAvatarUrl(profile?.avatarPath);
  const { cheapest: cheapestPlan } = useMembershipOptions();

  /**
   * The band's one line of copy, priced by the store.
   *
   * Never a figure written into the app or read from `plans.price_cents`: the
   * reader is quoted what their own store will charge, in their own currency, or
   * nothing at all until the offering has loaded.
   */
  const membershipPitch = useMemo(() => {
    if (!cheapestPlan) {
      return s.home.seeMembershipPlans;
    }
    return s.home.seePlansFrom(
      cheapestPlan.priceString,
      cheapestPlan.interval ?? null,
    );
  }, [cheapestPlan, s]);
  const { data: library } = useLibrary();
  const { data: subscription } = useSubscription();
  const [mood, setMood] = useState<ReadingMood | null>(null);
  // The lock's own view of things — a card that is failing or a membership
  // winding down both still read, and both deserve to be told about.
  const { reason, expiresAt, canOpenBooks } = useAccess();

  const openBook = useCallback(
    (book: { id: string }) =>
      navigation.navigate(ROUTES.BOOK_DETAIL, { bookId: book.id }),
    [navigation],
  );

  const readBook = useCallback(
    (book: {
      id: string;
      isPremium?: boolean;
      language?: BookSummary['language'];
    }) =>
      navigation.navigate(ROUTES.BOOK_READER, {
        bookId: book.id,
        isPremium: book.isPremium,
        language: book.language,
      }),
    [navigation],
  );

  // A slide carries the whole book card, so both of these go straight to the
  // book it points at — there is nothing left to look up first.
  const openSlide = useCallback(
    (slide: HeroSlide) =>
      navigation.navigate(ROUTES.BOOK_DETAIL, { bookId: slide.bookId }),
    [navigation],
  );

  const openProfile = useCallback(
    () => navigation.navigate(ROUTES.PROFILE),
    [navigation],
  );

  // The strip carries collection ids, so that is the handle sent. The screen
  // titles itself from what `collection-books` sends back rather than from
  // anything passed through here.
  const openCollection = useCallback(
    (collectionId?: string) => {
      if (collectionId) {
        navigation.navigate(ROUTES.COLLECTION, { collectionId });
      }
    },
    [navigation],
  );

  // The bell was landing on the reading record, same as the avatar. There is no
  // notification inbox behind it yet, so it opens the notification settings —
  // the one screen in the app that is actually about notifications.
  //
  // `initial: false` on every jump into another tab's stack: without it, a
  // tab that has not been opened yet is *created* with the target as its
  // only route, so the settings page becomes the Profile tab's root and every
  // later tap on the tab lands there with no way back to the profile.
  const openNotifications = useCallback(
    () =>
      navigation.navigate(ROUTES.PROFILE, {
        screen: 'Notifications',
        initial: false,
      }),
    [navigation],
  );
  const openLibrary = useCallback(
    () => navigation.navigate(ROUTES.MY_LIBRARY),
    [navigation],
  );

  // A "Because you read …" rail in full. The rail's own heading goes along so
  // the page opens under the words just tapped; the cold-start rail has no
  // section and opens the whole ranked list.
  const openRecommendations = useCallback(
    (rail?: RecommendationRail) =>
      navigation.navigate(
        ROUTES.RECOMMENDATIONS,
        rail
          ? { sectionId: rail.id, title: rail.title, subtitle: rail.subtitle }
          : undefined,
      ),
    [navigation],
  );

  const openMembership = useCallback(
    () =>
      navigation.navigate(ROUTES.PROFILE, {
        screen: 'Subscription',
        initial: false,
      }),
    [navigation],
  );

  const readSlide = useCallback(
    (slide: HeroSlide) => {
      // Weekly free slides are always free; do not wait on book-detail.
      const isPremium = slide.isPremium !== false;
      if (!canOpenCatalogBook({ isPremium, canOpenBooks })) {
        const copy = reasonCopy(reason);
        showDialog({
          title: copy.title,
          message: copy.message,
          tone: 'info',
          icon: Lock,
          actions: [
            { label: s.catalog.detail.notNow, style: 'cancel' },
            { label: s.catalog.detail.viewPlans, onPress: openMembership },
          ],
        });
        return;
      }
      navigation.navigate(ROUTES.BOOK_READER, {
        bookId: slide.bookId,
        isPremium,
        language: slide.language,
      });
    },
    [canOpenBooks, navigation, openMembership, reason, s],
  );

  // Free titles for this ISO week — never the admin carousel. Prefer the
  // dedicated field; fall back to `carousel` only when it was already replaced
  // with weekly free slides by the catalog layer.
  const slides = useMemo<HeroSlide[]>(() => {
    const source =
      data?.weeklyFreeSlides?.length
        ? data.weeklyFreeSlides
        : (data?.carousel ?? []).filter(slide => slide.isPremium === false);
    return source.map(slide => ({
      ...toSlide(slide),
      isPremium: false,
      badge: s.catalog.access.free,
    }));
  }, [data?.carousel, data?.weeklyFreeSlides, s.catalog.access.free]);

  // Books the reader has started but not finished. `library-overview` returns
  // that shelf already split from the finished one and ordered most-recently
  // read first, so there is nothing left to filter here.
  const inProgress = useMemo(
    () => (library?.reading ?? []).slice(0, 6),
    [library?.reading],
  );

  // `app_settings.featured_collection_id` is the collection an admin has
  // pinned. The rail keeps the editor's own `sort_order` for everything else
  // and simply leads with that one, so the setting shows up on the home screen
  // rather than only in the CMS. The list itself is already the strip's: the
  // system shelves and empty collections were left out by the catalog.
  const collections = useMemo(() => {
    const rows = data?.collections ?? [];
    const featuredId = data?.featuredCollectionId;
    if (!featuredId) {
      return rows;
    }
    const featured = rows.find(collection => collection.id === featuredId);
    return featured
      ? [featured, ...rows.filter(row => row.id !== featuredId)]
      : rows;
  }, [data?.collections, data?.featuredCollectionId]);

  const arrivals = useMemo(() => {
    const pool = data?.arrivals ?? [];
    if (!mood) {
      return pool;
    }
    // A mood narrows the rail but is never allowed to empty it — an unmatched
    // mood leaves the shelf exactly as it was rather than showing a gap.
    const matching = pool.filter(book => matchesMood(book.genre, mood));
    return matching.length > 0 ? matching : pool;
  }, [data?.arrivals, mood]);

  // What the backend will actually do, not whether a subscription exists: an
  // admin holds none and is served every book, so nagging them to subscribe
  // would be selling something they already have.
  const hasMembership = subscription?.canAccessPremium ?? false;

  if (isError) {
    return (
      <Screen scrollable={false}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState
            art={null}
            title={s.home.couldNotLoadCatalog}
            message={
              error instanceof Error && error.name === 'AbortError'
                ? s.home.serverDidNotRespond
                : s.home.nothingWasLost
            }
            action={{ label: s.common.retry, onPress: () => void refetch() }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      gap={26}
      backdrop={<HeaderWash height={520} />}
      stickyHeader={<HomeStickyHeader />}
      stickyHeaderOffset={420}
    >
      <HomeHeader
        name={profile?.fullName}
        avatarUrl={avatarUrl}
        hasNotifications
        onProfilePress={openProfile}
        onNotificationsPress={openNotifications}
      />

      <MembershipNotice
        reason={reason}
        expiresAt={expiresAt}
        onPress={openMembership}
      />

      {isLoading ? (
        <HomeCatalogSkeleton />
      ) : (
        <>
          {slides.length > 0 ? (
            <View style={{ gap: 14 }}>
              <SectionHeader
                title={s.home.weeklyFreeBooks.title}
                subtitle={s.home.weeklyFreeBooks.subtitle}
                variant="display"
              />
              <HeroCarousel
                slides={slides}
                onRead={readSlide}
                onPress={openSlide}
              />
            </View>
          ) : null}

          {inProgress.length > 0 ? (
            <BookRail
              title={s.home.continueReading}
              action={
                <RailAction
                  label={s.home.allCount(inProgress.length)}
                  onPress={openLibrary}
                />
              }
              gap={12}
            >
              {inProgress.map(entry => (
                <ContinueCard
                  key={entry.id}
                  width={258}
                  book={{ ...toSummary(entry), progress: entry.progress }}
                  detail={entry.chapter}
                  onPress={readBook}
                />
              ))}
            </BookRail>
          ) : null}

          <MoodPicker value={mood} onChange={setMood} gap={26} />

          {/* New arrivals lead: the freshest books first, then what the reader
              might like, then the week's draw. */}
          {arrivals.length > 0 ? (
            <BookRail
              title={s.services.shelves.arrivals.title}
              subtitle={s.services.shelves.arrivals.subtitle}
              action={
                <SeeAll
                  link={data?.arrivalsLink ?? null}
                  onPress={openCollection}
                />
              }
            >
              {/* The same card as Trending — same width, same author line —
                  so the two rails read as one shelf, whatever the font scale. */}
              {arrivals.slice(0, HOME_RAIL_LIMIT).map(book => (
                <BookCard
                  key={book.id}
                  book={toSummary(book)}
                  onPress={openBook}
                />
              ))}
            </BookRail>
          ) : null}

          {/* Both headings below are the backend's own words. "Because you read
              X" is composed there from the book the reader actually finished,
              and a reader with no history gets a neutral heading instead —
              which is what `isPersonalized` decides, never `sections.length`. */}
          {recommendations?.isPersonalized
            ? recommendations.sections.map(section => (
                <BookRail
                  key={section.id}
                  title={section.title}
                  subtitle={section.subtitle}
                  action={
                    <RailAction
                      label={s.common.seeAll}
                      onPress={() => openRecommendations(section)}
                    />
                  }
                  gap={14}
                >
                  {section.books.map(book => (
                    <BookCard
                      key={book.id}
                      book={toSummary(book)}
                      width={106}
                      showAuthor={false}
                      onPress={openBook}
                    />
                  ))}
                </BookRail>
              ))
            : null}

          {recommendations &&
          !recommendations.isPersonalized &&
          recommendations.books.length ? (
            <BookRail
              title={s.home.coldStart.title}
              subtitle={s.home.coldStart.subtitle}
              action={
                <RailAction
                  label={s.common.seeAll}
                  onPress={() => openRecommendations()}
                />
              }
              gap={14}
            >
              {recommendations.books.map(book => (
                <BookCard
                  key={book.id}
                  book={toSummary(book)}
                  width={106}
                  showAuthor={false}
                  onPress={openBook}
                />
              ))}
            </BookRail>
          ) : null}

          {/* The weekly draw, as it arrived. The same books in the same order
              for every reader until Monday — so the subtitle says exactly that
              rather than implying the rail was picked for this one. "See all"
              opens the same draw in full; the rail is its first page. */}
          {data?.trending?.length ? (
            <BookRail
              title={s.services.shelves.trending.title}
              subtitle={s.services.shelves.trending.subtitle}
              action={
                <SeeAll link={data.trendingLink} onPress={openCollection} />
              }
            >
              {data.trending.map((book, index) => (
                <BookCard
                  key={book.id}
                  book={toSummary(book)}
                  rank={index + 1}
                  onPress={openBook}
                />
              ))}
            </BookRail>
          ) : null}

          {collections.length ? (
            <BookRail
              title={s.home.curatedCollections}
              subtitle={s.home.curatedSubtitle}
              gap={12}
            >
              {collections.map(collection => (
                <CollectionCard
                  key={collection.id}
                  id={collection.id}
                  title={collection.title}
                  subtitle={
                    collection.subtitle || `${collection.bookCount} books`
                  }
                  accent={collection.accent}
                  onPress={openCollection}
                />
              ))}
            </BookRail>
          ) : null}

          {!hasMembership ? (
            <MembershipBand
              subtitle={membershipPitch}
              onPress={openMembership}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
