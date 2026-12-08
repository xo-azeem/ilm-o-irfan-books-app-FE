import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type {
  CompositeScreenProps,
  NavigatorScreenParams,
} from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { ProfileStackParamList } from '@/features/profile/navigation/types';
import type { BookLanguage } from '@/services/api/types';

export type AuthReturnTo = {
  bookId: string;
};

export type RootStackParamList = {
  Login: { returnTo?: AuthReturnTo } | undefined;
  SignUp: { returnTo?: AuthReturnTo } | undefined;
  /** Sign-up confirmation: the code from the email, or the link opened here. */
  VerifyEmail: { email: string; returnTo?: AuthReturnTo };
  /**
   * The six-digit code from an auth email. `signup` confirms a new account,
   * `recovery` proves the address before a new password is chosen, `signin`
   * signs an existing account in without a password.
   */
  EnterCode: {
    flow: 'signup' | 'recovery' | 'signin';
    email: string;
    returnTo?: AuthReturnTo;
  };
  ForgotPassword: { email?: string; returnTo?: AuthReturnTo } | undefined;
  /**
   * Set a new password. From the forgot-password email: the code plus the new
   * password. From the recovery link (`viaLink`): the session is already set
   * by AuthLinkProvider, so only the new password is asked for.
   */
  ResetPassword: {
    email?: string;
    viaLink?: boolean;
    returnTo?: AuthReturnTo;
  };
  MainTabs: NavigatorScreenParams<RootTabParamList> | undefined;
  BookDetail: { bookId: string };
  /**
   * `isPremium: false` lets a free title open without membership even when
   * `book-detail` is slow or still reports premium — Discovery already knew.
   * `language` seeds page-turn binding on the first frame when the opener
   * already had a catalog row; the reader still prefers `useBook` once it lands.
   */
  BookReader: {
    bookId: string;
    isPremium?: boolean;
    language?: BookLanguage | null;
  };
  /**
   * One of the two handles, never both — `collection-books` rejects that. The
   * title is not carried here: the endpoint sends the collection back with the
   * page, and the screen reads it from there.
   */
  Collection: { collectionId?: string; slug?: string };
  /**
   * One "Because you read …" rail continued, or — with no `sectionId` — the
   * whole ranked list. The heading is carried from the rail so the page opens
   * under the words the reader tapped; the backend's own words replace them
   * once the fuller read lands.
   */
  Recommendations:
    { sectionId?: string; title?: string; subtitle?: string } | undefined;
  Wishlist: undefined;
};

export type RootTabParamList = {
  Home: undefined;
  Search: undefined;
  MyLibrary: undefined;
  Profile: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export type RootTabScreenProps<T extends keyof RootTabParamList> =
  CompositeScreenProps<
    BottomTabScreenProps<RootTabParamList, T>,
    NativeStackScreenProps<RootStackParamList>
  >;

export type BookDetailScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'BookDetail'
>;
